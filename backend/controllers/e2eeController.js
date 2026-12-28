const crypto = require('crypto');
const User = require('../models/userModel');
const Device = require('../models/deviceModel');
const OneTimeKey = require('../models/oneTimeKeyModel');
const Orbit = require('../models/orbitModel');
const KeyBackup = require('../models/keyBackupModel');
const findUserByEclipseId = require('../utils/findUserByEclipseId');
const { getSocketIO } = require('../socket/socketHandler');
const { isKey, isSig, verifyEd25519, devicePayload, bindPayload, promotePayload, allow } = require('../utils/e2eeCrypto');
const { revokeDevices } = require('../utils/e2eeSessions');
const { notifyContacts } = require('../utils/e2eeNotify');
const bcrypt = require('bcrypt');

const MAX_LIVE_DEVICES = 5;
const MAX_PENDING_DEVICES = 3;
const MAX_ONE_TIME_KEYS = 100;
const PENDING_TTL_MS = 30 * 60 * 1000;
const MAX_BACKUP_CHARS = 32 * 1024;

const fail = (res, status, type, message, error) =>
  res.status(status).json({
    message,
    type,
    ...(error && process.env.NODE_ENV === 'development' ? { error: error.message } : {})
  });

const HANDOVER_MS = 10 * 60 * 1000;

const emitDevicesChanged = (user, reason) => {
  const io = getSocketIO();
  if (io) io.to(`user_${user.eclipseId}`).emit('devices_changed', { reason });
};

const publicDevice = (d, currentDeviceId) => ({
  deviceId: d.deviceId,
  name: d.name,
  identityKey: d.identityKey,
  signingKey: d.signingKey,
  rootSignature: d.rootSignature || null,
  isPrimary: d.isPrimary,
  status: d.status,
  createdAt: d.createdAt,
  approvedAt: d.approvedAt || null,
  lastSeenAt: d.lastSeenAt || null,
  isCurrent: d.deviceId === currentDeviceId,
  ...(d.deviceId === currentDeviceId
    ? {
        dropRoot: Boolean(d.dropRoot),
        handover:
          d.handover && d.handover.expiresAt > new Date()
            ? { fromDeviceId: d.handover.fromDeviceId, kind: d.handover.kind, body: d.handover.body }
            : null
      }
    : {})
});

const bindToken = (req, deviceId) =>
  User.updateOne({ _id: req.user._id, 'tokens.token': req.token }, { $set: { 'tokens.$.deviceId': deviceId } });

const registerDevice = async (req, res) => {
  try {
    if (req.deviceId) return fail(res, 409, 'already_bound', 'This session is already bound to a device');

    const { name, identityKey, signingKey } = req.body || {};
    if (!isKey(identityKey) || !isKey(signingKey)) {
      return fail(res, 400, 'validation_error', 'Valid identityKey and signingKey are required');
    }

    const live = await Device.find({ userId: req.user._id, status: { $in: ['pending', 'active'] } }).select('status reapproval');
    if (live.length >= MAX_LIVE_DEVICES) {
      return fail(res, 409, 'device_limit', `You can link at most ${MAX_LIVE_DEVICES} devices`);
    }
    if (live.filter((d) => d.status === 'pending' && !d.reapproval).length >= MAX_PENDING_DEVICES) {
      return fail(res, 429, 'too_many_pending', 'Too many devices are waiting for approval');
    }

    const device = await Device.create({
      userId: req.user._id,
      deviceId: crypto.randomUUID(),
      name: String(name || 'Unknown device').trim().slice(0, 100) || 'Unknown device',
      identityKey,
      signingKey,
      status: 'pending',
      expiresAt: new Date(Date.now() + PENDING_TTL_MS)
    });
    await bindToken(req, device.deviceId);

    const io = getSocketIO();
    if (io) {
      io.to(`user_${req.user.eclipseId}`).emit('device_link_requested', {
        deviceId: device.deviceId,
        name: device.name,
        createdAt: device.createdAt
      });
    }

    res.status(201).json({
      type: 'success',
      deviceId: device.deviceId,
      status: device.status,
      expiresAt: device.expiresAt,
      accountHasRootKey: Boolean(req.user.rootKey)
    });
  } catch (error) {
    console.error('Error registering device:', error);
    fail(res, 500, 'error', 'Failed to register device', error);
  }
};

