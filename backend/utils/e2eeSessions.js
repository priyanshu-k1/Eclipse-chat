const crypto = require('crypto');
const User = require('../models/userModel');
const Device = require('../models/deviceModel');
const OneTimeKey = require('../models/oneTimeKeyModel');
const Message = require('../models/messageModel');
const { getSocketIO } = require('../socket/socketHandler');
const { notifyContacts } = require('./e2eeNotify');

const REMOVAL_GRACE_MS = 2000;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const getActiveDevice = async (userId, deviceId) =>
  deviceId ? Device.findOne({ userId, deviceId, status: 'active' }) : null;
async function revokeDevices(user, deviceIds) {
  const ids = [...new Set((deviceIds || []).filter(Boolean))];
  if (!ids.length) return;

  const account = await User.findById(user._id).select('tokens');
  const activeCount = await Device.countDocuments({ userId: user._id, deviceId: { $in: ids }, status: 'active' });

  await Promise.all(
    ids.map((id) => {
      const hashes = (account?.tokens || []).filter((t) => t.deviceId === id).map((t) => hashToken(t.token));
      return hashes.length
        ? Device.updateOne({ userId: user._id, deviceId: id }, { $addToSet: { revokedTokenHashes: { $each: hashes } } })
        : null;
    })
  );

  await Device.updateMany(
    { userId: user._id, deviceId: { $in: ids }, status: { $ne: 'revoked' } },
    {
      $set: { status: 'revoked', revokedAt: new Date(), isPrimary: false },
      $unset: { fallbackKey: '' }
    }
  );
  await OneTimeKey.deleteMany({ userId: user._id, deviceId: { $in: ids } });
  await Message.updateMany(
    { 'envelopes.deviceId': { $in: ids } },
    { $pull: { envelopes: { deviceId: { $in: ids } } } }
  );
  await Message.updateMany(
    { 'reactions.envelopes.deviceId': { $in: ids } },
    { $pull: { 'reactions.$[].envelopes': { deviceId: { $in: ids } } } }
  );
  await User.updateOne({ _id: user._id }, { $pull: { tokens: { deviceId: { $in: ids } } } });

  const io = getSocketIO();
  if (io) {
    ids.forEach((id) => {
      io.to(`device_${id}`).emit('device_removed', { deviceId: id });
      setTimeout(() => io.in(`device_${id}`).disconnectSockets(true), REMOVAL_GRACE_MS).unref?.();
    });
    io.to(`user_${user.eclipseId}`).emit('devices_changed', { reason: 'revoked', deviceIds: ids });
  }
  if (activeCount) await notifyContacts(user);
}
async function planSessionPurge(user, req) {
  let protectedId = null;

  if (user.rootKey) {
    const acting = await getActiveDevice(user._id, req.deviceId);
    if (!acting) {
      return {
        error: {
          status: 403,
          body: { message: 'Approve this device before managing other sessions.', type: 'device_not_active' }
        }
      };
    }
    if (!acting.isPrimary) {
      const primary = await Device.findOne({ userId: user._id, isPrimary: true, status: 'active' });
      protectedId = primary ? primary.deviceId : null;
    }
  }

  const current = user.tokens.find((t) => t.token === req.token);
  const keepDeviceId = current ? current.deviceId : null;

  const keepTokens = user.tokens.filter(
    (t) => t.token === req.token || (protectedId && t.deviceId === protectedId)
  );
  const kept = new Set(keepTokens.map((t) => t.token));
  const revokeIds = [
    ...new Set(
      user.tokens
        .filter((t) => !kept.has(t.token))
        .map((t) => t.deviceId)
        .filter((id) => id && id !== keepDeviceId)
    )
  ];

  return { keepTokens, revokeIds, skippedPrimary: Boolean(protectedId) };
}

module.exports = { getActiveDevice, revokeDevices, planSessionPurge, hashToken };