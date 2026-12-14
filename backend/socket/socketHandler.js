const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Message = require('../models/messageModel');
const findUserByEclipseId = require('../utils/findUserByEclipseId');

let ioInstance = null;
const getSocketIO = () => ioInstance;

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

      if (!user) return next(new Error('Authentication failed'));

      socket.userId = user._id.toString();
      socket.eclipseId = user.eclipseId;
      socket.username = user.username;
      // Device this session is bound to (set by POST /api/e2ee/devices or /devices/bind).
      // Connect the socket AFTER binding, or reconnect once it is bound.
      socket.deviceId = user.tokens?.[0]?.deviceId || null;
      next();
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const { eclipseId, username } = socket;
    socket.join(`user_${eclipseId}`);
    // Per-device room: E2EE envelopes are delivered here, one ciphertext per device.
    if (socket.deviceId) socket.join(`device_${socket.deviceId}`);

    socket.on('user_authenticated', () => {
      onlineUsers.set(eclipseId, {
        socketId: socket.id,
        username,
        status: 'online',
        lastSeen: new Date()
      });
      socket.broadcast.emit('user_status_update', statusPayload(eclipseId, username, 'online'));
      socket.emit('online_users_list', listOnlineUsers());
    });

    socket.on('join_room', async (roomId) => {
      try {
        if (await canJoin(roomId, eclipseId)) socket.join(roomId);
      } catch (error) {
        console.error('Error joining room:', error);
      }
    });

    socket.on('private_message', (data) => {
      const { roomId, message, recipientId } = data || {};
      if (!socket.rooms.has(roomId)) return;

      updateUserActivity(eclipseId);
      socket.to(roomId).emit('receive_message', {
        message,
        senderId: eclipseId,
        recipientId,
        timestamp: new Date()
      });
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
      if (onlineUsers.get(eclipseId)?.socketId !== socket.id) return;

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
