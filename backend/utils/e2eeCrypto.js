const crypto = require('crypto');

// Key and signature format: Olm-style unpadded standard base64.
//   32-byte key       -> 43 chars
//   64-byte signature -> 86 chars
// Strict, canonical-only validation keeps the strings we store byte-for-byte
// identical to what clients sign.
const KEY_RE = /^[A-Za-z0-9+/]{43}$/;
const SIG_RE = /^[A-Za-z0-9+/]{86}$/;

const decode = (s) => Buffer.from(s, 'base64');
const isCanonical = (s, bytes) => {
  const buf = decode(s);
  return buf.length === bytes && buf.toString('base64').replace(/=+$/, '') === s;
};

const isKey = (v) => typeof v === 'string' && KEY_RE.test(v) && isCanonical(v, 32);
const isSig = (v) => typeof v === 'string' && SIG_RE.test(v) && isCanonical(v, 64);

// Ed25519 verification using Node's built-in crypto (no extra dependency).
const verifyEd25519 = (publicKeyB64, message, signatureB64) => {
  try {
    if (!isKey(publicKeyB64) || !isSig(signatureB64)) return false;
    const key = crypto.createPublicKey({
      key: {
        kty: 'OKP',
        crv: 'Ed25519',
        x: decode(publicKeyB64).toString('base64url')
      },
      format: 'jwk'
    });
    return crypto.verify(null, Buffer.from(message, 'utf8'), key, decode(signatureB64));
  } catch {
    return false;
  }
};

// Exact strings clients must sign. Changing these is a breaking protocol change.
//
// Device approval: the ROOT key signs this over a device's public keys.
const devicePayload = (userId, deviceId, identityKey, signingKey) =>
  `eclipse-device-v1|${userId}|${deviceId}|${identityKey}|${signingKey}`;

// Session binding: a DEVICE signs this with its signing key to prove it owns
// the deviceId when it logs in again (the JWT is unique per login).
const bindPayload = (token) => `eclipse-bind-v1|${token}`;

const promotePayload = (userId, deviceId, token) => `eclipse-promote-v1|${userId}|${deviceId}|${token}`;

// Small in-process sliding-window limiter. Fine for a single instance;
// move to Redis (or express-rate-limit with a shared store) if you scale out.
const hits = new Map();
const allow = (key, limit, windowMs) => {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
};

setInterval(() => {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [key, times] of hits) {
    if (!times.length || times[times.length - 1] < cutoff) hits.delete(key);
  }
}, 10 * 60 * 1000).unref();

module.exports = { isKey, isSig, verifyEd25519, devicePayload, bindPayload, promotePayload, allow };