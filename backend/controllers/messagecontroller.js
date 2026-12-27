const { randomUUID } = require('crypto');
const Message = require('../models/messageModel');
const Orbit = require('../models/orbitModel');
const Device = require('../models/deviceModel');
const findUserByEclipseId = require('../utils/findUserByEclipseId');
const { validateEnvelopes, compareDevices, sameDevices } = require('../utils/e2eeEnvelopes');
const { decryptMessage } = require('../micro-service/EncryptionService');
const { supabase, BUCKET, isOwnPath, signFileMetadata } = require('../config/supabase');

const USER_FIELDS = 'eclipseId username displayName avatar';
const UNSAVED_TTL_MS = 5 * 60 * 1000;

const isHiddenFrom = (message, userId) =>
    (message.deletedFor || []).some((id) => String(id) === String(userId));

const fail = (res, status, type, message, error) =>
    res.status(status).json({
        message,
        type,
        ...(error && process.env.NODE_ENV === 'development' ? { error: error.message } : {})
    });

function generateRoomId(eclipseId1, eclipseId2) {
    return [eclipseId1, eclipseId2].sort().join('_');
}

async function checkOrbit(user, recipient, count = 1) {
    const isFriend = (user.friends || []).includes(recipient._id) ||
        (recipient.friends || []).includes(user.id);
    if (isFriend) return null;

    const orbit = await Orbit.findOne({ senderId: user.id, receiverId: recipient._id }) ||
        new Orbit({ senderId: user.id, receiverId: recipient._id, status: 'pending', messageCount: 0 });

    if (orbit.status === 'denied' && orbit.deniedAt) {
        const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
        if (orbit.deniedAt > twoWeeksAgo) {
            return { type: 'orbit_denied', message: 'Cannot send messages. Orbit request was denied recently.' };
        }
        orbit.status = 'pending';
        orbit.messageCount = 0;
        orbit.deniedAt = null;
    }

    if (orbit.status === 'pending') {
        if (orbit.messageCount + count > 5) {
            return { type: 'message_limit_reached', message: 'Message limit reached. Please wait for the recipient to accept your orbit request.' };
        }
        orbit.messageCount += count;
        await orbit.save();
    }
    return null;
}

const publicUser = (user) => ({
    _id: user._id,
    eclipseId: user.eclipseId,
    username: user.username,
    displayName: user.displayName,
    avatar: user.avatar
});

const activeDeviceIds = async (userId) =>
    (await Device.find({ userId, status: 'active' }).select('deviceId')).map((device) => device.deviceId);

const sendMessage = async (req, res) => {
    try {
        const { recipientEclipseId, envelopes } = req.body;
        if (!recipientEclipseId || typeof recipientEclipseId !== 'string') {
            return fail(res, 400, 'validation_error', 'Recipient Eclipse ID is required');
        }
        if (!validateEnvelopes(envelopes)) {
            return fail(res, 400, 'validation_error', 'Encrypted envelopes are required');
        }

        const recipient = await findUserByEclipseId(recipientEclipseId);
        if (!recipient) return fail(res, 404, 'user_not_found', 'Recipient not found');

        const [theirDevices, myDevices] = await Promise.all([
            activeDeviceIds(recipient._id),
            activeDeviceIds(req.user._id)
        ]);
        if (theirDevices.length === 0) {
            return fail(res, 409, 'recipient_not_ready', 'This person has not set up secure messaging yet.');
        }

        const expected = [...new Set([...theirDevices, ...myDevices.filter((id) => id !== req.device.deviceId)])];
        const diff = compareDevices(expected, envelopes);
        if (!sameDevices(diff)) {
            return res.status(409).json({
                type: 'device_list_changed',
                message: 'The device list changed. Refresh and try again.',
                missing: diff.missing,
                extra: diff.extra
            });
        }

        const denial = await checkOrbit(req.user, recipient);
        if (denial) return res.status(403).json(denial);

        const stored = envelopes.map(({ deviceId, kind, body }) => ({ deviceId, kind, body }));
        const message = await new Message({
            sender: req.user.id,
            receiver: recipient._id,
            e2ee: true,
            senderDeviceId: req.device.deviceId,
            envelopes: stored,
            messageType: 'text',
            expiresAt: null
        }).save();

        const io = req.app.get('io');
        if (io) {
            const payload = {
                id: message._id,
                sender: publicUser(req.user),
                receiver: publicUser(recipient),
                senderDeviceId: req.device.deviceId,
                timestamp: message.createdAt,
                messageType: 'text'
            };
            stored.forEach((envelope) => {
                io.to(`device_${envelope.deviceId}`).emit('receive_message', { ...payload, envelope });
            });
        }

        res.status(201).json({
            message: 'Message sent securely',
            messageId: message._id,
            timestamp: message.createdAt,
            expiresAt: message.expiresAt,
            type: 'success'
        });
    } catch (error) {
        console.error('Error sending message:', error);
        fail(res, 500, 'error', 'Failed to send message', error);
    }
};

