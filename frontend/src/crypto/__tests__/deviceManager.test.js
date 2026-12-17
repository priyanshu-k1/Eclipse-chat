import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeServer, makeToken, newBrowser } from './helpers.js';
import { ApiError } from '../api.js';
import { DeviceError } from '../deviceManager.js';
import { safetyCode } from '../encoding.js';

const U = '64b0c0ffee0000000000abcd';

const setUpFirstDevice = async (server, browser = newBrowser(server, 'Chrome on Windows')) => {
  const token = makeToken(U);
  const ctx = await browser.manager.ensureDevice(token);
  assert.equal(ctx.phase, 'first_device');
  const ready = await browser.manager.completeFirstDevice(token, ctx);
  return { browser, token, ctx, ready };
};

test('first device: becomes primary, uploads keys and an encrypted backup', async () => {
  const server = new FakeServer();
  const { ready, ctx } = await setUpFirstDevice(server);

  assert.equal(ready.phase, 'ready');
  assert.equal(ready.isPrimary, true);
  assert.equal(ready.hasRoot, true);

  const u = server.user(U);
  assert.ok(u.rootKey);
  assert.equal(u.devices[0].status, 'active');
  assert.equal(u.otks.get(ready.deviceId).length, 50);
  assert.ok(u.devices[0].fallbackKey);
  assert.ok(u.backup.blob.length > 100);
  assert.ok(!u.backup.blob.includes(ctx.recoveryCode), 'recovery code never reaches the server');
});

test('page reload with the same token keeps working (session already bound)', async () => {
  const server = new FakeServer();
  const { browser, token } = await setUpFirstDevice(server);
  const again = await browser.manager.ensureDevice(token);
  assert.equal(again.phase, 'ready');
  assert.equal(again.isPrimary, true);
  assert.equal(server.user(U).devices.length, 1, 'no second device registered');
});

test('logging in again on the same browser re-binds the same device', async () => {
  const server = new FakeServer();
  const { browser, ready } = await setUpFirstDevice(server);
  const secondLogin = makeToken(U);
  const ctx = await browser.manager.ensureDevice(secondLogin);
  assert.equal(ctx.phase, 'ready');
  assert.equal(ctx.deviceId, ready.deviceId);
  assert.equal(server.user(U).devices.length, 1);
});

test('first-device setup can be retried after the backup upload fails', async () => {
  const server = new FakeServer();
  const browser = newBrowser(server);
  const token = makeToken(U);
  const ctx = await browser.manager.ensureDevice(token);

  const realApi = server.api.bind(server);
  let failOnce = true;
  server.api = (t) => {
    const api = realApi(t);
    const put = api.putBackup;
    api.putBackup = async (b) => {
      if (failOnce) { failOnce = false; throw new TypeError('network down'); }
      return put(b);
    };
    return api;
  };

  await assert.rejects(browser.manager.completeFirstDevice(token, ctx), TypeError);
  assert.equal(server.user(U).devices[0].status, 'active', 'device was already activated');
  assert.equal(server.user(U).backup, null);

  const ready = await browser.manager.completeFirstDevice(token, ctx);
  assert.equal(ready.phase, 'ready');
  assert.ok(server.user(U).backup);
  assert.equal(server.user(U).devices.length, 1);
});

test('linking: second device shows a code, primary compares and approves', async () => {
  const server = new FakeServer();
  const { browser: primary, token: primaryToken } = await setUpFirstDevice(server);

  const phone = newBrowser(server, 'Safari on iOS');
  const phoneToken = makeToken(U);
  const waiting = await phone.manager.ensureDevice(phoneToken);
  assert.equal(waiting.phase, 'awaiting_approval');
  assert.match(waiting.safety, /^\d{4}( \d{4}){4}$/);
  assert.equal(await phone.manager.checkApproval(phoneToken, waiting), null, 'still pending');

  const view = await primary.manager.listDevices(primaryToken);
  assert.equal(view.canApprove, true);
  const pending = view.devices.find((d) => d.status === 'pending');
  assert.equal(pending.safety, waiting.safety, 'both screens show the same code');

  await primary.manager.approveDevice(primaryToken, pending);
  const ready = await phone.manager.checkApproval(phoneToken, waiting);
  assert.equal(ready.phase, 'ready');
  assert.equal(ready.isPrimary, false);
  assert.equal(ready.hasRoot, false);
  assert.equal(server.user(U).otks.get(ready.deviceId).length, 50);
});

