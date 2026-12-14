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