const INBOX_PAGE = 100;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

const getInbox = async (req, res) => {
    try {
        const deviceId = req.device.deviceId;
        const messages = await Message.find(
            { e2ee: true, 'envelopes.deviceId': deviceId, deletedFor: { $ne: req.user._id } },
            {
                sender: 1,
                receiver: 1,
                senderDeviceId: 1,
                messageType: 1,
                createdAt: 1,
                envelopes: { $elemMatch: { deviceId } }
            }
        )
            .populate('sender', 'eclipseId')
            .populate('receiver', 'eclipseId')
            .sort({ createdAt: 1 })
            .limit(INBOX_PAGE);

        const items = messages
            .filter((m) => m.sender && m.receiver && m.envelopes && m.envelopes[0])
            .map((m) => ({
                id: m._id,
                senderEclipseId: m.sender.eclipseId,
                receiverEclipseId: m.receiver.eclipseId,
                senderDeviceId: m.senderDeviceId,
                messageType: m.messageType,
                timestamp: m.createdAt,
                envelope: { kind: m.envelopes[0].kind, body: m.envelopes[0].body }
            }));

        res.json({ messages: items, hasMore: messages.length === INBOX_PAGE, type: 'success' });
    } catch (error) {
        console.error('Error reading inbox:', error);
        fail(res, 500, 'error', 'Failed to read inbox', error);
    }
};

const ackMessages = async (req, res) => {
    try {
        const { ids } = req.body;
        if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200 || !ids.every((id) => OBJECT_ID.test(id))) {
            return fail(res, 400, 'validation_error', 'A list of message ids is required');
        }
        await Message.updateMany(
            { _id: { $in: ids }, e2ee: true },
            { $pull: { envelopes: { deviceId: req.device.deviceId } } }
        );
        res.json({ type: 'success' });
    } catch (error) {
        console.error('Error acknowledging messages:', error);
        fail(res, 500, 'error', 'Failed to acknowledge messages', error);
    }
};

const respondToOrbit = (status) => async (req, res) => {
    try {
        const { senderEclipseId } = req.body;
        if (!senderEclipseId) return fail(res, 400, 'validation_error', 'Sender Eclipse ID is required');

        const sender = await findUserByEclipseId(senderEclipseId);
        if (!sender) return fail(res, 404, 'user_not_found', 'Sender not found');

        const orbit = await Orbit.findOne({ senderId: sender._id, receiverId: req.user.id, status: 'pending' });
        if (!orbit) return fail(res, 404, 'orbit_not_found', 'No pending orbit request found');

        orbit.status = status;
        if (status === 'denied') orbit.deniedAt = new Date();
        await orbit.save();

        if (status === 'accepted') {
            if (!req.user.friends) req.user.friends = [];
            if (!sender.friends) sender.friends = [];

            if (!req.user.friends.includes(sender._id)) {
                req.user.friends.push(sender._id);
                await req.user.save();
            }
            if (!sender.friends.includes(req.user.id)) {
                sender.friends.push(req.user.id);
                await sender.save();
            }
        }

        res.json({ message: `Orbit request ${status}`, type: 'success', orbit });
    } catch (error) {
        fail(res, 500, 'error', 'Failed to respond to orbit request', error);
    }
};

