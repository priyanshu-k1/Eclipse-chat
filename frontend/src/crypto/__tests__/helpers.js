import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import * as vzModule from '@dtelecom/vodozemac-wasm';
import { ApiError } from '../api.js';
import { createDeviceCore } from '../deviceCore.js';
import { createDeviceManager } from '../deviceManager.js';
import { createMessageManager } from '../messageManager.js';
import { createIdentityManager } from '../identityManager.js';

const require = createRequire(import.meta.url);
const backend = require('../../../../backend/utils/e2eeCrypto.js');
const envelopeRules = require('../../../../backend/utils/e2eeEnvelopes.js');

export const vz = vzModule.default?.Account ? vzModule.default : vzModule;

export const memoryStore = () => {
  const data = new Map();
  return {
    get: async (name) => (data.has(name) ? JSON.parse(data.get(name)) : null),
    put: async (name, value) => void data.set(name, JSON.stringify(value)),
    del: async (name) => void data.delete(name),
    delPrefix: async (prefix) => {
      for (const key of [...data.keys()]) if (key.startsWith(prefix)) data.delete(key);
    },
    list: async (prefix) =>
      [...data.keys()]
        .filter((key) => key.startsWith(prefix))
        .sort()
        .map((name) => ({ name, value: JSON.parse(data.get(name)) })),
    raw: data
  };
};

export const newCore = (store = memoryStore()) => ({ core: createDeviceCore({ vz, store }), store });