const bindDevice = async (req, res) => {
  try {
    if (req.deviceId) return fail(res, 409, 'already_bound', 'This session is already bound to a device');

    const { deviceId, proof } = req.body || {};
    if (typeof deviceId !== 'string' || !isSig(proof)) {
      return fail(res, 400, 'validation_error', 'deviceId and proof are required');
    }

    const device = await Device.findOne({ userId: req.user._id, deviceId });
    if (!device) return fail(res, 404, 'device_not_found', 'Device not found. Register a new device.');
    if (device.status === 'revoked') {
      return fail(res, 410, 'device_revoked', 'This device was removed. Discard its keys and register a new device.');
    }
    if (!verifyEd25519(device.signingKey, bindPayload(req.token), proof)) {
      return fail(res, 403, 'invalid_proof', 'Device proof is invalid');
    }

    await bindToken(req, device.deviceId);
    device.lastSeenAt = new Date();
    await device.save();

    res.json({ type: 'success', deviceId: device.deviceId, status: device.status, isPrimary: device.isPrimary });
  } catch (error) {
    console.error('Error binding device:', error);
    fail(res, 500, 'error', 'Failed to bind device', error);
  }
};

const listDevices = async (req, res) => {
  try {
    const devices = await Device.find({
      userId: req.user._id,
      status: { $in: ['pending', 'active'] }
    }).sort({ createdAt: 1 });

    res.json({
      type: 'success',
      rootKey: req.user.rootKey || null,
      rootKeyVersion: req.user.rootKeyVersion || 0,
      devices: devices
        .filter((d) => d.deviceId === req.deviceId || !d.reapproval || d.reapproveUntil > new Date())
        .map((d) => publicDevice(d, req.deviceId))
    });
  } catch (error) {
    fail(res, 500, 'error', 'Failed to list devices', error);
  }
};

const approveDevice = async (req, res) => {
  try {
    const { rootSignature, rootKey } = req.body || {};
    if (!isSig(rootSignature)) return fail(res, 400, 'validation_error', 'rootSignature is required');

    const device = await Device.findOne({ userId: req.user._id, deviceId: req.params.deviceId, status: 'pending' });
    if (!device || (device.reapproval && !(device.reapproveUntil > new Date()))) {
      return fail(res, 404, 'device_not_found', 'No pending device found. It may have expired.');
    }

    const payload = devicePayload(req.user._id, device.deviceId, device.identityKey, device.signingKey);
    const account = await User.findById(req.user._id).select('rootKey');

    let makePrimary = false;
    if (!account.rootKey) {
      if (!isKey(rootKey)) return fail(res, 400, 'validation_error', 'rootKey is required for the first device');
      if (!verifyEd25519(rootKey, payload, rootSignature)) {
        return fail(res, 400, 'invalid_signature', 'Signature does not match the device keys');
      }
      const pinned = await User.updateOne({ _id: req.user._id, rootKey: null }, { $set: { rootKey, rootKeyVersion: 1 } });
      if (pinned.modifiedCount !== 1) {
        return fail(res, 409, 'root_key_exists', 'This account already has a root key. Link from your primary device.');
      }
      makePrimary = true;
    } else if (!verifyEd25519(account.rootKey, payload, rootSignature)) {
      return fail(res, 400, 'invalid_signature', 'Signature does not match the account root key');
    }

    const activated = await Device.findOneAndUpdate(
      { _id: device._id, status: 'pending' },
      {
        $set: { status: 'active', rootSignature, approvedAt: new Date(), isPrimary: makePrimary, reapproval: false },
        $unset: { expiresAt: '', reapproveUntil: '' }
      },
      { new: true }
    );
    if (!activated) return fail(res, 409, 'device_not_pending', 'Device is no longer pending');

    emitDevicesChanged(req.user, 'approved');
    await notifyContacts(req.user);
    res.json({ type: 'success', device: publicDevice(activated, req.deviceId) });
  } catch (error) {
    console.error('Error approving device:', error);
    fail(res, 500, 'error', 'Failed to approve device', error);
  }
};