const acceptOrbit = respondToOrbit('accepted');
const denyOrbit = respondToOrbit('denied');

const getDownloadStatus = (message) =>
    message.fileMetadata?.downloadPermissions?.find(
        (p) => String(p.userId) === String(message.receiver?._id)
    )?.status || null;

const getConversation = async (req, res) => {
    try {
        const { page = 1, limit = 50 } = req.query;
        const otherUser = await findUserByEclipseId(req.params.eclipseId);
        if (!otherUser) return fail(res, 404, 'user_not_found', 'User not found');

        const messages = await Message.find({
            $or: [
                { sender: req.user.id, receiver: otherUser._id },
                { sender: otherUser._id, receiver: req.user.id }
            ],
            deletedFor: { $ne: req.user._id }
        })
            .populate('sender', USER_FIELDS)
            .populate('receiver', USER_FIELDS)
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        const result = await Promise.all(messages.map(async (message) => ({
            id: message._id,
            e2ee: Boolean(message.e2ee),
            deletedForEveryone: Boolean(message.deletedAt),
            content: message.e2ee || message.deletedAt ? undefined : decryptMessage(message.content, message.iv, message.authTag),
            sender: message.sender,
            receiver: message.receiver,
            timestamp: message.createdAt,
            messageType: message.messageType || 'text',
            fileMetadata: await signFileMetadata(message.fileMetadata, message.sender?.eclipseId),
            downloadStatus: getDownloadStatus(message),
            expiresAt: message.expiresAt,
            isSavedBySender: message.isSavedBySender,
            isSavedByReceiver: message.isSavedByReceiver,
            isSeen: message.isSeen || false,
            seenAt: message.seenAt || null,
            reactions: (message.reactions || []).map((reaction) => {
                const envelope = reaction.envelopes.find((e) => e.deviceId === req.device.deviceId);
                return {
                    eclipseId: String(reaction.userId) === req.user.id ? req.user.eclipseId : otherUser.eclipseId,
                    rev: reaction.rev,
                    senderDeviceId: reaction.senderDeviceId,
                    envelope: envelope ? { kind: envelope.kind, body: envelope.body } : null
                };
            })
        })));

        res.json({
            messages: result.reverse(),
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                hasMore: messages.length === parseInt(limit)
            },
            type: 'success'
        });
    } catch (error) {
        fail(res, 500, 'error', 'Failed to get conversation', error);
    }
};

const getAllConversations = async (req, res) => {
    try {
        const conversations = await Message.aggregate([
            { $match: { $or: [{ sender: req.user._id }, { receiver: req.user._id }], deletedFor: { $ne: req.user._id } } },
            { $project: { envelopes: 0, reactions: 0 } },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: { $cond: { if: { $eq: ['$sender', req.user._id] }, then: '$receiver', else: '$sender' } },
                    lastMessage: { $first: '$$ROOT' }
                }
            },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
            { $unwind: '$user' },
            { $sort: { 'lastMessage.createdAt': -1 } }
        ]);

        const result = await Promise.all(conversations.map(async ({ user, lastMessage }) => {
            const isFromMe = lastMessage.sender.toString() === req.user.id;
            return {
                user: {
                    _id: user._id,
                    eclipseId: user.eclipseId,
                    username: user.username,
                    displayName: user.displayName,
                    avatar: user.avatar
                },
                lastMessage: {
                    id: lastMessage._id,
                    e2ee: Boolean(lastMessage.e2ee),
                    deletedForEveryone: Boolean(lastMessage.deletedAt),
                    content: lastMessage.e2ee || lastMessage.deletedAt
                        ? undefined
                        : decryptMessage(lastMessage.content, lastMessage.iv, lastMessage.authTag),
                    isFromMe,
                    timestamp: lastMessage.createdAt,
                    expiresAt: lastMessage.expiresAt,
                    messageType: lastMessage.messageType || 'text',
                    fileMetadata: await signFileMetadata(
                        lastMessage.fileMetadata,
                        isFromMe ? req.user.eclipseId : user.eclipseId
                    )
                }
            };
        }));

        res.json({ conversations: result, type: 'success' });
    } catch (error) {
        fail(res, 500, 'error', 'Failed to get conversations', error);
    }
};

