// Device and key logic. Runs inside the crypto worker, but has no dependency on
// the worker, the browser or vodozemac's loader, so it is also unit-tested in
// Node. `vz` is the vodozemac module ({ Account }) and `store` is the
// encrypted key-value store (see idbStore.js).
//
// Storage layout, all under `${userId}:`
//   device  { pickle, identityKey, signingKey, deviceId, name }   this device's Olm account
//   root    { pickle, publicKey }                                  account root key (primary / recovered only)

import { bindPayload, decryptBackup, encryptBackup, parseRecoveryCode } from './encoding.js';

export const createDeviceCore = ({ vz, store }) => {
  const { Account } = vz;
  const k = (userId, name) => `${userId}:${name}`;

  // Serialise work per user: every operation is read-modify-write on a pickle.
  const queues = new Map();
  const serial = (userId, fn) => {
    const run = (queues.get(userId) || Promise.resolve()).then(fn, fn);
    queues.set(userId, run.catch(() => {}));
    return run;
  };

  // Loads an account, runs fn, persists the pickle if asked, always frees WASM memory.
  const useAccount = async (userId, name, fn, { save = true } = {}) => {
    const rec = await store.get(k(userId, name));
    if (!rec) throw new Error(`${name}_missing`);
    const account = Account.fromPickle(rec.pickle);
    try {
      const result = await fn(account, rec);
      if (save) await store.put(k(userId, name), { ...rec, pickle: account.pickle() });
      return result;
    } finally {
      account.free();
    }
  };

  // New Olm account -> { ik: public identity keys, record: what we persist }
  const fresh = (extra) => {
    const account = new Account();
    try {
      const ik = JSON.parse(account.identityKeys());
      return { ik, record: { pickle: account.pickle(), ...extra(ik) } };
    } finally {
      account.free();
    }
  };

  return {
    // What this browser already has for this user.
    getLocal: (userId) =>
      serial(userId, async () => {
        const device = await store.get(k(userId, 'device'));
        const root = await store.get(k(userId, 'root'));
        return {
          hasDevice: Boolean(device),
          deviceId: device?.deviceId || null,
          identityKey: device?.identityKey || null,
          signingKey: device?.signingKey || null,
          name: device?.name || null,
          hasRoot: Boolean(root),
          rootKey: root?.publicKey || null
        };
      }),

    // Creates this device's Olm account. Reuses one that was created but never registered.
    createDevice: (userId, name) =>
      serial(userId, async () => {
        const existing = await store.get(k(userId, 'device'));
        if (existing) {
          if (existing.deviceId) throw new Error('device_exists');
          return { identityKey: existing.identityKey, signingKey: existing.signingKey };
        }
        const { record, ik } = fresh((keys) => ({
          identityKey: keys.curve25519,
          signingKey: keys.ed25519,
          deviceId: null,
          name
        }));
        await store.put(k(userId, 'device'), record);
        return { identityKey: ik.curve25519, signingKey: ik.ed25519 };
      }),

    setDeviceId: (userId, deviceId) =>
      serial(userId, async () => {
        const rec = await store.get(k(userId, 'device'));
        if (!rec) throw new Error('device_missing');
        await store.put(k(userId, 'device'), { ...rec, deviceId });
      }),

    // Proof that this browser owns the device, bound to one specific login token.
    signBind: (userId, token) =>
      serial(userId, () => useAccount(userId, 'device', (a) => a.sign(bindPayload(token)), { save: false })),

    createRoot: (userId) =>
      serial(userId, async () => {
        const { record, ik } = fresh((keys) => ({ publicKey: keys.ed25519 }));
        await store.put(k(userId, 'root'), record);
        return { rootKey: ik.ed25519 };
      }),

    signWithRoot: (userId, message) =>
      serial(userId, () => useAccount(userId, 'root', (a) => a.sign(message), { save: false })),

    dropRoot: (userId) => serial(userId, () => store.del(k(userId, 'root'))),

    // Encrypts the root key under the recovery code. Returns base64 for the server.
    makeBackup: (userId, recoveryCode) =>
      serial(userId, async () => {
        const codeBytes = parseRecoveryCode(recoveryCode);
        if (!codeBytes) throw new Error('bad_code_format');
        const root = await store.get(k(userId, 'root'));
        if (!root) throw new Error('root_missing');
        return encryptBackup(codeBytes, JSON.stringify({ v: 1, pickle: root.pickle, publicKey: root.publicKey }));
      }),

    // Decrypts a backup and installs the root key on this device.
    restoreRoot: (userId, recoveryCode, blob) =>
      serial(userId, async () => {
        const codeBytes = parseRecoveryCode(recoveryCode);
        if (!codeBytes) throw new Error('bad_code_format');
        const parsed = JSON.parse(await decryptBackup(codeBytes, blob));
        const account = Account.fromPickle(parsed.pickle);
        try {
          if (JSON.parse(account.identityKeys()).ed25519 !== parsed.publicKey) throw new Error('wrong_code');
        } finally {
          account.free();
        }
        await store.put(k(userId, 'root'), { pickle: parsed.pickle, publicKey: parsed.publicKey });
        return { rootKey: parsed.publicKey };
      }),

    // Generates one-time keys + a fallback key and returns everything that has
    // not been uploaded yet. Call markKeysPublished only after the server accepted them.
    prepareKeys: (userId, { target, serverCount }) =>
      serial(userId, () =>
        useAccount(userId, 'device', (a) => {
          const pending = Object.keys(JSON.parse(a.oneTimeKeys()).curve25519).length;
          const need = Math.max(0, Math.min(target, a.maxNumberOfOneTimeKeys()) - serverCount - pending);
          if (need > 0) a.generateOneTimeKeys(need);
          a.generateFallbackKey();

          const otks = JSON.parse(a.oneTimeKeys()).curve25519;
          const [fallbackId, fallbackKey] = Object.entries(JSON.parse(a.fallbackKey()).curve25519)[0] || [];
          return {
            oneTimeKeys: Object.entries(otks).map(([keyId, key]) => ({ keyId, key })),
            fallbackKey: fallbackId ? { keyId: fallbackId, key: fallbackKey } : null
          };
        })
      ),

    markKeysPublished: (userId) => serial(userId, () => useAccount(userId, 'device', (a) => a.markKeysAsPublished())),

    // Forget everything for this user on this browser (device, root, and later sessions).
    wipe: (userId) => serial(userId, () => store.delPrefix(`${userId}:`))
  };
};
