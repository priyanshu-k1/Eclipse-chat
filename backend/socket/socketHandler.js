const { Server } = require('socket.io');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Message = require('../models/messageModel');
const Device = require('../models/deviceModel');
const findUserByEclipseId = require('../utils/findUserByEclipseId');

let ioInstance = null;
const getSocketIO = () => ioInstance;

const SETTABLE_STATUSES = new Set(['online', 'idle', 'away']);
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;

const touchDevice = async (deviceId) => {
  try {
    await Device.updateOne(
      {
        deviceId,
        status: 'active',
        $or: [{ lastSeenAt: null }, { lastSeenAt: { $lt: new Date(Date.now() - LAST_SEEN_THROTTLE_MS) } }]
      },
      { $set: { lastSeenAt: new Date() } }
    );
  } catch (error) {
    console.error('Error updating last seen:', error);
  }
};

function generateRoomId(eclipseId1, eclipseId2) {
  return [eclipseId1, eclipseId2].sort().join('_');
}

const canJoin = async (roomId, eclipseId) => {
  if (typeof roomId !== 'string') return false;

  let other = null;
  if (roomId.startsWith(`${eclipseId}_`)) other = roomId.slice(eclipseId.length + 1);
  else if (roomId.endsWith(`_${eclipseId}`)) other = roomId.slice(0, -(eclipseId.length + 1));

  if (!other || generateRoomId(eclipseId, other) !== roomId) return false;
  return Boolean(await findUserByEclipseId(other));
};

const initializeSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || '*',
      methods: ['GET', 'POST'],
      credentials: true
    },
    transports: ['websocket', 'polling'],
    allowEIO3: true
  });
  ioInstance = io;
  const onlineUsers = new Map();

  const listOnlineUsers = () =>
    Array.from(onlineUsers.entries()).map(([eclipseId, data]) => ({
      eclipseId,
      username: data.username,
      status: data.status,
      lastSeen: data.lastSeen
    }));

  const statusPayload = (eclipseId, username, status) => ({
    eclipseId,
    username,
    status,
    timestamp: new Date()
  });

  function updateUserActivity(eclipseId) {
    const userData = onlineUsers.get(eclipseId);
    if (!userData) return;

    userData.lastSeen = new Date();
    if (userData.status === 'away' || userData.status === 'idle') {
      userData.status = 'online';
      io.emit('user_status_update', statusPayload(eclipseId, userData.username, 'online'));
    }
  }

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findOne({ _id: decoded.id, 'tokens.token': token })
        .select('eclipseId username tokens.$');

      if (!user) {
        const failure = new Error('Authentication failed');
        const hash = crypto.createHash('sha256').update(token).digest('hex');
        if (await Device.exists({ userId: decoded.id, revokedTokenHashes: hash })) {
          failure.data = { type: 'device_revoked' };
        }
        return next(failure);
      }

      socket.userId = user._id.toString();
      socket.eclipseId = user.eclipseId;
      socket.username = user.username;
      socket.deviceId = user.tokens?.[0]?.deviceId || null;
      next();
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const { eclipseId, username } = socket;
    socket.join(`user_${eclipseId}`);
    if (socket.deviceId) {
      socket.join(`device_${socket.deviceId}`);
      touchDevice(socket.deviceId);
    }

    const markOnline = () => {
      const existing = onlineUsers.get(eclipseId);
      if (existing) {
        existing.socketIds.add(socket.id);
        existing.lastSeen = new Date();
        if (existing.status !== 'online') {
          existing.status = 'online';
          socket.broadcast.emit('user_status_update', statusPayload(eclipseId, username, 'online'));
        }
        return;
      }

      onlineUsers.set(eclipseId, {
        socketIds: new Set([socket.id]),
        username,
        status: 'online',
        lastSeen: new Date()
      });
      socket.broadcast.emit('user_status_update', statusPayload(eclipseId, username, 'online'));
    };

    markOnline();
    socket.emit('online_users_list', listOnlineUsers());

    socket.on('user_authenticated', () => {
      markOnline();
      socket.emit('online_users_list', listOnlineUsers());
    });

    socket.on('check_user_status', (data) => {
      const target = data?.eclipseId;
      if (typeof target !== 'string' || !target) return;

      const entry = onlineUsers.get(target);
      socket.emit('user_status_update', statusPayload(target, entry?.username || '', entry ? entry.status : 'offline'));
    });

    socket.on('join_room', async (roomId) => {
      try {
        if (await canJoin(roomId, eclipseId)) socket.join(roomId);
      } catch (error) {
        console.error('Error joining room:', error);
      }
    });

    socket.on('message_seen', async (data) => {
      try {
        const message = await Message.findById(data?.messageId).populate('sender', 'eclipseId');
        if (!message || message.isSeen || message.receiver.toString() !== socket.userId) return;

        message.isSeen = true;
        message.seenAt = new Date();
        if (!(message.isSavedBySender && message.isSavedByReceiver)) {
          message.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
        }
        await message.save();

        io.to(generateRoomId(message.sender.eclipseId, eclipseId)).emit('message_seen_update', {
          messageId: message._id,
          receiverId: data.receiverId,
          seenAt: message.seenAt,
          expiresAt: message.expiresAt,
          expiresIn: message.expiresAt ? '5 minutes' : null
        });
      } catch (error) {
        console.error('Error updating seen status:', error);
      }
    });

    socket.on('change_status', (newStatus) => {
      if (!SETTABLE_STATUSES.has(newStatus)) return;

      const userData = onlineUsers.get(eclipseId);
      if (!userData) return;

      userData.status = newStatus;
      userData.lastSeen = new Date();
      socket.broadcast.emit('user_status_update', statusPayload(eclipseId, username, newStatus));
    });

    socket.on('ping', () => {
      updateUserActivity(eclipseId);
      socket.emit('pong');
    });

    const typing = (isTyping) => (data) => {
      const roomId = generateRoomId(eclipseId, data?.recipientEclipseId);
      if (!socket.rooms.has(roomId)) return;

      socket.to(roomId).emit('user_typing', { eclipseId, username, isTyping });
      if (isTyping) updateUserActivity(eclipseId);
    };

    socket.on('typing_start', typing(true));
    socket.on('typing_stop', typing(false));
    socket.on('user_activity', () => updateUserActivity(eclipseId));

    socket.on('disconnect', () => {
      const userData = onlineUsers.get(eclipseId);
      if (!userData) return;

      userData.socketIds.delete(socket.id);
      if (userData.socketIds.size > 0) return;

      onlineUsers.delete(eclipseId);
      socket.broadcast.emit('user_status_update', statusPayload(eclipseId, username, 'offline'));
    });
  });

  setInterval(() => {
    const now = new Date();

    onlineUsers.forEach((userData, eclipseId) => {
      const inactive = now - userData.lastSeen;
      let status = userData.status;

      if (inactive > 15 * 60 * 1000) status = 'away';
      else if (inactive > 5 * 60 * 1000 && status === 'online') status = 'idle';

      if (status !== userData.status) {
        userData.status = status;
        io.emit('user_status_update', statusPayload(eclipseId, userData.username, status));
      }
    });
  }, 60000);

  io.getOnlineUsers = listOnlineUsers;
  return io;
};

module.exports = {
  initializeSocket,
  getSocketIO
};