const setSaved = (saved) => async (req, res) => {
    const verb = saved ? 'save' : 'unsave';
    try {
        const message = await Message.findById(req.params.messageId);
        if (!message || message.deletedAt || isHiddenFrom(message, req.user.id)) {
            return fail(res, 404, 'message_not_found', 'Message not found');
        }

        const isSender = message.sender.toString() === req.user.id;
        const isReceiver = message.receiver.toString() === req.user.id;
        if (!isSender && !isReceiver) {
            return fail(res, 403, 'authorization_error', `Not authorized to ${verb} this message`);
        }

        message[isSender ? 'isSavedBySender' : 'isSavedByReceiver'] = saved;

        if (saved && message.isSavedBySender && message.isSavedByReceiver) {
            message.expiresAt = null;
        }
        if (!saved && !message.isSavedBySender && !message.isSavedByReceiver && !message.expiresAt) {
            message.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
        }
        await message.save();

        const state = {
            isSavedBySender: message.isSavedBySender,
            isSavedByReceiver: message.isSavedByReceiver,
            expiresAt: message.expiresAt
        };

        const io = req.app.get('io');
        if (io) {
            await message.populate([
                { path: 'sender', select: 'eclipseId' },
                { path: 'receiver', select: 'eclipseId' }
            ]);
            io.to(generateRoomId(message.sender.eclipseId, message.receiver.eclipseId))
                .emit(`message_${verb}d`, { messageId: message._id, ...state });
        }

        res.json({ message: `Message ${verb}d successfully`, type: 'success', ...state });
    } catch (error) {
        fail(res, 500, 'error', `Failed to ${verb} message`, error);
    }
};

const saveMessage = setSaved(true);
const unsaveMessage = setSaved(false);

const getSavedMessages = async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const messages = await Message.find({
            $or: [
                { sender: req.user.id, isSavedBySender: true },
                { receiver: req.user.id, isSavedByReceiver: true }
            ],
            deletedFor: { $ne: req.user._id }
        })
            .populate('sender', USER_FIELDS)
            .populate('receiver', USER_FIELDS)
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        res.json({
            savedMessages: messages.map((message) => ({
                id: message._id,
                e2ee: Boolean(message.e2ee),
                content: message.e2ee ? undefined : decryptMessage(message.content, message.iv, message.authTag),
                sender: message.sender,
                receiver: message.receiver,
                timestamp: message.createdAt,
                savedAt: message.updatedAt,
                isSavedBySender: message.isSavedBySender,
                isSavedByReceiver: message.isSavedByReceiver
            })),
            type: 'success',
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                hasMore: messages.length === parseInt(limit)
            }
        });
    } catch (error) {
        fail(res, 500, 'error', 'Failed to get saved messages', error);
    }
};