const promoteDevice = async (req, res) => {
  try {
    if (!allow(`promote:${req.user.id}`, 5, 10 * 60 * 1000)) {
      return fail(res, 429, 'rate_limited', 'Too many attempts. Try again later.');
    }

    const { deviceId } = req.device;
    if (req.params.deviceId !== deviceId) {
      return fail(res, 403, 'not_current_device', 'A device can only promote itself');
    }

    const { rootSignature } = req.body || {};
    if (!isSig(rootSignature)) return fail(res, 400, 'validation_error', 'rootSignature is required');

    const account = await User.findById(req.user._id).select('rootKey');
    if (!account?.rootKey || !verifyEd25519(account.rootKey, promotePayload(req.user._id, deviceId, req.token), rootSignature)) {
      return fail(res, 400, 'invalid_signature', 'Signature does not match the account root key');
    }

    if (req.device.dropRoot) return fail(res, 403, 'handed_over', 'This device handed over the primary role');

    await Device.updateMany(
      { userId: req.user._id, deviceId: { $ne: deviceId }, isPrimary: true },
      { $set: { isPrimary: false, dropRoot: true } }
    );
    await Device.updateOne(
      { _id: req.device._id, status: 'active' },
      { $set: { isPrimary: true, dropRoot: false }, $unset: { handover: '' } }
    );

    emitDevicesChanged(req.user, 'promoted');
    res.json({ type: 'success', deviceId, isPrimary: true });
  } catch (error) {
    console.error('Error promoting device:', error);
    fail(res, 500, 'error', 'Failed to make this device primary', error);
  }
};

const startHandover = async (req, res) => {
  try {
    if (!allow(`handover:${req.user.id}`, 5, 10 * 60 * 1000)) {
      return fail(res, 429, 'rate_limited', 'Too many attempts. Try again later.');
    }
    if (!req.device.isPrimary) return fail(res, 403, 'primary_required', 'Only the primary device can hand over');

    const { password, kind, body } = req.body || {};
    if (typeof password !== 'string' || !password) return fail(res, 400, 'validation_error', 'Password is required');
    if (![0, 1].includes(kind) || typeof body !== 'string' || !body || body.length > 4096) {
      return fail(res, 400, 'validation_error', 'A valid envelope is required');
    }

    const account = await User.findById(req.user._id).select('password');
    if (!account || !(await bcrypt.compare(password, account.password))) {
      return fail(res, 403, 'wrong_password', 'That password is incorrect');
    }

    const result = await Device.updateOne(
      { userId: req.user._id, deviceId: req.params.deviceId, status: 'active', isPrimary: false },
      {
        $set: {
          handover: { fromDeviceId: req.device.deviceId, kind, body, expiresAt: new Date(Date.now() + HANDOVER_MS) }
        }
      }
    );
    if (!result.matchedCount) return fail(res, 404, 'not_found', 'That device cannot be made primary');

    emitDevicesChanged(req.user, 'handover');
    res.json({ type: 'success' });
  } catch (error) {
    console.error('Error starting handover:', error);
    fail(res, 500, 'error', 'Failed to start the handover', error);
  }
};

const confirmRootDropped = async (req, res) => {
  try {
    await Device.updateOne({ _id: req.device._id }, { $set: { dropRoot: false } });
    res.json({ type: 'success' });
  } catch (error) {
    fail(res, 500, 'error', 'Failed to update this device', error);
  }
};

const rerequestApproval = async (req, res) => {
  try {
    const until = new Date(Date.now() + PENDING_TTL_MS);
    const result = await Device.updateOne(
      {
        userId: req.user._id,
        deviceId: req.deviceId,
        status: 'pending',
        reapproval: true,
        $or: [{ reapproveUntil: null }, { reapproveUntil: { $lte: new Date() } }]
      },
      { $set: { reapproveUntil: until } }
    );
    if (result.modifiedCount) emitDevicesChanged(req.user, 'reapproval_requested');
    res.json({ type: 'success' });
  } catch (error) {
    fail(res, 500, 'error', 'Failed to request approval', error);
  }
};

