import { bindPayload, decryptBackup, devicePayload, encryptBackup, parseRecoveryCode, verifyEd25519 } from './encoding.js';

const MAX_SESSIONS = 5;

export const createDeviceCore = ({ vz, store, locks = null }) => {
  const { Account, Session } = vz;
  const k = (userId, name) => `${userId}:${name}`;

  const queues = new Map();
  const serial = (userId, fn) => {
    const guarded = () => (locks ? locks.request(`eclipse-crypto:${userId}`, fn) : fn());
    const run = (queues.get(userId) || Promise.resolve()).then(guarded, guarded);
    queues.set(userId, run.catch(() => {}));
    return run;
  };

  const withAccount = async (userId, name, fn, { save = true } = {}) => {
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

  const fresh = (extra) => {
    const account = new Account();
    try {
      const ik = JSON.parse(account.identityKeys());
      return { ik, record: { pickle: account.pickle(), ...extra(ik) } };
    } finally {
      account.free();
    }
  };

  const sessionKey = (userId, deviceId) => k(userId, `sess:${deviceId}`);

  const attempt = (session, kind, body) => {
    try {
      return session.decrypt(kind, body);
    } catch {
      return null;
    }
  };

  const encryptWithSession = async (userId, target, plaintext) => {
    const key = sessionKey(userId, target.deviceId);
    const record = await store.get(key);
    if (record && record.identityKey !== target.identityKey) throw new Error('identity_changed');

    if (record && record.sessions.length) {
      if (target.owner) record.owner = target.owner;
      const session = Session.fromPickle(record.sessions[0]);
      try {
        const out = JSON.parse(session.encrypt(plaintext));
        record.sessions[0] = session.pickle();
        await store.put(key, record);
        return { deviceId: target.deviceId, kind: out.type, body: out.body };
      } finally {
        session.free();
      }
    }

    if (!target.key) throw new Error(`no_prekey:${target.deviceId}`);

    return withAccount(
      userId,
      'device',
      async (account) => {
        const session = account.createOutboundSession(target.identityKey, target.key);
        try {
          const out = JSON.parse(session.encrypt(plaintext));
          await store.put(key, { identityKey: target.identityKey, owner: target.owner, sessions: [session.pickle()] });
          return { deviceId: target.deviceId, kind: out.type, body: out.body };
        } finally {
          session.free();
        }
      },
      { save: false }
    );
  };

  const decryptEnvelope = async (userId, { senderDeviceId, senderEclipseId, kind, body, expectedIdentityKey }) => {
    const key = sessionKey(userId, senderDeviceId);
    const record = (await store.get(key)) || { identityKey: null, sessions: [] };
    if (senderEclipseId) record.owner = senderEclipseId;

    for (let i = 0; i < record.sessions.length; i += 1) {
      const session = Session.fromPickle(record.sessions[i]);
      try {
        const plaintext = attempt(session, kind, body);
        if (plaintext !== null) {
          const pickle = session.pickle();
          record.sessions.splice(i, 1);
          record.sessions.unshift(pickle);
          await store.put(key, record);
          return { plaintext, consumed: false };
        }
      } finally {
        session.free();
      }
    }

    if (kind !== 0) throw new Error('no_session');

    return withAccount(userId, 'device', async (account) => {
      const inbound = account.createInboundSession(body);
      try {
        if (expectedIdentityKey && inbound.senderIdentityKey !== expectedIdentityKey) throw new Error('identity_mismatch');
        if (record.identityKey && record.identityKey !== inbound.senderIdentityKey) throw new Error('identity_changed');
        const session = inbound.takeSession();
        try {
          record.identityKey = inbound.senderIdentityKey;
          record.sessions.unshift(session.pickle());
          record.sessions = record.sessions.slice(0, MAX_SESSIONS);
          await store.put(key, record);
        } finally {
          session.free();
        }
        return { plaintext: inbound.plaintext, consumed: true };
      } finally {
        inbound.free();
      }
    });
  };

  const trustKey = (userId, eclipseId) => k(userId, `trust:${eclipseId}`);
  const nowIso = () => new Date().toISOString();

  const observe = async (userId, eclipseId, { rootKey, rootKeyVersion = 0, peerUserId }, { self = false } = {}) => {
    const key = trustKey(userId, eclipseId);
    let trust = await store.get(key);
    if (!rootKey) return { status: 'no_keys', trust };

    if (self) {
      const root = await store.get(k(userId, 'root'));
      if (root && root.publicKey !== rootKey) return { status: 'changed', trust };
    }

    const peer = String(peerUserId);
    if (!trust) {
      trust = {
        rootKey,
        rootKeyVersion,
        peerUserId: peer,
        verified: false,
        verifiedAt: null,
        firstSeenAt: nowIso(),
        changedAt: null,
        pending: null
      };
      await store.put(key, trust);
      return { status: 'new', trust };
    }

    if (trust.rootKey === rootKey && trust.peerUserId === peer) {
      if (trust.pending || rootKeyVersion > trust.rootKeyVersion) {
        trust = { ...trust, pending: null, rootKeyVersion: Math.max(rootKeyVersion, trust.rootKeyVersion) };
        await store.put(key, trust);
      }
      return { status: 'trusted', trust };
    }

    trust = { ...trust, pending: { rootKey, rootKeyVersion, peerUserId: peer, seenAt: nowIso() } };
    await store.put(key, trust);
    return { status: 'changed', trust };
  };

  const checkDevices = async (peerUserId, rootKey, devices) => {
    const accepted = [];
    const rejected = [];
    for (const device of devices) {
      const payload = devicePayload(peerUserId, device.deviceId, device.identityKey, device.signingKey);
      const valid = Boolean(device.rootSignature) && (await verifyEd25519(rootKey, payload, device.rootSignature));
      if (valid) accepted.push(device);
      else rejected.push(device.deviceId);
    }
    return { accepted, rejected };
  };

  const messageKey = (userId, record) => k(userId, `msg:${record.peerEclipseId}:${record.timestamp}:${record.id}`);
  const indexKey = (userId, id) => k(userId, `mid:${id}`);

  const putMessage = async (userId, record) => {
    const key = messageKey(userId, record);
    await store.put(key, record);
    await store.put(indexKey(userId, record.id), { key });
  };

  const readMessage = async (userId, id) => {
    const index = await store.get(indexKey(userId, id));
    if (!index) return null;
    const record = await store.get(index.key);
    return record ? { key: index.key, record } : null;
  };

  const removeMessage = async (userId, id) => {
    const found = await readMessage(userId, id);
    if (found) await store.del(found.key);
    await store.del(indexKey(userId, id));
    await store.delPrefix(k(userId, `react:${id}:`));
  };

  const newMessage = (item, content) => ({
    id: item.id,
    peerEclipseId: item.peerEclipseId,
    senderEclipseId: item.senderEclipseId,
    receiverEclipseId: item.receiverEclipseId,
    timestamp: item.timestamp,
    messageType: content.messageType,
    text: content.text,
    undecryptable: content.undecryptable,
    reason: content.reason || null,
    ...(content.replyTo ? { replyTo: content.replyTo } : {}),
    isSeen: false,
    seenAt: null,
    expiresAt: null,
    isSavedBySender: false,
    isSavedByReceiver: false,
    onServer: false
  });

  const reactionKey = (userId, messageId, from) => k(userId, `react:${messageId}:${from}`);

  return {
    saveReaction: (userId, { messageId, from, rev, emoji }) =>
      serial(userId, () => store.put(reactionKey(userId, messageId, from), { rev, emoji })),

    openReaction: (userId, item) =>
      serial(userId, async () => {
        const key = reactionKey(userId, item.messageId, item.from);
        const cached = await store.get(key);
        if (cached?.rev === item.rev) return { hit: true, emoji: cached.emoji, consumed: false };
        if (!item.body || item.untrusted) return { hit: false, emoji: null, consumed: false };

        let emoji = null;
        let consumed = false;
        try {
          const result = await decryptEnvelope(userId, item);
          consumed = result.consumed;
          const payload = JSON.parse(result.plaintext);
          if (payload.type === 'reaction' && payload.targetId === item.messageId) {
            emoji = String(payload.emoji ?? '').slice(0, 16) || null;
          }
        } catch {
          emoji = null;
        }
        await store.put(key, { rev: item.rev, emoji });
        return { hit: true, emoji, consumed };
      }),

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

    signBind: (userId, token) =>
      serial(userId, () => withAccount(userId, 'device', (a) => a.sign(bindPayload(token)), { save: false })),

    adoptRoot: (userId, rootKey) =>
      serial(userId, async () => {
        const next = await store.get(k(userId, 'nextroot'));
        if (!next || next.publicKey !== rootKey) return false;
        await store.put(k(userId, 'root'), next);
        await store.del(k(userId, 'nextroot'));
        return true;
      }),

    setAwaiting: (userId, rootKey) => serial(userId, () => store.put(k(userId, 'awaiting'), { rootKey })),

    takeAwaiting: (userId, rootKey) =>
      serial(userId, async () => {
        const saved = await store.get(k(userId, 'awaiting'));
        if (!saved || saved.rootKey !== rootKey) return false;
        await store.del(k(userId, 'awaiting'));
        return true;
      }),

    createRoot: (userId, name = 'root') =>
      serial(userId, async () => {
        const { record, ik } = fresh((keys) => ({ publicKey: keys.ed25519 }));
        await store.put(k(userId, name), record);
        return { rootKey: ik.ed25519 };
      }),

    signWithRoot: (userId, message, name = 'root') =>
      serial(userId, () => withAccount(userId, name, (a) => a.sign(message), { save: false })),

    sealRoot: (userId, target) =>
      serial(userId, async () => {
        const root = await store.get(k(userId, 'root'));
        if (!root) throw new Error('root_missing');
        const { accepted } = await checkDevices(userId, root.publicKey, [target]);
        if (!accepted.length) throw new Error('unverified_device');
        return encryptWithSession(
          userId,
          target,
          JSON.stringify({ type: 'root_handover', pickle: root.pickle, publicKey: root.publicKey })
        );
      }),

    acceptRoot: (userId, envelope, rootKey) =>
      serial(userId, async () => {
        const { plaintext } = await decryptEnvelope(userId, envelope);
        const parsed = JSON.parse(plaintext);
        if (parsed.type !== 'root_handover' || parsed.publicKey !== rootKey) throw new Error('root_mismatch');
        const account = Account.fromPickle(parsed.pickle);
        try {
          if (JSON.parse(account.identityKeys()).ed25519 !== rootKey) throw new Error('root_mismatch');
        } finally {
          account.free();
        }
        await store.put(k(userId, 'root'), { pickle: parsed.pickle, publicKey: rootKey });
      }),

    dropRoot: (userId) => serial(userId, () => store.del(k(userId, 'root'))),

    makeBackup: (userId, recoveryCode, name = 'root') =>
      serial(userId, async () => {
        const codeBytes = parseRecoveryCode(recoveryCode);
        if (!codeBytes) throw new Error('bad_code_format');
        const root = await store.get(k(userId, name));
        if (!root) throw new Error('root_missing');
        return encryptBackup(codeBytes, JSON.stringify({ v: 1, pickle: root.pickle, publicKey: root.publicKey }));
      }),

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

    prepareKeys: (userId, { target, serverCount }) =>
      serial(userId, () =>
        withAccount(userId, 'device', (a) => {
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

    markKeysPublished: (userId) => serial(userId, () => withAccount(userId, 'device', (a) => a.markKeysAsPublished())),

    wipe: (userId) => serial(userId, () => store.delPrefix(`${userId}:`)),

    pruneSessions: (userId, owner, keepIds) =>
      serial(userId, async () => {
        const prefix = k(userId, 'sess:');
        const keep = new Set(keepIds);
        const dropped = [];
        for (const { name, value } of await store.list(prefix)) {
          const deviceId = name.slice(prefix.length);
          if (value.owner !== owner || keep.has(deviceId)) continue;
          await store.del(name);
          dropped.push(deviceId);
        }
        return dropped;
      }),

    sessionsFor: (userId, deviceIds) =>
      serial(userId, async () => {
        const have = [];
        for (const deviceId of deviceIds) {
          const record = await store.get(sessionKey(userId, deviceId));
          if (record && record.sessions.length) have.push(deviceId);
        }
        return have;
      }),

    encryptFor: (userId, targets, plaintext) =>
      serial(userId, async () => {
        const envelopes = [];
        for (const target of targets) {
          envelopes.push(await encryptWithSession(userId, target, plaintext));
        }
        return envelopes;
      }),

    receive: (userId, item) =>
      serial(userId, async () => {
        if (await store.get(indexKey(userId, item.id))) return { status: 'duplicate', consumed: false };

        let record;
        let consumed = false;
        if (item.untrusted) {
          record = newMessage(item, { text: '', messageType: 'text', undecryptable: true, reason: item.untrusted });
        } else {
          try {
            const result = await decryptEnvelope(userId, item);
            consumed = result.consumed;
            const payload = JSON.parse(result.plaintext);
            record = newMessage(item, {
              text: String(payload.text ?? ''),
              messageType: payload.type || 'text',
              replyTo: typeof payload.replyTo === 'string' ? payload.replyTo.slice(0, 64) : null,
              undecryptable: false
            });
          } catch (error) {
            record = newMessage(item, {
              text: '',
              messageType: 'text',
              undecryptable: true,
              reason: error.message === 'identity_mismatch' ? 'unverified_device' : 'undecryptable'
            });
          }
        }
        await putMessage(userId, record);
        return { status: record.undecryptable ? 'undecryptable' : 'ok', consumed, message: record };
      }),

    getTrust: (userId, eclipseId) => serial(userId, () => store.get(trustKey(userId, eclipseId))),

    observeRoot: (userId, eclipseId, root, options) => serial(userId, () => observe(userId, eclipseId, root, options)),

    evaluateBundle: (userId, eclipseId, bundle, options) =>
      serial(userId, async () => {
        const seen = await observe(
          userId,
          eclipseId,
          { rootKey: bundle.rootKey, rootKeyVersion: bundle.rootKeyVersion, peerUserId: bundle.userId },
          options
        );
        if (seen.status === 'no_keys' || seen.status === 'changed') {
          return { status: seen.status, devices: [], rejected: [], verified: Boolean(seen.trust?.verified) };
        }
        const { accepted, rejected } = await checkDevices(seen.trust.peerUserId, seen.trust.rootKey, bundle.devices || []);
        return { status: seen.status, devices: accepted, rejected, verified: seen.trust.verified };
      }),

    pinTrust: (userId, eclipseId, { rootKey, rootKeyVersion = 0, peerUserId, verified = false }) =>
      serial(userId, async () => {
        const trust = {
          rootKey,
          rootKeyVersion,
          peerUserId: String(peerUserId),
          verified,
          verifiedAt: verified ? nowIso() : null,
          firstSeenAt: nowIso(),
          changedAt: null,
          pending: null
        };
        await store.put(trustKey(userId, eclipseId), trust);
        return trust;
      }),

    acceptKeyChange: (userId, eclipseId) =>
      serial(userId, async () => {
        const trust = await store.get(trustKey(userId, eclipseId));
        if (!trust || !trust.pending) return trust;
        const next = {
          ...trust,
          rootKey: trust.pending.rootKey,
          rootKeyVersion: trust.pending.rootKeyVersion,
          peerUserId: trust.pending.peerUserId,
          previousRootKey: trust.rootKey,
          verified: false,
          verifiedAt: null,
          changedAt: nowIso(),
          pending: null
        };
        await store.put(trustKey(userId, eclipseId), next);
        return next;
      }),

    setVerified: (userId, eclipseId, value) =>
      serial(userId, async () => {
        const trust = await store.get(trustKey(userId, eclipseId));
        if (!trust || trust.pending) throw new Error('trust_unavailable');
        const next = { ...trust, verified: Boolean(value), verifiedAt: value ? nowIso() : null };
        await store.put(trustKey(userId, eclipseId), next);
        return next;
      }),

    putMessage: (userId, record) => serial(userId, () => putMessage(userId, record)),

    listMessages: (userId, peerEclipseId) =>
      serial(userId, async () => (await store.list(k(userId, `msg:${peerEclipseId}:`))).map((entry) => entry.value)),

    getMessages: (userId, ids) =>
      serial(userId, async () => {
        const out = {};
        for (const id of ids) {
          const found = await readMessage(userId, id);
          if (found) out[id] = found.record;
        }
        return out;
      }),

    patchMessages: (userId, patches) =>
      serial(userId, async () => {
        for (const { id, patch } of patches) {
          const found = await readMessage(userId, id);
          if (found) await store.put(found.key, { ...found.record, ...patch });
        }
      }),

    deleteMessages: (userId, ids) =>
      serial(userId, async () => {
        for (const id of ids) await removeMessage(userId, id);
      }),

    purgeExpired: (userId, nowIso) =>
      serial(userId, async () => {
        const all = await store.list(k(userId, 'msg:'));
        const expired = all.filter(({ value }) => value.expiresAt && value.expiresAt <= nowIso);
        for (const { value } of expired) await removeMessage(userId, value.id);
        return expired.map(({ value }) => value.id);
      })
  };
};