const requestDownloadPermission = async (req, res) => {
    try {
        const message = await Message.findById(req.params.messageId)
            .populate('sender', USER_FIELDS)
            .populate('receiver', USER_FIELDS);

        if (!message) return fail(res, 404, 'message_not_found', 'Message not found');
        if (message.messageType !== 'file') {
            return fail(res, 400, 'invalid_message_type', 'This message does not contain a file');
        }

        const isSender = message.sender._id.toString() === req.user.id;
        const isReceiver = message.receiver._id.toString() === req.user.id;
        if (!isSender && !isReceiver) {
            return fail(res, 403, 'authorization_error', 'Not authorized to request download');
        }

        const granted = async (type, text) => res.json({
            message: text,
            type,
            fileMetadata: await signFileMetadata(message.fileMetadata, message.sender.eclipseId, { download: true })
        });

        if (isSender) return await granted('auto_granted', 'Download permitted');

        const existing = message.fileMetadata.downloadPermissions.find(
            (p) => p.userId.toString() === req.user.id
        );
        if (existing?.status === 'granted') {
            return await granted('already_granted', 'Download permission already granted');
        }
        if (existing?.status === 'pending') {
            return fail(res, 400, 'already_pending', 'Download permission request already pending');
        }
        if (existing?.status === 'denied') {
            return fail(res, 403, 'permission_denied', 'Download permission was denied');
        }

        message.fileMetadata.downloadPermissions.push({
            userId: req.user._id,
            status: 'pending',
            requestedAt: new Date()
        });
        await message.save();

        const io = req.app.get('io');
        if (io) {
            io.to(`user_${message.sender.eclipseId}`)
                .to(generateRoomId(message.sender.eclipseId, message.receiver.eclipseId))
                .emit('download_permission_request', {
                    messageId: message._id.toString(),
                    requester: {
                        _id: req.user._id,
                        eclipseId: req.user.eclipseId,
                        username: req.user.username,
                        displayName: req.user.displayName,
                        avatar: req.user.avatar
                    },
                    fileName: message.fileMetadata.fileName,
                    fileType: message.fileMetadata.fileType,
                    requestedAt: new Date()
                });
        }

        res.json({ message: 'Download permission requested', type: 'permission_requested' });
    } catch (error) {
        fail(res, 500, 'error', 'Failed to request download permission', error);
    }
};

const respondToDownloadRequest = async (req, res) => {
    try {
        const { requesterEclipseId, action } = req.body;
        if (!requesterEclipseId || !action) {
            return fail(res, 400, 'validation_error', 'Requester Eclipse ID and action are required');
        }
        if (action !== 'grant' && action !== 'deny') {
            return fail(res, 400, 'validation_error', 'Action must be either "grant" or "deny"');
        }

        const message = await Message.findById(req.params.messageId)
            .populate('sender', USER_FIELDS)
            .populate('receiver', USER_FIELDS);
        if (!message) return fail(res, 404, 'message_not_found', 'Message not found');
        if (message.sender._id.toString() !== req.user.id) {
            return fail(res, 403, 'authorization_error', 'Only the file sender can grant or deny download permission');
        }

        const requester = await findUserByEclipseId(requesterEclipseId);
        if (!requester) return fail(res, 404, 'user_not_found', 'Requester not found');

        const permission = message.fileMetadata.downloadPermissions.find(
            (p) => p.userId.toString() === requester._id.toString()
        );
        if (!permission) return fail(res, 404, 'request_not_found', 'No download permission request found');
        if (permission.status !== 'pending') {
            return fail(res, 400, 'already_responded', 'This request has already been responded to');
        }

        permission.status = action === 'grant' ? 'granted' : 'denied';
        permission.respondedAt = new Date();
        await message.save();

        const io = req.app.get('io');
        if (io) {
            io.to(`user_${requester.eclipseId}`).emit('download_permission_response', {
                messageId: message._id,
                status: permission.status,
                fileName: message.fileMetadata.fileName,
                fileMetadata: permission.status === 'granted'
                    ? await signFileMetadata(message.fileMetadata, message.sender.eclipseId, { download: true })
                    : null
            });
        }

        res.json({
            message: `Download permission ${permission.status}`,
            type: 'success',
            status: permission.status
        });
    } catch (error) {
        fail(res, 500, 'error', 'Failed to respond to download request', error);
    }
};

