import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { newCore } from './helpers.js';
import { bindPayload, devicePayload, generateRecoveryCode } from '../encoding.js';

const backend = createRequire(import.meta.url)('../../../../backend/utils/e2eeCrypto.js');
const U = '64b0c0ffee0000000000abcd';

test('device: create, register id, bind proof verifies with the backend code', async () => {
  const { core } = newCore();
  assert.equal((await core.getLocal(U)).hasDevice, false);

  const keys = await core.createDevice(U, 'Chrome on Windows');
  assert.ok(backend.isKey(keys.identityKey) && backend.isKey(keys.signingKey));
  assert.deepEqual(await core.createDevice(U, 'again'), keys, 'unregistered device is reused');

  await core.setDeviceId(U, 'dev-1');
  await assert.rejects(core.createDevice(U, 'x'), /device_exists/);
  const local = await core.getLocal(U);
  assert.equal(local.deviceId, 'dev-1');
  assert.equal(local.hasRoot, false);

  const proof = await core.signBind(U, 'token-A');
  assert.ok(backend.isSig(proof));
  assert.ok(backend.verifyEd25519(keys.signingKey, bindPayload('token-A'), proof));
  assert.ok(!backend.verifyEd25519(keys.signingKey, bindPayload('token-B'), proof));
});

test('root key: sign, back up, restore on a fresh browser', async () => {
  const a = newCore();
  const { rootKey } = await a.core.createRoot(U);
  const payload = devicePayload(U, 'd', 'i'.repeat(43), 's'.repeat(43));
  assert.ok(backend.verifyEd25519(rootKey, payload, await a.core.signWithRoot(U, payload)));

  const code = generateRecoveryCode();
  const blob = await a.core.makeBackup(U, code);
  assert.ok(/^[A-Za-z0-9+/_=-]+$/.test(blob), 'passes the backend blob check');
  assert.ok(blob.length < 32 * 1024);

  const b = newCore();
  await assert.rejects(b.core.restoreRoot(U, generateRecoveryCode(), blob), /wrong_code/);
  await assert.rejects(b.core.restoreRoot(U, 'nonsense', blob), /bad_code_format/);
  assert.equal((await b.core.getLocal(U)).hasRoot, false, 'failed restores leave nothing behind');

  assert.deepEqual(await b.core.restoreRoot(U, code.toLowerCase(), blob), { rootKey });
  assert.ok(backend.verifyEd25519(rootKey, payload, await b.core.signWithRoot(U, payload)), 'restored key signs identically');
});

test('prekeys: generates, caps, only re-offers unpublished keys', async () => {
  const { core } = newCore();
  await core.createDevice(U, 'x');

  const first = await core.prepareKeys(U, { target: 50, serverCount: 0 });
  assert.equal(first.oneTimeKeys.length, 50);
  assert.ok(first.oneTimeKeys.every((k) => backend.isKey(k.key) && k.keyId.length <= 64));
  assert.ok(backend.isKey(first.fallbackKey.key));

  const again = await core.prepareKeys(U, { target: 50, serverCount: 0 });
  assert.equal(again.oneTimeKeys.length, 50, 'upload failed earlier: same keys, no pile-up');
  assert.deepEqual(again.oneTimeKeys, first.oneTimeKeys);

  await core.markKeysPublished(U);
  const top = await core.prepareKeys(U, { target: 50, serverCount: 20 });
  assert.equal(top.oneTimeKeys.length, 30);
  assert.ok(top.oneTimeKeys.every((k) => !first.oneTimeKeys.some((f) => f.keyId === k.keyId)), 'new ids only');
});

test('storage: pickles are never kept unencrypted by the core; wipe removes everything', async () => {
  const { core, store } = newCore();
  await core.createDevice(U, 'x');
  await core.createRoot(U);
  await core.createDevice('other-user', 'x');
  await core.wipe(U);
  assert.deepEqual([...store.raw.keys()], ['other-user:device']);
});

test('concurrent calls are serialised (no lost updates)', async () => {
  const { core } = newCore();
  await core.createDevice(U, 'x');
  const results = await Promise.all([
    core.prepareKeys(U, { target: 10, serverCount: 0 }),
    core.prepareKeys(U, { target: 10, serverCount: 0 }),
    core.markKeysPublished(U),
    core.prepareKeys(U, { target: 20, serverCount: 10 })
  ]);
  assert.equal(results[0].oneTimeKeys.length, 10);
  assert.equal(results[3].oneTimeKeys.length, 10);
});