const replaceKeys = async (req, res) => {
  try {
    if (!allow(`rotate:${req.user.id}`, 5, 10 * 60 * 1000)) {
      return fail(res, 429, 'rate_limited', 'Too many attempts. Try again later.');
    }
    const { mode, password, rootKey, rootSignature, backup, removeDeviceIds = [] } = req.body || {};
    if (!['rotate', 'reset'].includes(mode) || typeof password !== 'string' || !password) {
      return fail(res, 400, 'validation_error', 'mode and password are required');
    }
    if (!isKey(rootKey) || !isSig(rootSignature) || !Array.isArray(removeDeviceIds)) {
      return fail(res, 400, 'validation_error', 'Valid rootKey and rootSignature are required');
    }
    if (typeof backup !== 'string' || !backup.length || backup.length > MAX_BACKUP_CHARS || !/^[A-Za-z0-9+/_=-]+$/.test(backup)) {
      return fail(res, 400, 'validation_error', 'Invalid backup blob');
    }

    const account = await User.findById(req.user._id).select('password rootKey rootKeyVersion');
    if (!account || !(await bcrypt.compare(password, account.password))) {
      return fail(res, 403, 'wrong_password', 'That password is incorrect');
    }

    const device = req.deviceId
      ? await Device.findOne({ userId: req.user._id, deviceId: req.deviceId, status: { $in: ['pending', 'active'] } })
      : null;
    if (!device) return fail(res, 403, 'device_required', 'This session has no device');
    if (mode === 'rotate' && !(device.status === 'active' && device.isPrimary)) {
      return fail(res, 403, 'primary_required', 'Only the primary device can replace the security keys');
    }
    if (mode === 'reset' && device.status !== 'pending') {
      return fail(res, 403, 'reset_not_allowed', 'Reset is only for a device that cannot be approved');
    }
    const payload = devicePayload(req.user._id, device.deviceId, device.identityKey, device.signingKey);
    if (!account.rootKey || rootKey === account.rootKey || !verifyEd25519(rootKey, payload, rootSignature)) {
      return fail(res, 400, 'invalid_signature', 'Signature does not match the new keys');
    }

    const others = await Device.find({
      userId: req.user._id,
      deviceId: { $ne: device.deviceId },
      status: { $in: ['pending', 'active'] }
    }).select('deviceId');
    const removeIds = others
      .map((d) => d.deviceId)
      .filter((id) => mode === 'reset' || removeDeviceIds.includes(id));

    const version = (account.rootKeyVersion || 0) + 1;
    const changed = await User.updateOne(
      { _id: req.user._id, rootKey: account.rootKey },
      { $set: { rootKey, rootKeyVersion: version } }
    );
    if (changed.modifiedCount !== 1) return fail(res, 409, 'root_key_changed', 'The keys changed. Try again.');

    await KeyBackup.findOneAndUpdate({ userId: req.user._id }, { $set: { blob: backup, version: 1 } }, { upsert: true });
    await Device.updateOne(
      { _id: device._id },
      {
        $set: { status: 'active', isPrimary: true, rootSignature, approvedAt: new Date(), reapproval: false, dropRoot: false },
        $unset: { expiresAt: '', reapproveUntil: '', handover: '' }
      }
    );
    await Device.updateMany(
      { userId: req.user._id, deviceId: { $nin: [device.deviceId, ...removeIds] }, status: 'active' },
      {
        $set: { status: 'pending', isPrimary: false, reapproval: true, dropRoot: false },
        $unset: { rootSignature: '', approvedAt: '', handover: '', reapproveUntil: '' }
      }
    );
    await revokeDevices(req.user, removeIds);

    emitDevicesChanged(req.user, 'rotated');
    await notifyContacts(req.user);
    res.json({ type: 'success', rootKeyVersion: version });
  } catch (error) {
    console.error('Error replacing keys:', error);
    fail(res, 500, 'error', 'Failed to replace the security keys', error);
  }
};