const downloadFile = async (req, res) => {
    try {
        const message = await Message.findById(req.params.messageId).populate('sender', 'eclipseId');
        if (!message || isHiddenFrom(message, req.user.id)) return fail(res, 404, 'message_not_found', 'Message not found');
        if (message.messageType !== 'file') {
            return fail(res, 400, 'invalid_message_type', 'This message does not contain a file');
        }

        const isSender = message.sender?._id.toString() === req.user.id;
        const isReceiver = message.receiver.toString() === req.user.id;
        if (!isSender && !isReceiver) {
            return fail(res, 403, 'authorization_error', 'Not authorized to download this file');
        }
        if (!isSender) {
            const permission = message.fileMetadata.downloadPermissions?.find(
                (p) => p.userId.toString() === req.user.id
            );
            if (permission?.status !== 'granted') {
                return fail(res, 403, 'permission_required', 'Download permission not granted');
            }
        }

        const { storagePath, fileName } = message.fileMetadata;
        if (!isOwnPath(storagePath, message.sender?.eclipseId)) {
            return fail(res, 404, 'file_not_found', 'File not found');
        }

        const { data, error } = await supabase.storage.from(BUCKET).download(storagePath);
        if (error) return fail(res, 500, 'download_error', 'Failed to download file', error);

        res.attachment(fileName);
        res.send(Buffer.from(await data.arrayBuffer()));
    } catch (error) {
        fail(res, 500, 'error', 'Failed to download file', error);
    }
};

// Removes the stored file unless another message still points to it.
const removeStoredFile = async (messageId, storagePath, senderEclipseId) => {
    if (!storagePath || !isOwnPath(storagePath, senderEclipseId)) return;
    const shared = await Message.exists({ _id: { $ne: messageId }, 'fileMetadata.storagePath': storagePath });
    if (shared) return;
    const { error } = await supabase.storage.from(BUCKET).remove([storagePath]);
    if (error) console.error('Error removing file:', error);
};

const deleteMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { scope } = req.query;
        if (!OBJECT_ID.test(messageId) || (scope !== 'me' && scope !== 'everyone')) {
            return fail(res, 400, 'validation_error', 'A valid message id and scope are required');
        }

        const message = await Message.findById(messageId)
            .populate('sender', 'eclipseId')
            .populate('receiver', 'eclipseId');
        const isSender = String(message?.sender?._id) === req.user.id;
        const isReceiver = String(message?.receiver?._id) === req.user.id;
        if (!message || (!isSender && !isReceiver)) {
            return fail(res, 404, 'message_not_found', 'Message not found');
        }

        if (message.isSavedBySender && message.isSavedByReceiver) {
            return fail(res, 409, 'message_saved', "Messages saved by both of you can't be deleted");
        }

        const storagePath = message.fileMetadata?.storagePath;
        const senderEclipseId = message.sender.eclipseId;
        const rooms = [`user_${req.user.eclipseId}`];

        if (scope === 'everyone') {
            if (!isSender) {
                return fail(res, 403, 'authorization_error', 'Only the sender can delete this message for everyone');
            }
            if (!message.deletedAt) {
                // A seen message with no expiry was saved; the placeholder should not stay forever.
                const expiresAt = message.expiresAt ||
                    (message.isSeen ? new Date(Date.now() + UNSAVED_TTL_MS) : null);
                await Message.updateOne(
                    { _id: message._id },
                    {
                        $set: {
                            deletedAt: new Date(),
                            expiresAt,
                            messageType: 'text',
                            isSavedBySender: false,
                            isSavedByReceiver: false
                        },
                        $unset: { content: 1, iv: 1, authTag: 1, envelopes: 1, fileMetadata: 1, reactions: 1 }
                    }
                );
                await removeStoredFile(message._id, storagePath, senderEclipseId);
            }
            rooms.push(`user_${message.receiver.eclipseId}`);
        } else {
            const updated = await Message.findByIdAndUpdate(
                message._id,
                {
                    $addToSet: { deletedFor: req.user._id },
                    $set: { [isSender ? 'isSavedBySender' : 'isSavedByReceiver']: false }
                },
                { new: true }
            );
            if (updated) {
                const goneForBoth = isHiddenFrom(updated, message.sender._id) &&
                    isHiddenFrom(updated, message.receiver._id);
                if (goneForBoth) {
                    await Message.deleteOne({ _id: message._id });
                    await removeStoredFile(message._id, storagePath, senderEclipseId);
                } else if (updated.isSeen && !updated.expiresAt &&
                    !updated.isSavedBySender && !updated.isSavedByReceiver) {
                    await Message.updateOne(
                        { _id: message._id },
                        { $set: { expiresAt: new Date(Date.now() + UNSAVED_TTL_MS) } }
                    );
                }
            }
        }

        const io = req.app.get('io');
        if (io) io.to(rooms).emit('message_deleted', { messageId: message._id, scope });

        res.json({ message: 'Message deleted', type: 'success' });
    } catch (error) {
        console.error('Error deleting message:', error);
        fail(res, 500, 'error', 'Failed to delete message', error);
    }
};

