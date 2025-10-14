const Message = require('../models/messageModel');
const Orbit = require('../models/orbitModel');
const findUserByEclipseId = require('../utils/findUserByEclipseId');
const { encryptMessage, decryptMessage } = require('../micro-service/encryptionService');


const sendMessage = async (req, res) => {
    try {
        const { recipientEclipseId, content } = req.body;
        if (!recipientEclipseId || !content) {
            return res.status(400).json({ 
                message: 'Recipient Eclipse ID and content are required',
                type: 'validation_error'
            });
        }
        
        const recipient = await findUserByEclipseId(recipientEclipseId);
        if (!recipient) {
            return res.status(404).json({ 
                message: 'Recipient not found',
                type: 'user_not_found'
            });
        }
        
        const userFriends = req.user.friends || [];
        const recipientFriends = recipient.friends || [];
        
        const isFriend = userFriends.includes(recipient._id) || recipientFriends.includes(req.user.id);
        
        if (!isFriend) {
            let orbit = await Orbit.findOne({
                senderId: req.user.id,
                receiverId: recipient._id
            });
            if (!orbit) {
                orbit = new Orbit({
                    senderId: req.user.id,
                    receiverId: recipient._id,
                    status: 'pending',
                    messageCount: 0
                });
            }
            
            if (orbit.status === 'denied' && orbit.deniedAt) {
                const twoWeeksAgo = new Date();
                twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
                
                if (orbit.deniedAt > twoWeeksAgo) {
                    return res.status(403).json({ 
                        message: 'Cannot send messages. Orbit request was denied recently.',
                        type: 'orbit_denied'
                    });
                } else {
                    orbit.status = 'pending';
                    orbit.messageCount = 0;
                    orbit.deniedAt = null;
                }
            }
            if (orbit.status === 'pending' && orbit.messageCount >= 5) {
                return res.status(403).json({ 
                    message: 'Message limit reached. Please wait for the recipient to accept your orbit request.',
                    type: 'message_limit_reached'
                });
            }
            if (orbit.status === 'pending') {
                orbit.messageCount += 1;
                await orbit.save();
            }
        }
        
        const { iv, encryptedData, authTag } = encryptMessage(content);
        const message = new Message({
            sender: req.user.id,
            receiver: recipient._id,
            content: encryptedData,
            iv,
            authTag,
            expiresAt: null,
            isSavedBySender: false,
            isSavedByReceiver: false,
            isSeen: false,
            seenAt: null
        });

        const savedMessage = await message.save();
        await savedMessage.populate([
            { path: 'sender', select: 'eclipseId username displayName avatar' },
            { path: 'receiver', select: 'eclipseId username displayName avatar' }
        ]);
        
        const io = req.app.get('io');
        if (io) {
            const roomId = generateRoomId(req.user.eclipseId, recipientEclipseId);
            console.log(`Sender eclipseId: ${req.user.eclipseId}`);
            console.log(`Recipient eclipseId: ${recipientEclipseId}`);
            console.log(`Generated room ID: ${roomId}`);
            console.log(`Personal room: user_${recipientEclipseId}`);

            const messageData = {
                id: savedMessage._id,
                content: decryptMessage(encryptedData, iv, authTag), 
                sender: savedMessage.sender,
                receiver: savedMessage.receiver,
                timestamp: savedMessage.createdAt,
                expiresAt: savedMessage.expiresAt,
                isSavedBySender: savedMessage.isSavedBySender,
                isSavedByReceiver: savedMessage.isSavedByReceiver,
                isSeen: savedMessage.isSeen || false,
                seenAt: savedMessage.seenAt || null
            };
            
            io.to(roomId).emit('receive_message', messageData);
            io.to(`user_${recipientEclipseId}`).emit('receive_message', messageData);
            console.log(`Message emitted to both rooms: ${roomId} and user_${recipientEclipseId}`);
        }
        
        res.status(201).json({ 
            message: 'Message sent securely',
            messageId: savedMessage._id,
            expiresAt: savedMessage.expiresAt,
            type: 'success'
        });

    } catch (error) {
        console.error('Error sending message:', error);
        res.status(500).json({ 
            message: 'Failed to send message',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const acceptOrbit = async (req, res) => {
    try {
        const { senderEclipseId } = req.body;
        
        if (!senderEclipseId) {
            return res.status(400).json({ 
                message: 'Sender Eclipse ID is required',
                type: 'validation_error'
            });
        }
        
        const sender = await findUserByEclipseId(senderEclipseId);
        if (!sender) {
            return res.status(404).json({ 
                message: 'Sender not found',
                type: 'user_not_found'
            });
        }
        const orbit = await Orbit.findOne({
            senderId: sender._id,
            receiverId: req.user.id,
            status: 'pending'
        });
        
        if (!orbit) {
            return res.status(404).json({ 
                message: 'No pending orbit request found',
                type: 'orbit_not_found'
            });
        }
        orbit.status = 'accepted';
        await orbit.save();

        // Ensure friends arrays exist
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
        
        res.json({ 
            message: 'Orbit request accepted',
            type: 'success',
            orbit: orbit
        });
        
    } catch (error) {
        console.error('Error accepting orbit:', error);
        res.status(500).json({ 
            message: 'Failed to accept orbit request',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const denyOrbit = async (req, res) => {
    try {
        const { senderEclipseId } = req.body;
        
        if (!senderEclipseId) {
            return res.status(400).json({ 
                message: 'Sender Eclipse ID is required',
                type: 'validation_error'
            });
        }
        
        const sender = await findUserByEclipseId(senderEclipseId);
        if (!sender) {
            return res.status(404).json({ 
                message: 'Sender not found',
                type: 'user_not_found'
            });
        }
        const orbit = await Orbit.findOne({
            senderId: sender._id,
            receiverId: req.user.id,
            status: 'pending'
        });
        
        if (!orbit) {
            return res.status(404).json({ 
                message: 'No pending orbit request found',
                type: 'orbit_not_found'
            });
        }
        orbit.status = 'denied';
        orbit.deniedAt = new Date();
        await orbit.save();
        
        res.json({ 
            message: 'Orbit request denied',
            type: 'success',
            orbit: orbit
        });
        
    } catch (error) {
        console.error('Error denying orbit:', error);
        res.status(500).json({ 
            message: 'Failed to deny orbit request',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const getConversation = async (req, res) => {
    try {
        const { eclipseId } = req.params;
        const { page = 1, limit = 50 } = req.query;
        const otherUser = await findUserByEclipseId(eclipseId);
        if (!otherUser) {
            return res.status(404).json({ 
                message: 'User not found',
                type: 'user_not_found'
            });
        }
        const messages = await Message.find({
            $or: [
                { sender: req.user.id, receiver: otherUser._id },
                { sender: otherUser._id, receiver: req.user.id }
            ]
        })
        .populate('sender', 'eclipseId username displayName avatar')
        .populate('receiver', 'eclipseId username displayName avatar')
        .sort({ createdAt: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);
        
        const decryptedMessages = messages.map(message => ({
            id: message._id,
            content: decryptMessage(message.content, message.iv, message.authTag),
            sender: message.sender,
            receiver: message.receiver,
            timestamp: message.createdAt,
            messageType: message.messageType || 'text',
            fileMetadata: message.fileMetadata || null,
            expiresAt: message.expiresAt,
            isSavedBySender: message.isSavedBySender,
            isSavedByReceiver: message.isSavedByReceiver,
            isSeen: message.isSeen || false,      
            seenAt: message.seenAt || null   
        }));

        res.json({
            messages: decryptedMessages.reverse(),
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                hasMore: messages.length === parseInt(limit)
            },
            type: 'success'
        });

    } catch (error) {
        console.error('Error getting conversation:', error);
        res.status(500).json({ 
            message: 'Failed to get conversation',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const getAllConversations = async (req, res) => {
    try {
        const conversations = await Message.aggregate([
            {
                $match: {
                    $or: [
                        { sender: req.user._id },
                        { receiver: req.user._id }
                    ]
                }
            },
            {
                $sort: { createdAt: -1 }
            },
            {
                $group: {
                    _id: {
                        $cond: {
                            if: { $eq: ['$sender', req.user._id] },
                            then: '$receiver',
                            else: '$sender'
                        }
                    },
                    lastMessage: { $first: '$$ROOT' }
                }
            },
            {
                $lookup: {
                    from: 'users',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'user'
                }
            },
            {
                $unwind: '$user'
            },
            {
                $project: {
                    user: {
                        _id: '$user._id',
                        eclipseId: '$user.eclipseId',
                        username: '$user.username',
                        displayName: '$user.displayName',
                        avatar: '$user.avatar'
                    },
                    lastMessage: {
                        _id: '$lastMessage._id',
                        content: '$lastMessage.content',
                        iv: '$lastMessage.iv',
                        authTag: '$lastMessage.authTag',
                        sender: '$lastMessage.sender',
                        createdAt: '$lastMessage.createdAt',
                        expiresAt: '$lastMessage.expiresAt',
                        messageType: '$lastMessage.messageType',
                        fileMetadata: '$lastMessage.fileMetadata'
                    }
                }
            },
            {
                $sort: { 'lastMessage.createdAt': -1 }
            }
        ]);
        const decryptedConversations = conversations.map(conv => ({
            user: conv.user,
            lastMessage: {
                id: conv.lastMessage._id,
                content: decryptMessage(conv.lastMessage.content, conv.lastMessage.iv, conv.lastMessage.authTag),
                isFromMe: conv.lastMessage.sender.toString() === req.user.id,
                timestamp: conv.lastMessage.createdAt,
                expiresAt: conv.lastMessage.expiresAt,
                messageType: conv.lastMessage.messageType || 'text',
                fileMetadata: conv.lastMessage.fileMetadata || null
            }
        }));

        res.json({ 
            conversations: decryptedConversations,
            type: 'success'
        });

    } catch (error) {
        console.error('Error getting conversations:', error);
        res.status(500).json({ 
            message: 'Failed to get conversations',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const saveMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        
        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ 
                message: 'Message not found',
                type: 'message_not_found'
            });
        }

        const isSender = message.sender.toString() === req.user.id;
        const isReceiver = message.receiver.toString() === req.user.id;

        if (!isSender && !isReceiver) {
            return res.status(403).json({ 
                message: 'Not authorized to save this message',
                type: 'authorization_error'
            });
        }
        if (isSender) {
            message.isSavedBySender = true;
        } else {
            message.isSavedByReceiver = true;
        }
        if (message.isSavedBySender && message.isSavedByReceiver) {
            message.expiresAt = null;
        }

        await message.save();
        const io = req.app.get('io');
        if (io) {
            const roomId = generateRoomId(req.user.eclipseId, 
                isSender ? message.receiver.eclipseId : message.sender.eclipseId);
            
            const updateData = {
                messageId: message._id,
                isSavedBySender: message.isSavedBySender,
                isSavedByReceiver: message.isSavedByReceiver,
                expiresAt: message.expiresAt
            };
            
            io.to(roomId).emit('message_saved', updateData);
        }

        res.json({ 
            message: 'Message saved successfully',
            type: 'success',
            isSavedBySender: message.isSavedBySender,
            isSavedByReceiver: message.isSavedByReceiver,
            expiresAt: message.expiresAt
        });

    } catch (error) {
        console.error('Error saving message:', error);
        res.status(500).json({ 
            message: 'Failed to save message',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const getSavedMessages = async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        
        const messages = await Message.find({
            $or: [
                { sender: req.user.id, isSavedBySender: true },
                { receiver: req.user.id, isSavedByReceiver: true }
            ]
        })
        .populate('sender', 'eclipseId username displayName avatar')
        .populate('receiver', 'eclipseId username displayName avatar')
        .sort({ createdAt: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

        const decryptedMessages = messages.map(message => ({
            id: message._id,
            content: decryptMessage(message.content, message.iv, message.authTag),
            sender: message.sender,
            receiver: message.receiver,
            timestamp: message.createdAt,
            savedAt: message.updatedAt,
            isSavedBySender: message.isSavedBySender,
            isSavedByReceiver: message.isSavedByReceiver
        }));

        res.json({
            savedMessages: decryptedMessages,
            type: 'success',
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                hasMore: messages.length === parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Error getting saved messages:', error);
        res.status(500).json({ 
            message: 'Failed to get saved messages',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const unsaveMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        
        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({ 
                message: 'Message not found',
                type: 'message_not_found'
            });
        }

        const isSender = message.sender.toString() === req.user.id;
        const isReceiver = message.receiver.toString() === req.user.id;

        if (!isSender && !isReceiver) {
            return res.status(403).json({ 
                message: 'Not authorized to unsave this message',
                type: 'authorization_error'
            });
        }
        if (isSender) {
            message.isSavedBySender = false;
        } else {
            message.isSavedByReceiver = false;
        }
        if (!message.isSavedBySender && !message.isSavedByReceiver && !message.expiresAt) {
            message.expiresAt = new Date(Date.now() + 5 * 60 * 1000); 
        }

        await message.save();
        const io = req.app.get('io');
        if (io) {
            const roomId = generateRoomId(req.user.eclipseId, 
                isSender ? message.receiver.eclipseId : message.sender.eclipseId);
            
            const updateData = {
                messageId: message._id,
                isSavedBySender: message.isSavedBySender,
                isSavedByReceiver: message.isSavedByReceiver,
                expiresAt: message.expiresAt
            };
            
            io.to(roomId).emit('message_unsaved', updateData);
        }

        res.json({ 
            message: 'Message unsaved successfully',
            type: 'success',
            isSavedBySender: message.isSavedBySender,
            isSavedByReceiver: message.isSavedByReceiver,
            expiresAt: message.expiresAt
        });

    } catch (error) {
        console.error('Error unsaving message:', error);
        res.status(500).json({ 
            message: 'Failed to unsave message',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

function generateRoomId(eclipseId1, eclipseId2) {
    return [eclipseId1, eclipseId2].sort().join('_');
}

const requestDownloadPermission = async (req, res) => {
    try {
        const { messageId } = req.params;    
        const message = await Message.findById(messageId)
            .populate('sender', 'eclipseId username displayName avatar')
            .populate('receiver', 'eclipseId username displayName avatar');
            
        if (!message) {
            return res.status(404).json({ 
                message: 'Message not found',
                type: 'message_not_found'
            });
        }

        if (message.messageType !== 'file') {
            return res.status(400).json({ 
                message: 'This message does not contain a file',
                type: 'invalid_message_type'
            });
        }

        console.log('🔔 Emitting download request to room:', `user_${message.sender.eclipseId}`);
        console.log('📤 Request data:', {
            messageId: message._id,
            requester: req.user.eclipseId,
            sender: message.sender.eclipseId
        });

        const isSender = message.sender._id.toString() === req.user.id;
        const isReceiver = message.receiver._id.toString() === req.user.id;

        if (!isSender && !isReceiver) {
            console.log("!isSender && !isReceiver")
            return res.status(403).json({ 
                message: 'Not authorized to request download',
                type: 'authorization_error'
            });
        }
        if (isSender) {
            return res.json({
                message: 'Download permitted',
                type: 'auto_granted',
                fileMetadata: message.fileMetadata
            });
        }

        // Check if permission already exists
        const existingPermission = message.fileMetadata.downloadPermissions.find(
            p => p.userId.toString() === req.user.id
        );

        if (existingPermission) {
            if (existingPermission.status === 'granted') {
                return res.json({
                    message: 'Download permission already granted',
                    type: 'already_granted',
                    fileMetadata: message.fileMetadata
                });
            } else if (existingPermission.status === 'pending') {
                return res.status(400).json({
                    message: 'Download permission request already pending',
                    type: 'already_pending'
                });
            } else if (existingPermission.status === 'denied') {
                return res.status(403).json({
                    message: 'Download permission was denied',
                    type: 'permission_denied'
                });
            }
        }

        // Add new permission request
        if (!message.fileMetadata.downloadPermissions) {
            message.fileMetadata.downloadPermissions = [];
        }
        
        message.fileMetadata.downloadPermissions.push({
            userId: req.user._id,
            status: 'pending',
            requestedAt: new Date()
        });

        await message.save();
        const io = req.app.get('io');
        if (io) {
        const senderRoom = `user_${message.sender.eclipseId}`;
        const receiverRoom = `user_${message.receiver.eclipseId}`;
        
        console.log('📡 Emitting to sender room:', senderRoom);
        console.log('📡 Emitting to receiver room:', receiverRoom);
        
        const permissionData = {
            messageId: message._id.toString(), // Convert ObjectId to string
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
        };
        
        // Emit to both sender's room (for their other devices) 
        // and to the conversation room
        io.to(senderRoom).emit('download_permission_request', permissionData);
        
        // Also emit to the conversation room to ensure both parties see it
        const roomId = generateRoomId(message.sender.eclipseId, message.receiver.eclipseId);
        io.to(roomId).emit('download_permission_request', permissionData);
        
        console.log('✅ Permission request emitted to both rooms');
        }

        res.json({
            message: 'Download permission requested',
            type: 'permission_requested'
        });

    } catch (error) {
        console.error('Error requesting download permission:', error);
        res.status(500).json({ 
            message: 'Failed to request download permission',
            type: 'error',
        });
    }
};

const respondToDownloadRequest = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { requesterEclipseId, action } = req.body;
        
        if (!requesterEclipseId || !action) {
            return res.status(400).json({ 
                message: 'Requester Eclipse ID and action are required',
                type: 'validation_error'
            });
        }

        if (action !== 'grant' && action !== 'deny') {
            return res.status(400).json({ 
                message: 'Action must be either "grant" or "deny"',
                type: 'validation_error'
            });
        }

        const message = await Message.findById(messageId)
            .populate('sender', 'eclipseId username displayName avatar')
            .populate('receiver', 'eclipseId username displayName avatar');
            
        if (!message) {
            return res.status(404).json({ 
                message: 'Message not found',
                type: 'message_not_found'
            });
        }
        if (message.sender._id.toString() !== req.user.id) {
            return res.status(403).json({ 
                message: 'Only the file sender can grant or deny download permission',
                type: 'authorization_error'
            });
        }

        const requester = await findUserByEclipseId(requesterEclipseId);
        if (!requester) {
            return res.status(404).json({ 
                message: 'Requester not found',
                type: 'user_not_found'
            });
        }

        const permission = message.fileMetadata.downloadPermissions.find(
            p => p.userId.toString() === requester._id.toString()
        );

        if (!permission) {
            return res.status(404).json({ 
                message: 'No download permission request found',
                type: 'request_not_found'
            });
        }

        if (permission.status !== 'pending') {
            return res.status(400).json({ 
                message: 'This request has already been responded to',
                type: 'already_responded'
            });
        }

        permission.status = action === 'grant' ? 'granted' : 'denied';
        permission.respondedAt = new Date();

        await message.save();

        // Emit socket event to requester
        const io = req.app.get('io');
        if (io) {
            io.to(`user_${requesterEclipseId}`).emit('download_permission_response', {
                messageId: message._id,
                status: permission.status,
                fileName: message.fileMetadata.fileName,
                fileMetadata: permission.status === 'granted' ? message.fileMetadata : null
            });
        }

        res.json({
            message: `Download permission ${permission.status}`,
            type: 'success',
            status: permission.status
        });

    } catch (error) {
        console.error('Error responding to download request:', error);
        res.status(500).json({ 
            message: 'Failed to respond to download request',
            type: 'error',
            error: process.env.NODE_ENV === 'development' ? error.message : {}
        });
    }
};

const downloadFile = async (req, res) => {
  console.log("🟦 [downloadFile] Request received.");

  try {
    const { messageId } = req.params;
    console.log("📦 [downloadFile] Message ID:", messageId);
    console.log("👤 [downloadFile] Request User:", req.user?.id);

    // 1️⃣ Find message
    const message = await Message.findById(messageId);
    if (!message) {
      console.warn("⚠️ [downloadFile] Message not found for ID:", messageId);
      return res.status(404).json({
        message: "Message not found",
        type: "message_not_found",
      });
    }
    console.log("✅ [downloadFile] Message found:", message._id.toString());

    // 2️⃣ Check if it’s a file-type message
    if (message.messageType !== "file") {
      console.warn("⚠️ [downloadFile] Message is not of type 'file'. Type:", message.messageType);
      return res.status(400).json({
        message: "This message does not contain a file",
        type: "invalid_message_type",
      });
    }

    // 3️⃣ Verify user permissions
    const isSender = message.sender.toString() === req.user.id;
    const isReceiver = message.receiver.toString() === req.user.id;
    console.log("🔍 [downloadFile] isSender:", isSender, "| isReceiver:", isReceiver);

    if (!isSender && !isReceiver) {
      console.warn("🚫 [downloadFile] Unauthorized access attempt by user:", req.user.id);
      return res.status(403).json({
        message: "Not authorized to download this file",
        type: "authorization_error",
      });
    }

    // 4️⃣ If user is receiver, check granted permissions
    if (!isSender) {
      console.log("🟨 [downloadFile] Checking download permissions for receiver:", req.user.id);
      const permission = message.fileMetadata.downloadPermissions?.find(
        (p) => p.userId.toString() === req.user.id
      );

      if (!permission) {
        console.warn("🚫 [downloadFile] No download permission entry found for user:", req.user.id);
        return res.status(403).json({
          message: "Download permission not granted",
          type: "permission_required",
        });
      }

      console.log("✅ [downloadFile] Download permission found:", permission);
      if (permission.status !== "granted") {
        console.warn("🚫 [downloadFile] Permission status is not granted:", permission.status);
        return res.status(403).json({
          message: "Download permission not granted",
          type: "permission_required",
        });
      }
    }

    // 5️⃣ Retrieve file details
    const filePath = message.fileMetadata.storagePath;
    const fileName = message.fileMetadata.fileName;
    console.log("📁 [downloadFile] File path:", filePath);
    console.log("📄 [downloadFile] File name:", fileName);

    // 6️⃣ Attempt download
    console.log("⬇️ [downloadFile] Initiating file download...");
    res.download(filePath, fileName, (err) => {
      if (err) {
        console.error("🔥 [downloadFile] Error during download:", err);
        if (!res.headersSent) {
          return res.status(500).json({
            message: "Failed to download file",
            type: "download_error",
          });
        }
      } else {
        console.log("✅ [downloadFile] File download completed successfully for:", fileName);
      }
    });

  } catch (error) {
    console.error("💥 [downloadFile] Exception caught:", error);
    res.status(500).json({
      message: "Failed to download file",
      type: "error",
      error: process.env.NODE_ENV === "development" ? error.message : {},
    });
  }
};



module.exports = {
    sendMessage,
    acceptOrbit,
    denyOrbit,
    getConversation,
    getAllConversations,
    saveMessage,
    getSavedMessages,
    unsaveMessage,
    generateRoomId,
    requestDownloadPermission,
    respondToDownloadRequest,
    downloadFile
}