// Device lifecycle on the main thread: registers or re-binds this browser's
// device, runs first-device setup, linking, recovery and prekey top-ups.
// Talks to the crypto worker (private keys) and the e2ee REST API.
//
// Built as a factory so the whole flow can be tested in Node against a fake
// server; the app uses the default instance exported from ./index.js.

import { ApiError } from './api.js';
import { devicePayload, generateRecoveryCode, safetyCode } from './encoding.js';

const ONE_TIME_KEY_TARGET = 50;
const ONE_TIME_KEY_LOW_WATER = 25;

export class DeviceError extends Error {
  constructor(type, message) {
    super(message || type);
    this.name = 'DeviceError';
    this.type = type;
  }
}

const parseToken = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!payload.id) throw new Error('no id');
    return { userId: String(payload.id) };
  } catch {
    throw new DeviceError('bad_token', 'Your session token is not valid. Please sign in again.');
  }
};

const describeBrowser = (nav) => {
  const ua = nav?.userAgent || '';
  const browser =
    (/Edg\//.test(ua) && 'Edge') ||
    (/OPR\//.test(ua) && 'Opera') ||
    (/Firefox\//.test(ua) && 'Firefox') ||
    (/Chrome\//.test(ua) && 'Chrome') ||
    (/Safari\//.test(ua) && 'Safari') ||
    'Browser';
  const os =
    (/Windows/.test(ua) && 'Windows') ||
    (/Android/.test(ua) && 'Android') ||
    (/iPhone|iPad|iPod/.test(ua) && 'iOS') ||
    (/Mac OS X|Macintosh/.test(ua) && 'macOS') ||
    (/Linux/.test(ua) && 'Linux') ||
    'unknown OS';
  return `${browser} on ${os}`;
};

export const createDeviceManager = ({
  crypto,
  apiFor,
  locks = globalThis.navigator?.locks,
  deviceName = () => describeBrowser(globalThis.navigator)
}) => {
  const inflight = new Map();

  // Two tabs opening at once must not both register a device.
  const exclusive = (fn) => (locks ? locks.request('eclipse-device-setup', fn) : fn());

  /* ---------------------------- prekeys ---------------------------- */

  const refillKeys = async (api, userId, { force = false } = {}) => {
    const { oneTimeKeys: count, hasFallbackKey } = await api.keyCount();
    if (!force && count >= ONE_TIME_KEY_LOW_WATER && hasFallbackKey) return;
    const { oneTimeKeys, fallbackKey } = await crypto.prepareKeys(userId, {
      target: ONE_TIME_KEY_TARGET,
      serverCount: count
    });
    await api.uploadKeys({ oneTimeKeys, ...(fallbackKey ? { fallbackKey } : {}) });
    await crypto.markKeysPublished(userId);
  };

  /* ------------------------ state resolution ----------------------- */

  const readyContext = (userId, device, hasRoot) => ({
    phase: 'ready',
    userId,
    deviceId: device.deviceId,
    isPrimary: Boolean(device.isPrimary),
    hasRoot
  });

  const resolve = async (api, userId, list, current) => {
    const local = await crypto.getLocal(userId);
    if (local.deviceId !== current.deviceId) {
      throw new DeviceError(
        'session_mismatch',
        'This login belongs to a device whose keys are no longer on this browser. Sign out and sign in again.'
      );
    }

    if (current.status === 'active') {
      await refillKeys(api, userId);
      return readyContext(userId, current, local.hasRoot && local.rootKey === list.rootKey);
    }

    // Pending. No root key on the account yet means this is the very first device.
    if (!list.rootKey) {
      await crypto.createRoot(userId);
      return { phase: 'first_device', userId, deviceId: current.deviceId, recoveryCode: generateRecoveryCode() };
    }

    return {
      phase: 'awaiting_approval',
      userId,
      deviceId: current.deviceId,
      safety: await safetyCode(userId, current.deviceId, local.identityKey, local.signingKey)
    };
  };

  const doEnsure = async (token, userId) => {
    const api = apiFor(token);
    let list = await api.list();
    let current = list.devices.find((d) => d.isCurrent);

    if (!current) {
      let local = await crypto.getLocal(userId);

      // Known device, new login: prove we own it.
      if (local.deviceId) {
        try {
          await api.bind({ deviceId: local.deviceId, proof: await crypto.signBind(userId, token) });
        } catch (error) {
          if (!(error instanceof ApiError) || ![404, 410].includes(error.status)) throw error;
          await crypto.wipe(userId); // removed or expired on the server: its keys are dead
          local = await crypto.getLocal(userId);
        }
      }

      // Brand-new device.
      if (!local.deviceId) {
        const keys = await crypto.createDevice(userId, deviceName());
        const registered = await api.register({ name: deviceName(), ...keys });
        await crypto.setDeviceId(userId, registered.deviceId);
      }

      list = await api.list();
      current = list.devices.find((d) => d.isCurrent);
      if (!current) throw new DeviceError('device_missing', 'Could not attach a device to this session.');
    }

    return resolve(api, userId, list, current);
  };

  /* ---------------------------- public API ---------------------------- */

  // Entry point used by the gate. Safe to call repeatedly (StrictMode, tabs).
  const ensureDevice = (token) => {
    if (inflight.has(token)) return inflight.get(token);
    const { userId } = parseToken(token);
    const run = exclusive(() => doEnsure(token, userId)).finally(() => inflight.delete(token));
    inflight.set(token, run);
    return run;
  };

  // First device: the user has confirmed they saved the recovery code.
  // Idempotent, so a failed attempt can simply be retried with the same code.
  const completeFirstDevice = async (token, { userId, deviceId, recoveryCode }) => {
    const api = apiFor(token);
    const local = await crypto.getLocal(userId);
    if (!local.hasRoot) throw new DeviceError('root_missing', 'Setup was interrupted. Reload and try again.');

    const list = await api.list();
    const current = list.devices.find((d) => d.isCurrent);
    if (current?.status !== 'active') {
      const rootSignature = await crypto.signWithRoot(
        userId,
        devicePayload(userId, deviceId, local.identityKey, local.signingKey)
      );
      await api.approve(deviceId, { rootKey: local.rootKey, rootSignature });
    }
    await refillKeys(api, userId);
    await api.putBackup({ blob: await crypto.makeBackup(userId, recoveryCode), version: 1 });
    return readyContext(userId, { deviceId, isPrimary: true }, true);
  };

  // New device: one poll. Returns a ready context once approved, otherwise null.
  const checkApproval = async (token, { userId, deviceId }) => {
    const api = apiFor(token);
    const list = await api.list();
    const current = list.devices.find((d) => d.deviceId === deviceId);
    if (!current) throw new DeviceError('device_removed', 'This device was removed before it was approved.');
    if (current.status !== 'active') return null;
    await refillKeys(api, userId);
    return readyContext(userId, current, false);
  };

  // New device with no other device to hand: restore the root key and approve ourselves.
  const recoverWithCode = async (token, { userId, deviceId }, recoveryCode) => {
    const api = apiFor(token);
    let backup;
    try {
      backup = await api.getBackup();
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        throw new DeviceError('no_backup', 'This account has no recovery backup.');
      }
      throw error;
    }

    let restored;
    try {
      restored = await crypto.restoreRoot(userId, recoveryCode, backup.blob);
    } catch (error) {
      if (['wrong_code', 'bad_code_format'].includes(error.message)) {
        throw new DeviceError('wrong_code', 'That recovery code does not match.');
      }
      throw error;
    }

    const list = await api.list();
    if (list.rootKey !== restored.rootKey) {
      await crypto.dropRoot(userId);
      throw new DeviceError('backup_mismatch', 'That backup belongs to an older set of keys.');
    }

    const local = await crypto.getLocal(userId);
    const rootSignature = await crypto.signWithRoot(
      userId,
      devicePayload(userId, deviceId, local.identityKey, local.signingKey)
    );
    await api.approve(deviceId, { rootSignature });
    await refillKeys(api, userId);
    return readyContext(userId, { deviceId, isPrimary: false }, true);
  };

  /* ----------------------- settings (device list) ---------------------- */

  const listDevices = async (token) => {
    const { userId } = parseToken(token);
    const api = apiFor(token);
    const [list, local] = await Promise.all([api.list(), crypto.getLocal(userId)]);
    const devices = await Promise.all(
      list.devices.map(async (d) => ({
        ...d,
        safety:
          d.status === 'pending' ? await safetyCode(userId, d.deviceId, d.identityKey, d.signingKey) : null
      }))
    );
    return { userId, rootKey: list.rootKey, devices, canApprove: local.hasRoot && local.rootKey === list.rootKey };
  };

  // Approve with the root key. The caller must have shown the safety code first.
  const approveDevice = async (token, device) => {
    const { userId } = parseToken(token);
    const rootSignature = await crypto.signWithRoot(
      userId,
      devicePayload(userId, device.deviceId, device.identityKey, device.signingKey)
    );
    await apiFor(token).approve(device.deviceId, { rootSignature });
  };

  const removeDevice = (token, deviceId) => apiFor(token).revoke(deviceId);

  // Replaces the recovery backup. Call newRecoveryCode first, show it, then save.
  const newRecoveryCode = () => generateRecoveryCode();
  const saveRecoveryCode = async (token, recoveryCode) => {
    const { userId } = parseToken(token);
    await apiFor(token).putBackup({ blob: await crypto.makeBackup(userId, recoveryCode), version: 1 });
  };

  const topUpKeys = async (token) => {
    const { userId } = parseToken(token);
    await refillKeys(apiFor(token), userId);
  };

  return {
    ensureDevice,
    completeFirstDevice,
    checkApproval,
    recoverWithCode,
    listDevices,
    approveDevice,
    removeDevice,
    newRecoveryCode,
    saveRecoveryCode,
    topUpKeys
  };
};