const revokeDevice = async (req, res) => {
  try {
    const target = await Device.findOne({
      userId: req.user._id,
      deviceId: req.params.deviceId,
      status: { $in: ['pending', 'active'] }
    });
    if (!target) return fail(res, 404, 'device_not_found', 'Device not found');

    if (target.isPrimary) {
      return fail(
        res, 403, 'primary_protected',
        'The primary device cannot be removed here. Recover the account or promote another device first.'
      );
    }

    await revokeDevices(req.user, [target.deviceId]);
    res.json({ type: 'success', message: 'Device removed' });
  } catch (error) {
    console.error('Error revoking device:', error);
    fail(res, 500, 'error', 'Failed to remove device', error);
  }
};

const uploadKeys = async (req, res) => {
  try {
    const { oneTimeKeys = [], fallbackKey } = req.body || {};
    if (!Array.isArray(oneTimeKeys) || oneTimeKeys.length > MAX_ONE_TIME_KEYS) {
      return fail(res, 400, 'validation_error', `Send at most ${MAX_ONE_TIME_KEYS} one-time keys`);
    }

    const valid = (k) => k && typeof k.keyId === 'string' && k.keyId.length > 0 && k.keyId.length <= 64 && isKey(k.key);
    if (!oneTimeKeys.every(valid) || (fallbackKey !== undefined && !valid(fallbackKey))) {
      return fail(res, 400, 'validation_error', 'Malformed key');
    }

    const existing = await OneTimeKey.countDocuments({ deviceId: req.device.deviceId });
    if (existing + oneTimeKeys.length > MAX_ONE_TIME_KEYS) {
      return fail(res, 400, 'too_many_keys', `Device may hold at most ${MAX_ONE_TIME_KEYS} one-time keys (has ${existing})`);
    }

    if (oneTimeKeys.length) {
      try {
        await OneTimeKey.insertMany(
          oneTimeKeys.map(({ keyId, key }) => ({
            userId: req.user._id,
            deviceId: req.device.deviceId,
            keyId,
            key
          })),
          { ordered: false }
        );
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    if (fallbackKey) {
      await Device.updateOne(
        { _id: req.device._id },
        { $set: { fallbackKey: { keyId: fallbackKey.keyId, key: fallbackKey.key } } }
      );
    }

    const count = await OneTimeKey.countDocuments({ deviceId: req.device.deviceId });
    res.status(201).json({ type: 'success', oneTimeKeys: count, max: MAX_ONE_TIME_KEYS });
  } catch (error) {
    console.error('Error uploading keys:', error);
    fail(res, 500, 'error', 'Failed to upload keys', error);
  }
};

const keyCount = async (req, res) => {
  try {
    const count = await OneTimeKey.countDocuments({ deviceId: req.device.deviceId });
    res.json({ type: 'success', oneTimeKeys: count, max: MAX_ONE_TIME_KEYS, hasFallbackKey: Boolean(req.device.fallbackKey) });
  } catch (error) {
    fail(res, 500, 'error', 'Failed to count keys', error);
  }
};

const getBundle = async (req, res) => {
  try {
    const claim = new Set(String(req.query.claim || '').split(',').filter(Boolean).slice(0, 16));
    const limited = claim.size
      ? !allow(`claim:${req.user.id}:${req.params.eclipseId}`, 30, 10 * 60 * 1000)
      : !allow(`bundle:${req.user.id}`, 600, 10 * 60 * 1000);
    if (limited) {
      return fail(res, 429, 'rate_limited', 'Too many key requests. Try again later.');
    }

    const found = await findUserByEclipseId(req.params.eclipseId);
    if (!found) return fail(res, 404, 'user_not_found', 'User not found');

    const target = await User.findById(found._id).select('rootKey rootKeyVersion eclipseId');
    const devices = target.rootKey
      ? await Device.find({ userId: target._id, status: 'active', rootSignature: { $exists: true } })
      : [];

    const bundle = await Promise.all(
      devices.map(async (d) => {
        const otk = claim.has(d.deviceId) ? await OneTimeKey.findOneAndDelete({ deviceId: d.deviceId }) : null;
        return {
          deviceId: d.deviceId,
          identityKey: d.identityKey,
          signingKey: d.signingKey,
          rootSignature: d.rootSignature,
          oneTimeKey: otk ? { keyId: otk.keyId, key: otk.key } : null,
          fallbackKey: claim.has(d.deviceId) && d.fallbackKey ? { keyId: d.fallbackKey.keyId, key: d.fallbackKey.key } : null
        };
      })
    );

    res.json({
      type: 'success',
      eclipseId: target.eclipseId,
      userId: target._id,
      rootKey: target.rootKey || null,
      rootKeyVersion: target.rootKeyVersion || 0,
      devices: bundle
    });
  } catch (error) {
    console.error('Error fetching bundle:', error);
    fail(res, 500, 'error', 'Failed to fetch key bundle', error);
  }
};

const getContact = async (req, res) => {
  try {
    if (!allow(`contact:${req.user.id}`, 120, 10 * 60 * 1000)) {
      return fail(res, 429, 'rate_limited', 'Too many requests. Try again later.');
    }

    const found = await findUserByEclipseId(req.params.eclipseId);
    if (!found) return fail(res, 404, 'user_not_found', 'User not found');

    const orbit = await Orbit.findOne({
      status: { $in: ['pending', 'accepted'] },
      $or: [
        { senderId: req.user._id, receiverId: found._id },
        { senderId: found._id, receiverId: req.user._id }
      ]
    }).select('senderId status createdAt updatedAt');
    if (!orbit) return fail(res, 403, 'not_connected', 'You are not connected with this user');

    const target = await User.findById(found._id).select('rootKey rootKeyVersion eclipseId username displayName avatar');
    const [theirDevices, yourDevices] = await Promise.all([
      Device.countDocuments({ userId: target._id, status: 'active' }),
      Device.countDocuments({ userId: req.user._id, status: 'active' })
    ]);

    res.json({
      type: 'success',
      contact: {
        userId: target._id,
        eclipseId: target.eclipseId,
        username: target.username,
        displayName: target.displayName,
        avatar: target.avatar
      },
      connection: {
        status: orbit.status,
        since: orbit.status === 'accepted' ? orbit.updatedAt : orbit.createdAt,
        initiatedByMe: String(orbit.senderId) === String(req.user._id)
      },
      security: {
        rootKey: target.rootKey || null,
        rootKeyVersion: target.rootKeyVersion || 0,
        activeDevices: theirDevices
      },
      you: { activeDevices: yourDevices }
    });
  } catch (error) {
    console.error('Error fetching contact info:', error);
    fail(res, 500, 'error', 'Failed to fetch contact info', error);
  }
};

const putBackup = async (req, res) => {
  try {
    if (!req.device.isPrimary) return fail(res, 403, 'primary_required', 'Only the primary device can update the backup');

    const { blob, version } = req.body || {};
    if (typeof blob !== 'string' || !blob.length || blob.length > MAX_BACKUP_CHARS || !/^[A-Za-z0-9+/_=-]+$/.test(blob)) {
      return fail(res, 400, 'validation_error', 'Invalid backup blob');
    }

    const saved = await KeyBackup.findOneAndUpdate(
      { userId: req.user._id },
      { $set: { blob, version: Number.isInteger(version) && version > 0 ? version : 1 } },
      { upsert: true, new: true }
    );
    res.json({ type: 'success', version: saved.version, updatedAt: saved.updatedAt });
  } catch (error) {
    console.error('Error saving backup:', error);
    fail(res, 500, 'error', 'Failed to save backup', error);
  }
};

const getBackup = async (req, res) => {
  try {
    if (!allow(`backup:${req.user.id}`, 5, 10 * 60 * 1000)) {
      return fail(res, 429, 'rate_limited', 'Too many attempts. Try again later.');
    }
    const backup = await KeyBackup.findOne({ userId: req.user._id });
    if (!backup) return fail(res, 404, 'backup_not_found', 'No backup exists for this account');
    res.json({ type: 'success', blob: backup.blob, version: backup.version, updatedAt: backup.updatedAt });
  } catch (error) {
    fail(res, 500, 'error', 'Failed to fetch backup', error);
  }
};

module.exports = {
  rerequestApproval,
  replaceKeys,
  startHandover,
  confirmRootDropped,
  registerDevice,
  bindDevice,
  listDevices,
  approveDevice,
  promoteDevice,
  revokeDevice,
  uploadKeys,
  keyCount,
  getBundle,
  getContact,
  putBackup,
  getBackup
};