const findReactable = async (req) => {
    const { messageId } = req.params;
    if (!OBJECT_ID.test(messageId)) return null;
    const message = await Message.findById(messageId)
        .populate('sender', 'eclipseId')
        .populate('receiver', 'eclipseId');
    if (!message?.sender || !message.receiver || message.deletedAt || isHiddenFrom(message, req.user.id)) return null;

    const isSender = String(message.sender._id) === req.user.id;
    if (!isSender && String(message.receiver._id) !== req.user.id) return null;
    return { message, peer: isSender ? message.receiver : message.sender };
};

const notifyReaction = (req, { message }) => {
    const io = req.app.get('io');
    if (!io) return;
    io.to([`user_${message.sender.eclipseId}`, `user_${message.receiver.eclipseId}`])
        .emit('message_reaction', { messageId: message._id });
};

const setReaction = async (req, res) => {
    try {
        const { envelopes } = req.body;
        if (!validateEnvelopes(envelopes)) {
            return fail(res, 400, 'validation_error', 'Encrypted envelopes are required');
        }
        const found = await findReactable(req);
        if (!found) return fail(res, 404, 'message_not_found', 'Message not found');

        const [theirDevices, myDevices] = await Promise.all([
            activeDeviceIds(found.peer._id),
            activeDeviceIds(req.user._id)
        ]);
        const expected = [...new Set([...theirDevices, ...myDevices.filter((id) => id !== req.device.deviceId)])];
        const diff = compareDevices(expected, envelopes);
        if (!sameDevices(diff)) {
            return fail(res, 409, 'device_list_changed', 'The device list changed. Refresh and try again.');
        }

        const reaction = {
            userId: req.user._id,
            rev: randomUUID(),
            senderDeviceId: req.device.deviceId,
            envelopes: envelopes.map(({ deviceId, kind, body }) => ({ deviceId, kind, body }))
        };
        // timestamps: false keeps updatedAt, which is used as "savedAt".
        const options = { timestamps: false };
        const base = { _id: found.message._id, deletedAt: null };
        const replaced = await Message.updateOne(
            { ...base, 'reactions.userId': req.user._id },
            { $set: { 'reactions.$': reaction } },
            options
        );
        if (!replaced.matchedCount) {
            await Message.updateOne(
                { ...base, 'reactions.userId': { $ne: req.user._id } },
                { $push: { reactions: reaction } },
                options
            );
        }

        notifyReaction(req, found);
        res.json({ type: 'success', rev: reaction.rev });
    } catch (error) {
        console.error('Error setting reaction:', error);
        fail(res, 500, 'error', 'Failed to react to message', error);
    }
};

const removeReaction = async (req, res) => {
    try {
        const found = await findReactable(req);
        if (!found) return fail(res, 404, 'message_not_found', 'Message not found');

        await Message.updateOne(
            { _id: found.message._id },
            { $pull: { reactions: { userId: req.user._id } } },
            { timestamps: false }
        );
        notifyReaction(req, found);
        res.json({ type: 'success' });
    } catch (error) {
        console.error('Error removing reaction:', error);
        fail(res, 500, 'error', 'Failed to remove reaction', error);
    }
};

module.exports = {
    setReaction,
    removeReaction,
    deleteMessage,
    sendMessage,
    getInbox,
    ackMessages,
    acceptOrbit,
    denyOrbit,
    getConversation,
    getAllConversations,
    saveMessage,
    getSavedMessages,
    unsaveMessage,
    generateRoomId,
    checkOrbit,
    requestDownloadPermission,
    respondToDownloadRequest,
    downloadFile
};