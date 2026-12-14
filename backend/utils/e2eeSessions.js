const User = require('../models/userModel');
const Device = require('../models/deviceModel');
const OneTimeKey = require('../models/oneTimeKeyModel');
const { getSocketIO } = require('../socket/socketHandler');

const getActiveDevice = async (userId, deviceId) =>
  deviceId ? Device.findOne({ userId, deviceId, status: 'active' }) : null;
async function revokeDevices(user, deviceIds) {
  const ids = [...new Set((deviceIds || []).filter(Boolean))];
  if (!ids.length) return;

  await Device.updateMany(
    { userId: user._id, deviceId: { $in: ids }, status: { $ne: 'revoked' } },
    {
      $set: { status: 'revoked', revokedAt: new Date(), isPrimary: false },
      $unset: { fallbackKey: '' }
    }
  );
  await OneTimeKey.deleteMany({ userId: user._id, deviceId: { $in: ids } });
  await User.updateOne({ _id: user._id }, { $pull: { tokens: { deviceId: { $in: ids } } } });

  const io = getSocketIO();
  if (io) {
    ids.forEach((id) => io.in(`device_${id}`).disconnectSockets(true));
    io.to(`user_${user.eclipseId}`).emit('devices_changed', { reason: 'revoked', deviceIds: ids });
  }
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

module.exports = { getActiveDevice, revokeDevices, planSessionPurge };
