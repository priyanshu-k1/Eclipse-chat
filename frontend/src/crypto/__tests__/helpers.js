// Test doubles: an in-memory key store, a Node-loaded vodozemac, and a fake
// server that enforces the same rules as backend/controllers/e2eeController.js
// (it calls the REAL backend signature code, so any payload mismatch fails here).
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import * as vzModule from '@dtelecom/vodozemac-wasm';
import { ApiError } from '../api.js';
import { createDeviceCore } from '../deviceCore.js';
import { createDeviceManager } from '../deviceManager.js';

const require = createRequire(import.meta.url);
const backend = require('../../../../backend/utils/e2eeCrypto.js');

// pkg-node is CommonJS: the classes live on `default`.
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
    raw: data
  };
};

export const newCore = (store = memoryStore()) => ({ core: createDeviceCore({ vz, store }), store });

export const makeToken = (userId) => {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${part({ alg: 'none' })}.${part({ id: userId, nonce: crypto.randomUUID() })}.sig`;
};

const fail = (status, type, message) => {
  throw new ApiError(status, { type, message });
};

export class FakeServer {
  constructor() {
    this.users = new Map(); // userId -> { rootKey, devices: [], otks: Map, backup }
    this.sessions = new Map(); // token -> { userId, deviceId|null }
    this.tamper = null; // (deviceRecord) => deviceRecord, simulates a malicious server
  }

  user(userId) {
    if (!this.users.has(userId)) this.users.set(userId, { rootKey: null, devices: [], otks: new Map(), backup: null });
    return this.users.get(userId);
  }

  api(token) {
    const server = this;
    const session = () => {
      const [, payload] = token.split('.');
      const userId = JSON.parse(Buffer.from(payload, 'base64url').toString()).id;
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
        return { rootKey: u.rootKey, devices: server.tamper ? live.map(server.tamper) : live };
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
      async putBackup({ blob, version }) {
        const { u, device } = activeCaller();
        if (!device.isPrimary) fail(403, 'primary_required', 'primary');
        u.backup = { blob, version };
        return { version };
      }
    };
  }
}

// A "browser": its own key store + worker-equivalent core, talking to the shared fake server.
export const newBrowser = (server, name = 'Test browser') => {
  const { core, store } = newCore();
  const manager = createDeviceManager({
    crypto: core,
    apiFor: (token) => server.api(token),
    locks: null,
    deviceName: () => name
  });
  return { core, store, manager };
};
