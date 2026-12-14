const crypto = require('crypto');
const User = require('../models/userModel');
const Device = require('../models/deviceModel');
const OneTimeKey = require('../models/oneTimeKeyModel');
const KeyBackup = require('../models/keyBackupModel');
const findUserByEclipseId = require('../utils/findUserByEclipseId');
const { getSocketIO } = require('../socket/socketHandler');
const { isKey, isSig, verifyEd25519, devicePayload, bindPayload, allow } = require('../utils/e2eeCrypto');
const { revokeDevices } = require('../utils/e2eeSessions');

const MAX_LIVE_DEVICES = 5;          // active + pending
const MAX_PENDING_DEVICES = 3;
const MAX_ONE_TIME_KEYS = 100;       // per device
const PENDING_TTL_MS = 30 * 60 * 1000;
const MAX_BACKUP_CHARS = 32 * 1024;  // stays under express.json's default 100kb limit

const fail = (res, status, type, message, error) =>
  res.status(status).json({
    message,
    type,
    ...(error && process.env.NODE_ENV === 'development' ? { error: error.message } : {})
  });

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
  isCurrent: d.deviceId === currentDeviceId
});

const bindToken = (req, deviceId) =>
  User.updateOne({ _id: req.user._id, 'tokens.token': req.token }, { $set: { 'tokens.$.deviceId': deviceId } });

// POST /devices  { name, identityKey, signingKey }
// Registers this session's device as PENDING. It cannot send or receive until
// a root-key signature activates it (see approveDevice).
const registerDevice = async (req, res) => {
  try {
    if (req.deviceId) return fail(res, 409, 'already_bound', 'This session is already bound to a device');

    const { name, identityKey, signingKey } = req.body || {};
    if (!isKey(identityKey) || !isKey(signingKey)) {
      return fail(res, 400, 'validation_error', 'Valid identityKey and signingKey are required');
    }

    const live = await Device.find({ userId: req.user._id, status: { $in: ['pending', 'active'] } }).select('status');
    if (live.length >= MAX_LIVE_DEVICES) {
      return fail(res, 409, 'device_limit', `You can link at most ${MAX_LIVE_DEVICES} devices`);
    }
    if (live.filter((d) => d.status === 'pending').length >= MAX_PENDING_DEVICES) {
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

    res.status(201).json({
      type: 'success',
      deviceId: device.deviceId,
      status: device.status,
      expiresAt: device.expiresAt,
      // true  -> link from your primary device (QR) or recover with the backup code
      // false -> first device: generate the root key and call approve with rootKey
      accountHasRootKey: Boolean(req.user.rootKey)
    });
  } catch (error) {
    console.error('Error registering device:', error);
    fail(res, 500, 'error', 'Failed to register device', error);
  }
};

// POST /devices/bind  { deviceId, proof }
// Re-attaches an existing device to a fresh login. `proof` is the device's
// Ed25519 signature over bindPayload(token), so knowing a deviceId is not enough.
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

// GET /devices
const listDevices = async (req, res) => {
  try {
    const devices = await Device.find({
      userId: req.user._id,
      status: { $in: ['pending', 'active'] }
    }).sort({ createdAt: 1 });

    res.json({
      type: 'success',
      rootKey: req.user.rootKey || null,
      devices: devices.map((d) => publicDevice(d, req.deviceId))
    });
  } catch (error) {
    fail(res, 500, 'error', 'Failed to list devices', error);
  }
};

// POST /devices/:deviceId/approve  { rootSignature, rootKey? }
// Activates a pending device. The authority is the root-key signature, not the
// caller's session, so a password alone can never activate a device.
//  - Account already has a root key: signature is checked against it.
//  - First device ever: `rootKey` (public) is pinned to the account (TOFU) and
//    the device becomes primary.
const approveDevice = async (req, res) => {
  try {
    const { rootSignature, rootKey } = req.body || {};
    if (!isSig(rootSignature)) return fail(res, 400, 'validation_error', 'rootSignature is required');

    const device = await Device.findOne({ userId: req.user._id, deviceId: req.params.deviceId, status: 'pending' });
    if (!device) return fail(res, 404, 'device_not_found', 'No pending device found. It may have expired.');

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
        $set: { status: 'active', rootSignature, approvedAt: new Date(), isPrimary: makePrimary },
        $unset: { expiresAt: '' }
      },
      { new: true }
    );
    if (!activated) return fail(res, 409, 'device_not_pending', 'Device is no longer pending');

    emitDevicesChanged(req.user, 'approved');
    res.json({ type: 'success', device: publicDevice(activated, req.deviceId) });
  } catch (error) {
    console.error('Error approving device:', error);
    fail(res, 500, 'error', 'Failed to approve device', error);
  }
};

// POST /devices/:deviceId/revoke   (active device required)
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

// POST /keys  { oneTimeKeys: [{ keyId, key }], fallbackKey?: { keyId, key } }   (active device)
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
        if (error.code !== 11000) throw error; // duplicate keyIds are ignored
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

// GET /keys/count   (active device) - lets the client top up when it runs low
const keyCount = async (req, res) => {
  try {
    const count = await OneTimeKey.countDocuments({ deviceId: req.device.deviceId });
    res.json({ type: 'success', oneTimeKeys: count, max: MAX_ONE_TIME_KEYS, hasFallbackKey: Boolean(req.device.fallbackKey) });
  } catch (error) {
    fail(res, 500, 'error', 'Failed to count keys', error);
  }
};

// GET /bundle/:eclipseId   (active device)
// Everything a client needs to start sessions with every active device of a
// user. Each call consumes one one-time key per device.
const getBundle = async (req, res) => {
  try {
    if (!allow(`bundle:${req.user.id}:${req.params.eclipseId}`, 20, 10 * 60 * 1000)) {
      return fail(res, 429, 'rate_limited', 'Too many key requests. Try again later.');
    }

    const found = await findUserByEclipseId(req.params.eclipseId);
    if (!found) return fail(res, 404, 'user_not_found', 'User not found');

    const target = await User.findById(found._id).select('rootKey eclipseId');
    const devices = target.rootKey
      ? await Device.find({ userId: target._id, status: 'active', rootSignature: { $exists: true } })
      : [];

    const bundle = await Promise.all(
      devices.map(async (d) => {
        const otk = await OneTimeKey.findOneAndDelete({ deviceId: d.deviceId });
        return {
          deviceId: d.deviceId,
          identityKey: d.identityKey,
          signingKey: d.signingKey,
          rootSignature: d.rootSignature,
          oneTimeKey: otk ? { keyId: otk.keyId, key: otk.key } : null,
          fallbackKey: d.fallbackKey ? { keyId: d.fallbackKey.keyId, key: d.fallbackKey.key } : null
        };
      })
    );

    res.json({
      type: 'success',
      eclipseId: target.eclipseId,
      userId: target._id,        // clients need this to rebuild the signed device payload
      rootKey: target.rootKey || null,
      devices: bundle
    });
  } catch (error) {
    console.error('Error fetching bundle:', error);
    fail(res, 500, 'error', 'Failed to fetch key bundle', error);
  }
};

// PUT /backup  { blob, version }   (active PRIMARY device)
// The blob is the root key encrypted client-side with the recovery code.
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

// GET /backup   (any authenticated session)
// A brand-new device has to fetch this to recover, before it is approved. The
// blob is useless without the high-entropy recovery code, but we still throttle.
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
  registerDevice,
  bindDevice,
  listDevices,
  approveDevice,
  revokeDevice,
  uploadKeys,
  keyCount,
  getBundle,
  putBackup,
  getBackup
};