test('linking: a malicious server swapping keys makes the codes differ', async () => {
  const server = new FakeServer();
  const { browser: primary, token: primaryToken } = await setUpFirstDevice(server);
  const phone = newBrowser(server, 'Safari on iOS');
  const phoneToken = makeToken(U);
  const waiting = await phone.manager.ensureDevice(phoneToken);

  const attacker = newBrowser(new FakeServer(), 'attacker');
  const evil = await attacker.core.createDevice('x', 'evil');
  server.tamper = (d) => (d.status === 'pending' ? { ...d, identityKey: evil.identityKey, signingKey: evil.signingKey } : d);

  const pending = (await primary.manager.listDevices(primaryToken)).devices.find((d) => d.status === 'pending');
  assert.notEqual(pending.safety, waiting.safety);
});

test('a device without the root key cannot approve', async () => {
  const server = new FakeServer();
  await setUpFirstDevice(server);
  const phone = newBrowser(server, 'phone');
  const phoneToken = makeToken(U);
  await phone.manager.ensureDevice(phoneToken);
  const view = await phone.manager.listDevices(phoneToken);
  assert.equal(view.canApprove, false);
  await assert.rejects(phone.manager.approveDevice(phoneToken, view.devices.find((d) => d.status === 'pending')));
});

test('recovery: lose every device, restore with the recovery code', async () => {
  const server = new FakeServer();
  const { ctx } = await setUpFirstDevice(server);

  const laptop = newBrowser(server, 'Firefox on Linux');
  const token = makeToken(U);
  const waiting = await laptop.manager.ensureDevice(token);

  await assert.rejects(
    laptop.manager.recoverWithCode(token, waiting, 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA'),
    (e) => e instanceof DeviceError && e.type === 'wrong_code'
  );
  assert.equal((await laptop.core.getLocal(U)).hasRoot, false);

  const ready = await laptop.manager.recoverWithCode(token, waiting, ctx.recoveryCode.toLowerCase());
  assert.equal(ready.phase, 'ready');
  assert.equal(ready.hasRoot, true);
  assert.equal(server.user(U).devices.filter((d) => d.status === 'active').length, 2);
});

test('recovery: no backup, or a backup for an older root key', async () => {
  const server = new FakeServer();
  const phone = newBrowser(server, 'phone');
  const token = makeToken(U);
  server.user(U).rootKey = 'x'.repeat(43);
  const waiting = await phone.manager.ensureDevice(token);
  await assert.rejects(phone.manager.recoverWithCode(token, waiting, 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA'),
    (e) => e.type === 'no_backup');
});

test('removed device: next login wipes its keys and starts over as a new device', async () => {
  const server = new FakeServer();
  const { browser: primary, token: primaryToken } = await setUpFirstDevice(server);

  const phone = newBrowser(server, 'phone');
  const phoneToken = makeToken(U);
  const waiting = await phone.manager.ensureDevice(phoneToken);
  await primary.manager.approveDevice(primaryToken, (await primary.manager.listDevices(primaryToken)).devices.find((d) => d.status === 'pending'));
  await phone.manager.checkApproval(phoneToken, waiting);

  await primary.manager.removeDevice(primaryToken, waiting.deviceId);
  await assert.rejects(primary.manager.removeDevice(primaryToken, (await primary.manager.listDevices(primaryToken)).devices.find((d) => d.isPrimary).deviceId),
    (e) => e instanceof ApiError && e.type === 'primary_protected');

  const again = await phone.manager.ensureDevice(makeToken(U));
  assert.equal(again.phase, 'awaiting_approval');
  assert.notEqual(again.deviceId, waiting.deviceId, 'brand-new device, old keys discarded');
});

test('pending device that disappears is reported', async () => {
  const server = new FakeServer();
  await setUpFirstDevice(server);
  const phone = newBrowser(server, 'phone');
  const token = makeToken(U);
  const waiting = await phone.manager.ensureDevice(token);
  server.user(U).devices = server.user(U).devices.filter((d) => d.deviceId !== waiting.deviceId);
  await assert.rejects(phone.manager.checkApproval(token, waiting), (e) => e.type === 'device_removed');
});

test('a session bound to a device whose keys are gone asks the user to sign in again', async () => {
  const server = new FakeServer();
  const { browser, token } = await setUpFirstDevice(server);
  await browser.core.wipe(U);
  await assert.rejects(browser.manager.ensureDevice(token), (e) => e.type === 'session_mismatch');
});

test('concurrent ensureDevice calls for one token share one run (React StrictMode)', async () => {
  const server = new FakeServer();
  const browser = newBrowser(server);
  const token = makeToken(U);
  const [a, b] = await Promise.all([browser.manager.ensureDevice(token), browser.manager.ensureDevice(token)]);
  assert.equal(server.user(U).devices.length, 1);
  assert.equal(a, b);
});

test('rotating the recovery code replaces the backup', async () => {
  const server = new FakeServer();
  const { browser, token, ctx } = await setUpFirstDevice(server);
  const before = server.user(U).backup.blob;
  const code = browser.manager.newRecoveryCode();
  assert.notEqual(code, ctx.recoveryCode);
  await browser.manager.saveRecoveryCode(token, code);
  assert.notEqual(server.user(U).backup.blob, before);

  const other = newBrowser(server);
  const otherToken = makeToken(U);
  const waiting = await other.manager.ensureDevice(otherToken);
  await assert.rejects(other.manager.recoverWithCode(otherToken, waiting, ctx.recoveryCode), (e) => e.type === 'wrong_code');
  assert.equal((await other.manager.recoverWithCode(otherToken, waiting, code)).phase, 'ready');
});

test('top-up refills only when the server pool is low', async () => {
  const server = new FakeServer();
  const { browser, token, ready } = await setUpFirstDevice(server);
  const pool = server.user(U).otks.get(ready.deviceId);
  await browser.manager.topUpKeys(token);
  assert.equal(pool.length, 50, 'nothing uploaded while healthy');
  pool.splice(0, 40);
  await browser.manager.topUpKeys(token);
  assert.equal(server.user(U).otks.get(ready.deviceId).length, 50);
  void safetyCode;
});

test('own root key is pinned as verified on the first device and on a linked device', async () => {
  const server = new FakeServer();
  const { browser, ready } = await setUpFirstDevice(server);
  const pinned = await browser.core.getTrust(U, U.toUpperCase());
  assert.equal(pinned.rootKey, server.user(U).rootKey);
  assert.equal(pinned.verified, true);

  const phone = newBrowser(server, 'phone');
  const phoneToken = makeToken(U);
  const waiting = await phone.manager.ensureDevice(phoneToken);
  const primaryToken = [...server.sessions.keys()].find((t) => server.sessions.get(t).deviceId === ready.deviceId);
  const view = await browser.manager.listDevices(primaryToken);
  await browser.manager.approveDevice(primaryToken, view.devices.find((d) => d.deviceId === waiting.deviceId));
  await phone.manager.checkApproval(phoneToken, waiting);
  const phonePin = await phone.core.getTrust(U, U.toUpperCase());
  assert.equal(phonePin.rootKey, server.user(U).rootKey);
  assert.equal(phonePin.verified, true);
});

test('a server that shows a new device a different root key makes the codes differ', async () => {
  const server = new FakeServer();
  const { browser: primary, token: primaryToken, ready } = await setUpFirstDevice(server);
  server.rootKeyFor = (root, s) => (s.deviceId && s.deviceId !== ready.deviceId ? 'Z'.repeat(43) : root);

  const phone = newBrowser(server, 'phone');
  const waiting = await phone.manager.ensureDevice(makeToken(U));
  const view = await primary.manager.listDevices(primaryToken);
  const pending = view.devices.find((d) => d.status === 'pending');
  assert.notEqual(pending.safety, waiting.safety);
});

test('an honest server gives matching codes even though the root key is part of them', async () => {
  const server = new FakeServer();
  const { browser: primary, token: primaryToken } = await setUpFirstDevice(server);
  const phone = newBrowser(server, 'phone');
  const waiting = await phone.manager.ensureDevice(makeToken(U));
  const pending = (await primary.manager.listDevices(primaryToken)).devices.find((d) => d.status === 'pending');
  assert.equal(pending.safety, waiting.safety);
});

test('a changed account root key is refused at login', async () => {
  const server = new FakeServer();
  const { browser } = await setUpFirstDevice(server);
  server.rootKeyFor = () => 'Z'.repeat(43);
  await assert.rejects(browser.manager.ensureDevice(makeToken(U)), (e) => e instanceof DeviceError && e.type === 'root_key_changed');
});
