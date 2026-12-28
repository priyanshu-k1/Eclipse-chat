import { ApiError } from './api.js';
import { devicePayload, generateRecoveryCode, promotePayload, safetyCode } from './encoding.js';

const ONE_TIME_KEY_TARGET = 50;
const ONE_TIME_KEY_LOW_WATER = 25;

export class DeviceError extends Error {
  constructor(type, message) {
    super(message || type);
    this.name = 'DeviceError';
    this.type = type;
  }
}

export const parseToken = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!payload.id) throw new Error('no id');
    return { userId: String(payload.id), eclipseId: payload.eclipseId || null };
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

  const exclusive = (fn) => (locks ? locks.request('eclipse-device-setup', fn) : fn());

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

  const readyContext = (userId, device, hasRoot) => ({
    phase: 'ready',
    userId,
    deviceId: device.deviceId,
    isPrimary: Boolean(device.isPrimary),
    hasRoot
  });

  const releaseRoot = async (api, userId, current) => {
    if (!current?.dropRoot || current.isPrimary) return;
    await crypto.dropRoot(userId);
    await api.rootDropped();
  };

  const resolve = async (api, userId, eclipseId, list, current) => {
    if (current.status === 'active') {
      await releaseRoot(api, userId, current);
      const adopted = list.rootKey && (await crypto.adoptRoot(userId, list.rootKey));
      const approved = list.rootKey && (await crypto.takeAwaiting(userId, list.rootKey));
      if (eclipseId && (adopted || approved)) {
        await crypto.pinTrust(userId, eclipseId, {
          rootKey: list.rootKey,
          rootKeyVersion: list.rootKeyVersion || 0,
          peerUserId: userId,
          verified: true
        });
      }
    }
    const local = await crypto.getLocal(userId);
    if (local.deviceId !== current.deviceId) {
      throw new DeviceError(
        'session_mismatch',
        'This login belongs to a device whose keys are no longer on this browser. Sign out and sign in again.'
      );
    }

    if (current.status === 'active') {
      if (eclipseId && list.rootKey) {
        const seen = await crypto.observeRoot(
          userId,
          eclipseId,
          { rootKey: list.rootKey, rootKeyVersion: list.rootKeyVersion, peerUserId: userId },
          { self: true }
        );
        if (seen.status === 'changed') {
          throw new DeviceError(
            'root_key_changed',
            'The security keys on your account changed unexpectedly. Sign out and contact support if this was not you.'
          );
        }
      }
      await refillKeys(api, userId);
      return readyContext(userId, current, local.hasRoot && local.rootKey === list.rootKey);
    }

    if (!list.rootKey) {
      await crypto.createRoot(userId);
      return { phase: 'first_device', userId, deviceId: current.deviceId, recoveryCode: generateRecoveryCode() };
    }

    if (local.hasRoot && local.rootKey !== list.rootKey) await crypto.dropRoot(userId);
    await crypto.setAwaiting(userId, list.rootKey);
    await api.rerequest();

    return {
      phase: 'awaiting_approval',
      userId,
      deviceId: current.deviceId,
      safety: await safetyCode(userId, current.deviceId, local.identityKey, local.signingKey, list.rootKey)
    };
  };

  const doEnsure = async (token, userId, eclipseId) => {
    const api = apiFor(token);
    let list = await api.list();
    let current = list.devices.find((d) => d.isCurrent);

    if (!current) {
      let local = await crypto.getLocal(userId);

      if (local.deviceId) {
        try {
          await api.bind({ deviceId: local.deviceId, proof: await crypto.signBind(userId, token) });
        } catch (error) {
          if (!(error instanceof ApiError) || ![404, 410].includes(error.status)) throw error;
          if (error.status === 404 && eclipseId && (await crypto.getTrust(userId, eclipseId))) {
            throw new DeviceError(
              'device_unknown',
              "The server doesn't recognise this device. Your keys and messages are still on this browser."
            );
          }
          await crypto.wipe(userId);
          local = await crypto.getLocal(userId);
        }
      }

      if (!local.deviceId) {
        const keys = await crypto.createDevice(userId, deviceName());
        const registered = await api.register({ name: deviceName(), ...keys });
        await crypto.setDeviceId(userId, registered.deviceId);
      }

      list = await api.list();
      current = list.devices.find((d) => d.isCurrent);
      if (!current) throw new DeviceError('device_missing', 'Could not attach a device to this session.');
    }

    return resolve(api, userId, eclipseId, list, current);
  };

  const ensureDevice = (token) => {
    if (inflight.has(token)) return inflight.get(token);
    const { userId, eclipseId } = parseToken(token);
    const run = exclusive(() => doEnsure(token, userId, eclipseId)).finally(() => inflight.delete(token));
    inflight.set(token, run);
    return run;
  };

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
    const { eclipseId } = parseToken(token);
    if (eclipseId) {
      await crypto.pinTrust(userId, eclipseId, { rootKey: local.rootKey, rootKeyVersion: 1, peerUserId: userId, verified: true });
    }
    return readyContext(userId, { deviceId, isPrimary: true }, true);
  };

  const checkApproval = async (token, { userId, deviceId }) => {
    const api = apiFor(token);
    const list = await api.list();
    const current = list.devices.find((d) => d.deviceId === deviceId);
    if (!current) throw new DeviceError('device_removed', 'This device was removed before it was approved.');
    if (current.status !== 'active') return null;
    const { eclipseId } = parseToken(token);
    if (eclipseId && list.rootKey) {
      await crypto.pinTrust(userId, eclipseId, {
        rootKey: list.rootKey,
        rootKeyVersion: list.rootKeyVersion || 0,
        peerUserId: userId,
        verified: true
      });
    }
    await refillKeys(api, userId);
    return readyContext(userId, current, false);
  };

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
    const { eclipseId } = parseToken(token);
    if (eclipseId) {
      await crypto.pinTrust(userId, eclipseId, {
        rootKey: restored.rootKey,
        rootKeyVersion: list.rootKeyVersion || 0,
        peerUserId: userId,
        verified: true
      });
    }
    await refillKeys(api, userId);
    return readyContext(userId, { deviceId, isPrimary: false }, true);
  };

  const listDevices = async (token) => {
    const { userId } = parseToken(token);
    const api = apiFor(token);
    const list = await api.list();
    await releaseRoot(api, userId, list.devices.find((d) => d.isCurrent));
    const local = await crypto.getLocal(userId);
    const canApprove = local.hasRoot && local.rootKey === list.rootKey;
    const root = local.hasRoot ? local.rootKey : list.rootKey;
    const devices = await Promise.all(
      list.devices.map(async (d) => ({
        ...d,
        safety:
          d.status === 'pending' ? await safetyCode(userId, d.deviceId, d.identityKey, d.signingKey, root) : null
      }))
    );
    return { userId, rootKey: list.rootKey, devices, canApprove };
  };

  const approveDevice = async (token, device) => {
    const { userId } = parseToken(token);
    const rootSignature = await crypto.signWithRoot(
      userId,
      devicePayload(userId, device.deviceId, device.identityKey, device.signingKey)
    );
    await apiFor(token).approve(device.deviceId, { rootSignature });
  };

  const promoteDevice = async (token, deviceId) => {
    const { userId } = parseToken(token);
    const rootSignature = await crypto.signWithRoot(userId, promotePayload(userId, deviceId, token));
    await apiFor(token).promote(deviceId, { rootSignature });
  };

  const handoverPrimary = async (token, device, password) => {
    const { userId, eclipseId } = parseToken(token);
    const api = apiFor(token);
    const have = await crypto.sessionsFor(userId, [device.deviceId]);
    let key = null;
    if (!have.length) {
      const bundle = await api.bundle(eclipseId, [device.deviceId]);
      const claimed = bundle.devices.find((d) => d.deviceId === device.deviceId);
      key = claimed?.oneTimeKey?.key || claimed?.fallbackKey?.key || null;
    }
    const { kind, body } = await crypto.sealRoot(userId, {
      deviceId: device.deviceId,
      identityKey: device.identityKey,
      signingKey: device.signingKey,
      rootSignature: device.rootSignature,
      owner: eclipseId,
      key
    });
    await api.handover(device.deviceId, { password, kind, body });
  };

  const acceptHandover = async (token) => {
    const { userId, eclipseId } = parseToken(token);
    const api = apiFor(token);
    const list = await api.list();
    const current = list.devices.find((d) => d.isCurrent);
    const sender = list.devices.find((d) => d.deviceId === current?.handover?.fromDeviceId);
    if (!sender) throw new DeviceError('handover_expired', 'That request has expired. Start it again on your primary device.');
    const trust = await crypto.getTrust(userId, eclipseId);
    if (trust && trust.rootKey !== list.rootKey) {
      throw new DeviceError('root_key_changed', 'The security keys on your account changed unexpectedly.');
    }
    await crypto.acceptRoot(
      userId,
      {
        senderDeviceId: sender.deviceId,
        senderEclipseId: eclipseId,
        expectedIdentityKey: sender.identityKey,
        kind: current.handover.kind,
        body: current.handover.body
      },
      list.rootKey
    );
    await promoteDevice(token, current.deviceId);
    await refillKeys(api, userId);
  };

  const replaceKeys = async (token, { mode, password, recoveryCode, removeDeviceIds = [] }) => {
    const { userId, eclipseId } = parseToken(token);
    const api = apiFor(token);
    const local = await crypto.getLocal(userId);
    const { rootKey } = await crypto.createRoot(userId, 'nextroot');
    const rootSignature = await crypto.signWithRoot(
      userId,
      devicePayload(userId, local.deviceId, local.identityKey, local.signingKey),
      'nextroot'
    );
    const backup = await crypto.makeBackup(userId, recoveryCode, 'nextroot');
    const { rootKeyVersion } = await api.replaceKeys({ mode, password, rootKey, rootSignature, backup, removeDeviceIds });
    await crypto.adoptRoot(userId, rootKey);
    if (eclipseId) {
      await crypto.pinTrust(userId, eclipseId, { rootKey, rootKeyVersion, peerUserId: userId, verified: true });
    }
    await refillKeys(api, userId);
  };

  const needsApproval = async (token) => {
    const list = await apiFor(token).list();
    return list.devices.some((d) => d.isCurrent && d.status === 'pending');
  };

  const removeDevice = (token, deviceId) => apiFor(token).revoke(deviceId);

  const handleRemoved = async (token, deviceId) => {
    const { userId } = parseToken(token);
    const local = await crypto.getLocal(userId);
    if (deviceId && local.deviceId && local.deviceId !== deviceId) return false;
    await crypto.wipe(userId);
    return true;
  };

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
    promoteDevice,
    removeDevice,
    replaceKeys,
    needsApproval,
    handoverPrimary,
    acceptHandover,
    handleRemoved,
    newRecoveryCode,
    saveRecoveryCode,
    topUpKeys
  };
};