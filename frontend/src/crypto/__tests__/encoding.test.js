import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptBackup, encryptBackup, generateRecoveryCode, parseRecoveryCode, safetyCode, devicePayload, bindPayload
} from '../encoding.js';

test('recovery code: format, round trip, forgiving input', () => {
  const code = generateRecoveryCode();
  assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
  const bytes = parseRecoveryCode(code);
  assert.equal(bytes.length, 20);
  assert.deepEqual(parseRecoveryCode(code.toLowerCase().replaceAll('-', ' ')), bytes);
  assert.equal(parseRecoveryCode('too short'), null);
  assert.equal(parseRecoveryCode(code.slice(0, -1) + 'U'), null, 'U is not in the alphabet');
  assert.notEqual(generateRecoveryCode(), code);
});

test('recovery code: look-alike letters are treated as Crockford does', () => {
  const code = '0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ';
  const expected = parseRecoveryCode(code);
  assert.deepEqual(parseRecoveryCode(code.replace('0123', 'O123')), expected, 'O reads as 0');
  assert.deepEqual(parseRecoveryCode('0I23' + code.slice(4)), parseRecoveryCode('0123' + code.slice(4)), 'I and L read as 1');
  assert.deepEqual(parseRecoveryCode('0L23' + code.slice(4)), parseRecoveryCode('0123' + code.slice(4)));
});

test('backup: round trip, wrong code, tampered blob', async () => {
  const bytes = parseRecoveryCode(generateRecoveryCode());
  const blob = await encryptBackup(bytes, 'secret root key');
  assert.equal(await decryptBackup(bytes, blob), 'secret root key');
  assert.notEqual(blob, await encryptBackup(bytes, 'secret root key'), 'fresh salt and iv every time');

  await assert.rejects(decryptBackup(parseRecoveryCode(generateRecoveryCode()), blob), /wrong_code/);
  const damaged = blob.slice(0, -4) + (blob.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  await assert.rejects(decryptBackup(bytes, damaged), /wrong_code/);
  await assert.rejects(decryptBackup(bytes, 'AAAA'), /wrong_code/);
});

test('safety code: 20 digits, stable, and sensitive to every field', async () => {
  const a = await safetyCode('u1', 'd1', 'I'.repeat(43), 'S'.repeat(43));
  assert.match(a, /^\d{4}( \d{4}){4}$/);
  assert.equal(a, await safetyCode('u1', 'd1', 'I'.repeat(43), 'S'.repeat(43)));
  assert.notEqual(a, await safetyCode('u2', 'd1', 'I'.repeat(43), 'S'.repeat(43)));
  assert.notEqual(a, await safetyCode('u1', 'd2', 'I'.repeat(43), 'S'.repeat(43)));
  assert.notEqual(a, await safetyCode('u1', 'd1', 'J'.repeat(43), 'S'.repeat(43)));
  assert.notEqual(a, await safetyCode('u1', 'd1', 'I'.repeat(43), 'T'.repeat(43)));
});

test('protocol strings are pinned', () => {
  assert.equal(devicePayload('u', 'd', 'i', 's'), 'eclipse-device-v1|u|d|i|s');
  assert.equal(bindPayload('tok'), 'eclipse-bind-v1|tok');
});

test('verifyEd25519 accepts good signatures and rejects everything else', async () => {
  const { makeRootSigner } = await import('./helpers.js');
  const { verifyEd25519 } = await import('../encoding.js');
  const signer = makeRootSigner();
  const other = makeRootSigner();
  const signature = signer.sign('hello');
  assert.equal(await verifyEd25519(signer.rootKey, 'hello', signature), true);
  assert.equal(await verifyEd25519(signer.rootKey, 'hellO', signature), false);
  assert.equal(await verifyEd25519(other.rootKey, 'hello', signature), false);
  assert.equal(await verifyEd25519('garbage', 'hello', signature), false);
  assert.equal(await verifyEd25519(signer.rootKey, 'hello', 'garbage'), false);
  assert.equal(await verifyEd25519(null, 'hello', undefined), false);
});

test('verifyEd25519 accepts signatures made by vodozemac accounts', async () => {
  const { newCore } = await import('./helpers.js');
  const { verifyEd25519 } = await import('../encoding.js');
  const { core } = newCore();
  const { rootKey } = await core.createRoot('u');
  const signature = await core.signWithRoot('u', 'payload');
  assert.equal(await verifyEd25519(rootKey, 'payload', signature), true);
  assert.equal(await verifyEd25519(rootKey, 'payload!', signature), false);
});

test('safety number: 60 digits, same for both people, sensitive to every input', async () => {
  const { safetyNumber } = await import('../encoding.js');
  const a = await safetyNumber('alice', 'A'.repeat(43), 'bob', 'B'.repeat(43));
  assert.match(a, /^\d{5}( \d{5}){11}$/);
  assert.equal(a, await safetyNumber('bob', 'B'.repeat(43), 'alice', 'A'.repeat(43)));
  assert.notEqual(a, await safetyNumber('alice', 'A'.repeat(43), 'bob', 'C'.repeat(43)));
  assert.notEqual(a, await safetyNumber('alice', 'D'.repeat(43), 'bob', 'B'.repeat(43)));
  assert.notEqual(a, await safetyNumber('alice', 'A'.repeat(43), 'carol', 'B'.repeat(43)));
});

test('device code now depends on the root key as well', async () => {
  const a = await safetyCode('u1', 'd1', 'I'.repeat(43), 'S'.repeat(43), 'R'.repeat(43));
  assert.match(a, /^\d{4}( \d{4}){4}$/);
  assert.equal(a, await safetyCode('u1', 'd1', 'I'.repeat(43), 'S'.repeat(43), 'R'.repeat(43)));
  assert.notEqual(a, await safetyCode('u1', 'd1', 'I'.repeat(43), 'S'.repeat(43), 'Q'.repeat(43)));
  assert.notEqual(a, await safetyCode('u1', 'd1', 'I'.repeat(43), 'S'.repeat(43)));
});
