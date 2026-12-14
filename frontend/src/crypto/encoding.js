// Encoding helpers, recovery code, safety code and backup encryption.
// Everything here is pure (no storage, no network) so it can run in the
// worker, on the main thread, or under Node tests.

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/* ------------------------------------------------------------------ */
/* Protocol strings. These MUST stay byte-for-byte identical to        */
/* backend/utils/e2eeCrypto.js.                                        */
/* ------------------------------------------------------------------ */

// The account root key signs this over a device's public keys.
export const devicePayload = (userId, deviceId, identityKey, signingKey) =>
  `eclipse-device-v1|${userId}|${deviceId}|${identityKey}|${signingKey}`;

// A device signs this (with its own signing key) to re-attach to a new login.
export const bindPayload = (token) => `eclipse-bind-v1|${token}`;

/* ------------------------------------------------------------------ */
/* base64 (standard alphabet, no padding: the same format Olm uses)   */
/* ------------------------------------------------------------------ */

export const bytesToB64 = (bytes) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/=+$/, '');
};

export const b64ToBytes = (b64) => {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
};

export const randomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));

/* ------------------------------------------------------------------ */
/* Recovery code: 160 random bits as Crockford base32, e.g.            */
/* 7QK2-M9XD-...  (8 groups of 4). High entropy, so no slow KDF is     */
/* needed to protect the backup against guessing.                      */
/* ------------------------------------------------------------------ */

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_BYTES = 20;
const CODE_CHARS = 32;

const encodeBase32 = (bytes) => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
};

const decodeBase32 = (text) => {
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of text) {
    value = (value << 5) | ALPHABET.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Uint8Array.from(out);
};

export const generateRecoveryCode = () =>
  encodeBase32(randomBytes(CODE_BYTES)).match(/.{4}/g).join('-');

// Accepts what people actually type: any case, spaces or dashes, and the
// look-alike letters Crockford base32 treats as equal (O=0, I/L=1).
export const parseRecoveryCode = (input) => {
  const clean = String(input || '')
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (clean.length !== CODE_CHARS || [...clean].some((c) => !ALPHABET.includes(c))) return null;
  return decodeBase32(clean);
};

/* ------------------------------------------------------------------ */
/* Safety code: what the user compares on two screens when linking a   */
/* device. 20 digits (~66 bits) derived from the device's public keys, */
/* so a server that swaps keys cannot make the two screens agree.      */
/* ------------------------------------------------------------------ */

export const safetyCode = async (userId, deviceId, identityKey, signingKey) => {
  const input = textEncoder.encode(`eclipse-sas-v1|${devicePayload(userId, deviceId, identityKey, signingKey)}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', input));
  let n = 0n;
  for (let i = 0; i < 9; i += 1) n = (n << 8n) | BigInt(digest[i]);
  return (n % 10n ** 20n).toString().padStart(20, '0').match(/.{4}/g).join(' ');
};

/* ------------------------------------------------------------------ */
/* Backup blob: root-key pickle encrypted under the recovery code.     */
/* Layout: version(1) | salt(16) | iv(12) | AES-GCM ciphertext         */
/* ------------------------------------------------------------------ */

const BACKUP_VERSION = 1;
const BACKUP_AAD = textEncoder.encode('eclipse-backup-v1');

const backupKey = async (codeBytes, salt) => {
  const material = await crypto.subtle.importKey('raw', codeBytes, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: textEncoder.encode('eclipse-backup-v1') },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

export const encryptBackup = async (codeBytes, plaintext) => {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await backupKey(codeBytes, salt);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: BACKUP_AAD }, key, textEncoder.encode(plaintext))
  );
  const out = new Uint8Array(1 + 16 + 12 + ciphertext.length);
  out[0] = BACKUP_VERSION;
  out.set(salt, 1);
  out.set(iv, 17);
  out.set(ciphertext, 29);
  return bytesToB64(out);
};

// Throws Error('wrong_code') for a bad code OR a damaged blob: AES-GCM cannot
// tell the two apart, and the user's next step is the same either way.
export const decryptBackup = async (codeBytes, blobB64) => {
  try {
    const blob = b64ToBytes(blobB64);
    if (blob[0] !== BACKUP_VERSION || blob.length < 29 + 16) throw new Error('bad blob');
    const key = await backupKey(codeBytes, blob.slice(1, 17));
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: blob.slice(17, 29), additionalData: BACKUP_AAD },
      key,
      blob.slice(29)
    );
    return textDecoder.decode(plain);
  } catch {
    throw new Error('wrong_code');
  }
};