export const makeToken = (userId, eclipseId = userId.toUpperCase()) => {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${part({ alg: 'none' })}.${part({ id: userId, eclipseId, nonce: crypto.randomUUID() })}.sig`;
};

const b64 = (buf) => buf.toString('base64').replace(/=+$/, '');
const randomKeys = () => ({ identityKey: b64(crypto.randomBytes(32)), signingKey: b64(crypto.randomBytes(32)) });
const randomSignature = () => b64(crypto.randomBytes(64));

export const makeRootSigner = () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return {
    rootKey: b64(Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url')),
    sign: (message) => b64(crypto.sign(null, Buffer.from(message), privateKey))
  };
};

const fail = (status, type, message) => {
  throw new ApiError(status, { type, message });
};

export class FakeServer {
  constructor() {
    this.users = new Map();
    this.sessions = new Map();
    this.tamper = null;
    this.byEclipse = new Map();
    this.messages = [];
    this.events = new Map();
    this.beforeSend = null;
    this.denyOrbit = false;
    this.pageLimit = null;
    this.clock = 0;
    this.bundleHook = null;
    this.contactHook = null;
  }

  addRogueDevice(userId, { rootSigner = null, deviceId = 'rogue-device' } = {}) {
    const keys = randomKeys();
    const user = this.user(userId);
    const device = {
      deviceId,
      name: 'rogue',
      identityKey: keys.identityKey,
      signingKey: keys.signingKey,
      status: 'active',
      isPrimary: false,
      rootSignature: rootSigner
        ? rootSigner.sign(backend.devicePayload(userId, deviceId, keys.identityKey, keys.signingKey))
        : randomSignature(),
      fallbackKey: { keyId: 'fb', key: randomKeys().identityKey }
    };
    user.devices.push(device);
    user.otks.set(deviceId, [{ keyId: 'k1', key: randomKeys().identityKey }]);
    return device;
  }

  takeEvents(deviceId) {
    const events = this.events.get(deviceId) || [];
    this.events.set(deviceId, []);
    return events;
  }

  markSeen(id) {
    const m = this.messages.find((x) => x.id === id);
    m.isSeen = true;
    m.seenAt = new Date();
    m.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  }

  expire(id) {
    this.messages = this.messages.filter((x) => x.id !== id);
  }

  user(userId) {
    if (!this.users.has(userId)) this.users.set(userId, { rootKey: null, devices: [], otks: new Map(), backup: null });
    return this.users.get(userId);
  }

  api(token) {
    const server = this;
    const session = () => {
      const [, payload] = token.split('.');
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
      const userId = claims.id;
      if (claims.eclipseId) server.byEclipse.set(claims.eclipseId, userId);
      if (!server.sessions.has(token)) server.sessions.set(token, { userId, deviceId: null });
      const s = server.sessions.get(token);
      return { s, u: server.user(userId), userId };
    };
    const activeCaller = () => {
      const { s, u } = session();
      const device = u.devices.find((d) => d.deviceId === s.deviceId && d.status === 'active');
      if (!device) fail(403, 'device_not_active', 'not active');
      return { s, u, device };
    };
    const view = (d, s) => ({ ...d, isCurrent: d.deviceId === s.deviceId });

    return {
      async register({ name, identityKey, signingKey }) {
        const { s, u } = session();
        if (s.deviceId) fail(409, 'already_bound', 'bound');
        if (!backend.isKey(identityKey) || !backend.isKey(signingKey)) fail(400, 'validation_error', 'keys');
        const device = {
          deviceId: crypto.randomUUID(), name, identityKey, signingKey,
          status: 'pending', isPrimary: false, rootSignature: null
        };
        u.devices.push(device);
        s.deviceId = device.deviceId;
        return { deviceId: device.deviceId, status: 'pending', accountHasRootKey: Boolean(u.rootKey) };
      },
      async bind({ deviceId, proof }) {
        const { s, u } = session();
        if (s.deviceId) fail(409, 'already_bound', 'bound');
        const d = u.devices.find((x) => x.deviceId === deviceId);
        if (!d) fail(404, 'device_not_found', 'nf');
        if (d.status === 'revoked') fail(410, 'device_revoked', 'revoked');
        if (!backend.verifyEd25519(d.signingKey, backend.bindPayload(token), proof)) fail(403, 'invalid_proof', 'proof');
        s.deviceId = deviceId;
        return { deviceId, status: d.status, isPrimary: d.isPrimary };
      },
      async list() {
        const { s, u } = session();
        const live = u.devices.filter((d) => d.status !== 'revoked').map((d) => view(d, s));
        return {
          rootKey: server.rootKeyFor ? server.rootKeyFor(u.rootKey, s) : u.rootKey,
          rootKeyVersion: u.rootKey ? 1 : 0,
          devices: server.tamper ? live.map(server.tamper) : live
        };
      },
      async approve(deviceId, { rootSignature, rootKey }) {
        const { u, userId } = session();
        const d = u.devices.find((x) => x.deviceId === deviceId && x.status === 'pending');
        if (!d) fail(404, 'device_not_found', 'nf');
        const payload = backend.devicePayload(userId, d.deviceId, d.identityKey, d.signingKey);
        let primary = false;
        if (!u.rootKey) {
          if (!backend.isKey(rootKey) || !backend.verifyEd25519(rootKey, payload, rootSignature)) fail(400, 'invalid_signature', 'sig');
          u.rootKey = rootKey;
          primary = true;
        } else if (!backend.verifyEd25519(u.rootKey, payload, rootSignature)) {
          fail(400, 'invalid_signature', 'sig');
        }
        Object.assign(d, { status: 'active', rootSignature, isPrimary: primary });
        return { device: d };
      },
      async revoke(deviceId) {
        const { u, device } = activeCaller();
        const t = u.devices.find((x) => x.deviceId === deviceId && x.status !== 'revoked');
        if (!t) fail(404, 'device_not_found', 'nf');
        if (t.isPrimary) fail(403, 'primary_protected', 'primary');
        t.status = 'revoked';
        u.otks.delete(deviceId);
        for (const sess of server.sessions.values()) if (sess.deviceId === deviceId) sess.deviceId = null;
        return { device: device.deviceId };
      },
      async uploadKeys({ oneTimeKeys = [], fallbackKey }) {
        const { u, device } = activeCaller();
        const list = u.otks.get(device.deviceId) || [];
        if (list.length + oneTimeKeys.length > 100) fail(400, 'too_many_keys', 'cap');
        for (const k of oneTimeKeys) {
          if (!backend.isKey(k.key)) fail(400, 'validation_error', 'bad otk');
          if (!list.some((x) => x.keyId === k.keyId)) list.push(k);
        }
        u.otks.set(device.deviceId, list);
        if (fallbackKey) {
          if (!backend.isKey(fallbackKey.key)) fail(400, 'validation_error', 'bad fallback');
          device.fallbackKey = fallbackKey;
        }
        return { oneTimeKeys: list.length };
      },
      async keyCount() {
        const { u, device } = activeCaller();
        return { oneTimeKeys: (u.otks.get(device.deviceId) || []).length, hasFallbackKey: Boolean(device.fallbackKey) };
      },
      async getBackup() {
        const { u } = session();
        if (!u.backup) fail(404, 'backup_not_found', 'none');
        return u.backup;
      },
      async bundle(eclipseId, claim = []) {
        activeCaller();
        const targetId = server.byEclipse.get(eclipseId);
        if (!targetId) fail(404, 'user_not_found', 'nf');
        const target = server.user(targetId);
        const devices = target.devices
          .filter((d) => d.status === 'active' && d.rootSignature)
          .map((d) => {
            const wanted = claim.includes(d.deviceId);
            const pool = target.otks.get(d.deviceId) || [];
            return {
              deviceId: d.deviceId,
              identityKey: d.identityKey,
              signingKey: d.signingKey,
              rootSignature: d.rootSignature,
              oneTimeKey: wanted ? pool.shift() || null : null,
              fallbackKey: wanted ? d.fallbackKey || null : null
            };
          });
        const bundle = { eclipseId, userId: targetId, rootKey: target.rootKey, rootKeyVersion: target.rootKey ? 1 : 0, devices };
        return server.bundleHook ? server.bundleHook(bundle, { eclipseId, targetId }) : bundle;
      },
      async contact(eclipseId) {
        const { userId } = session();
        activeCaller();
        const targetId = server.byEclipse.get(eclipseId);
        if (!targetId) fail(404, 'user_not_found', 'nf');
        const target = server.user(targetId);
        const count = (id) => server.user(id).devices.filter((d) => d.status === 'active').length;
        const info = {
          contact: { userId: targetId, eclipseId, username: eclipseId.toLowerCase(), displayName: eclipseId, avatar: '' },
          connection: { status: 'accepted', since: new Date(1700000000000), initiatedByMe: false },
          security: { rootKey: target.rootKey, rootKeyVersion: target.rootKey ? 1 : 0, activeDevices: count(targetId) },
          you: { activeDevices: count(userId) }
        };
        return server.contactHook ? server.contactHook(info) : info;
      },
      async sendMessage({ recipientEclipseId, envelopes }) {
        const { userId } = session();
        const { device } = activeCaller();
        if (server.beforeSend) {
          const hook = server.beforeSend;
          server.beforeSend = null;
          await hook();
        }
        if (!envelopeRules.validateEnvelopes(envelopes)) fail(400, 'validation_error', 'envelopes');
        const recipientId = server.byEclipse.get(recipientEclipseId);
        if (!recipientId) fail(404, 'user_not_found', 'nf');
        const activeIds = (id) => server.user(id).devices.filter((d) => d.status === 'active').map((d) => d.deviceId);
        const theirs = activeIds(recipientId);
        if (!theirs.length) fail(409, 'recipient_not_ready', 'not ready');
        const expected = [...new Set([...theirs, ...activeIds(userId).filter((id) => id !== device.deviceId)])];
        const diff = envelopeRules.compareDevices(expected, envelopes);
        if (!envelopeRules.sameDevices(diff)) {
          throw new ApiError(409, { type: 'device_list_changed', message: 'changed', missing: diff.missing, extra: diff.extra });
        }
        if (server.denyOrbit) fail(403, 'orbit_denied', 'denied');

        server.clock += 1;
        const senderEclipseId = [...server.byEclipse].find(([, id]) => id === userId)[0];
        const message = {
          id: `msg-${server.clock}`,
          senderEclipseId,
          receiverEclipseId: recipientEclipseId,
          senderDeviceId: device.deviceId,
          envelopes: envelopes.map(({ deviceId, kind, body }) => ({ deviceId, kind, body })),
          createdAt: new Date(1700000000000 + server.clock * 1000),
          isSeen: false,
          seenAt: null,
          expiresAt: null,
          isSavedBySender: false,
          isSavedByReceiver: false
        };
        server.messages.push(message);
        for (const envelope of message.envelopes) {
          const queue = server.events.get(envelope.deviceId) || [];
          queue.push({
            event: 'receive_message',
            payload: {
              id: message.id,
              sender: { eclipseId: senderEclipseId },
              receiver: { eclipseId: recipientEclipseId },
              senderDeviceId: device.deviceId,
              timestamp: message.createdAt,
              messageType: 'text',
              envelope
            }
          });
          server.events.set(envelope.deviceId, queue);
        }
        return { messageId: message.id, timestamp: message.createdAt, expiresAt: null };
      },
      async inbox() {
        const { device } = activeCaller();
        const items = server.messages
          .filter((m) => m.envelopes.some((e) => e.deviceId === device.deviceId))
          .map((m) => {
            const e = m.envelopes.find((x) => x.deviceId === device.deviceId);
            return {
              id: m.id,
              senderEclipseId: m.senderEclipseId,
              receiverEclipseId: m.receiverEclipseId,
              senderDeviceId: m.senderDeviceId,
              messageType: 'text',
              timestamp: m.createdAt,
              envelope: { kind: e.kind, body: e.body }
            };
          });
        return { messages: items.slice(0, 100), hasMore: items.length > 100 };
      },
      async ack(ids) {
        const { device } = activeCaller();
        for (const m of server.messages) {
          if (ids.includes(m.id)) m.envelopes = m.envelopes.filter((e) => e.deviceId !== device.deviceId);
        }
        return {};
      },
      async conversation(peerEclipseId) {
        const { userId } = session();
        activeCaller();
        const mine = [...server.byEclipse].find(([, id]) => id === userId)[0];
        let rows = server.messages
          .filter(
            (m) =>
              (m.senderEclipseId === mine && m.receiverEclipseId === peerEclipseId) ||
              (m.senderEclipseId === peerEclipseId && m.receiverEclipseId === mine)
          )
          .sort((a, b) => a.createdAt - b.createdAt);
        const total = rows.length;
        if (server.pageLimit) rows = rows.slice(-server.pageLimit);
        return {
          messages: rows.map((m) => ({
            id: m.id,
            e2ee: true,
            sender: { eclipseId: m.senderEclipseId },
            receiver: { eclipseId: m.receiverEclipseId },
            timestamp: m.createdAt,
            messageType: 'text',
            isSeen: m.isSeen,
            seenAt: m.seenAt,
            expiresAt: m.expiresAt,
            isSavedBySender: m.isSavedBySender,
            isSavedByReceiver: m.isSavedByReceiver
          })),
          pagination: { hasMore: Boolean(server.pageLimit) && total > server.pageLimit }
        };
      },
      async putBackup({ blob, version }) {
        const { u, device } = activeCaller();
        if (!device.isPrimary) fail(403, 'primary_required', 'primary');
        u.backup = { blob, version };
        return { version };
      }
    };
  }
}

export const newBrowser = (server, name = 'Test browser') => {
  const { core, store } = newCore();
  const manager = createDeviceManager({
    crypto: core,
    apiFor: (token) => server.api(token),
    locks: null,
    deviceName: () => name
  });
  const topUps = { count: 0 };
  const identity = createIdentityManager({
    crypto: core,
    apiFor: (token) => server.api(token),
    afterAccept: (session) => messages.syncInbox(session)
  });
  const messages = createMessageManager({
    crypto: core,
    apiFor: (token) => server.api(token),
    topUpKeys: async (token) => {
      topUps.count += 1;
      await manager.topUpKeys(token);
    }
  });
  return { core, store, manager, messages, identity, topUps };
};

export const onboard = async (server, userId, eclipseId, name = 'device') => {
  const browser = newBrowser(server, name);
  const token = makeToken(userId, eclipseId);
  const ctx = await browser.manager.ensureDevice(token);
  const ready = ctx.phase === 'first_device' ? await browser.manager.completeFirstDevice(token, ctx) : ctx;
  return { browser, token, userId, eclipseId, deviceId: ready.deviceId, session: { token, deviceId: ready.deviceId } };
};

export const linkDevice = async (server, primary, name = 'linked device') => {
  const browser = newBrowser(server, name);
  const token = makeToken(primary.userId, primary.eclipseId);
  const waiting = await browser.manager.ensureDevice(token);
  const view = await primary.browser.manager.listDevices(primary.token);
  await primary.browser.manager.approveDevice(primary.token, view.devices.find((d) => d.deviceId === waiting.deviceId));
  const ready = await browser.manager.checkApproval(token, waiting);
  return { browser, token, userId: primary.userId, eclipseId: primary.eclipseId, deviceId: ready.deviceId, session: { token, deviceId: ready.deviceId } };
};
