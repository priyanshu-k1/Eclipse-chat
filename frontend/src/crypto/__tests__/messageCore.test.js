import test from 'node:test';
import assert from 'node:assert/strict';
import { newCore } from './helpers.js';

let counter = 0;

const makeDevice = async (deviceId, store) => {
  const { core, store: used } = newCore(store);
  const userId = `user-${deviceId}`;
  const keys = await core.createDevice(userId, deviceId);
  await core.setDeviceId(userId, deviceId);
  const prepared = await core.prepareKeys(userId, { target: 5, serverCount: 0 });
  await core.markKeysPublished(userId);
  return { core, store: used, userId, deviceId, keys, prepared, nextKey: () => prepared.oneTimeKeys.shift() };
};

const targetFor = (device, { withKey = true } = {}) => ({
  deviceId: device.deviceId,
  identityKey: device.keys.identityKey,
  key: withKey ? device.nextKey().key : null
});

const payload = (text) => JSON.stringify({ v: 1, type: 'text', text });

const item = (from, to, envelope, id) => {
  counter += 1;
  return {
    id: id || `m${counter}`,
    peerEclipseId: 'PEER',
    senderEclipseId: 'SENDER',
    receiverEclipseId: 'RECEIVER',
    timestamp: new Date(1700000000000 + counter * 1000).toISOString(),
    senderDeviceId: from.deviceId,
    kind: envelope.kind,
    body: envelope.body
  };
};

test('first message sets up a session, replies and follow-ups use the ratchet', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');

  const [first] = await alice.core.encryptFor(alice.userId, [targetFor(bob)], payload('hello bob'));
  assert.equal(first.kind, 0);
  assert.equal(first.deviceId, 'bob');

  const got = await bob.core.receive(bob.userId, item(alice, bob, first));
  assert.equal(got.status, 'ok');
  assert.equal(got.consumed, true);
  assert.equal(got.message.text, 'hello bob');

  const [reply] = await bob.core.encryptFor(bob.userId, [targetFor(alice, { withKey: false })], payload('hi alice'));
  assert.equal(reply.kind, 1);
  const back = await alice.core.receive(alice.userId, item(bob, alice, reply));
  assert.equal(back.status, 'ok');
  assert.equal(back.consumed, false);
  assert.equal(back.message.text, 'hi alice');

  const [again] = await alice.core.encryptFor(alice.userId, [targetFor(bob, { withKey: false })], payload('thanks'));
  assert.equal(again.kind, 1);
  assert.equal((await bob.core.receive(bob.userId, item(alice, bob, again))).message.text, 'thanks');
});

test('several messages sent before any reply all decrypt, in any order', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  const bobTarget = { ...targetFor(bob) };
  const noKey = { ...bobTarget, key: null };

  const e1 = (await alice.core.encryptFor(alice.userId, [bobTarget], payload('one')))[0];
  const e2 = (await alice.core.encryptFor(alice.userId, [noKey], payload('two')))[0];
  const e3 = (await alice.core.encryptFor(alice.userId, [noKey], payload('three')))[0];
  assert.deepEqual([e1.kind, e2.kind, e3.kind], [0, 0, 0]);

  const r2 = await bob.core.receive(bob.userId, item(alice, bob, e2));
  const r3 = await bob.core.receive(bob.userId, item(alice, bob, e3));
  const r1 = await bob.core.receive(bob.userId, item(alice, bob, e1));
  assert.deepEqual([r2.message.text, r3.message.text, r1.message.text], ['two', 'three', 'one']);
  assert.deepEqual([r2.status, r3.status, r1.status], ['ok', 'ok', 'ok']);
  assert.equal((await bob.core.listMessages(bob.userId, 'PEER')).length, 3);
});

test('a message delivered twice is stored once', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  const [e] = await alice.core.encryptFor(alice.userId, [targetFor(bob)], payload('once'));
  const it = item(alice, bob, e, 'fixed-id');
  assert.equal((await bob.core.receive(bob.userId, it)).status, 'ok');
  assert.equal((await bob.core.receive(bob.userId, it)).status, 'duplicate');
  assert.equal((await bob.core.listMessages(bob.userId, 'PEER')).length, 1);
});

test('concurrent deliveries are processed one at a time', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  const bobTarget = targetFor(bob);
  const envs = [];
  envs.push((await alice.core.encryptFor(alice.userId, [bobTarget], payload('a')))[0]);
  envs.push((await alice.core.encryptFor(alice.userId, [{ ...bobTarget, key: null }], payload('b')))[0]);
  envs.push((await alice.core.encryptFor(alice.userId, [{ ...bobTarget, key: null }], payload('c')))[0]);
  const results = await Promise.all(envs.map((e) => bob.core.receive(bob.userId, item(alice, bob, e))));
  assert.deepEqual(results.map((r) => r.message.text), ['a', 'b', 'c']);
});

test('state survives a reload (new core over the same store)', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  const [e1] = await alice.core.encryptFor(alice.userId, [targetFor(bob)], payload('before reload'));
  await bob.core.receive(bob.userId, item(alice, bob, e1));

  const reloaded = (await import('./helpers.js')).newCore(bob.store);
  const [e2] = await alice.core.encryptFor(alice.userId, [targetFor(bob, { withKey: false })], payload('after reload'));
  const got = await reloaded.core.receive(bob.userId, item(alice, bob, e2));
  assert.equal(got.message.text, 'after reload');
});

test('undecryptable messages become a stored placeholder and never throw', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  const garbage = await bob.core.receive(bob.userId, item(alice, bob, { kind: 0, body: 'AAAA' }));
  assert.equal(garbage.status, 'undecryptable');
  assert.equal(garbage.message.undecryptable, true);
  assert.equal(garbage.message.text, '');

  const noSession = await bob.core.receive(bob.userId, item(alice, bob, { kind: 1, body: 'AAAA' }));
  assert.equal(noSession.status, 'undecryptable');

  const [e] = await alice.core.encryptFor(alice.userId, [targetFor(bob)], 'not json at all');
  const bad = await bob.core.receive(bob.userId, item(alice, bob, e));
  assert.equal(bad.status, 'undecryptable');
});

test('encrypting needs a session or a prekey, and refuses a changed identity', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  await assert.rejects(alice.core.encryptFor(alice.userId, [targetFor(bob, { withKey: false })], payload('x')), /no_prekey:bob/);

  await alice.core.encryptFor(alice.userId, [targetFor(bob)], payload('x'));
  const impostor = await makeDevice('bob-impostor');
  await assert.rejects(
    alice.core.encryptFor(alice.userId, [{ deviceId: 'bob', identityKey: impostor.keys.identityKey, key: null }], payload('y')),
    /identity_changed/
  );
});

test('a prekey message that claims a known device with a different identity is rejected', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  const mallory = await makeDevice('mallory');

  const [real] = await alice.core.encryptFor(alice.userId, [targetFor(bob)], payload('real'));
  await bob.core.receive(bob.userId, item(alice, bob, real));

  const [forged] = await mallory.core.encryptFor(mallory.userId, [targetFor(bob)], payload('forged'));
  const spoof = await bob.core.receive(bob.userId, { ...item(alice, bob, forged), senderDeviceId: 'alice' });
  assert.equal(spoof.status, 'undecryptable');
  assert.equal(spoof.consumed, false);
});

test('fallback keys can start sessions for several senders', async () => {
  const bob = await makeDevice('bob');
  const a = await makeDevice('alice');
  const c = await makeDevice('carol');
  const fallback = bob.prepared.fallbackKey.key;
  const target = { deviceId: 'bob', identityKey: bob.keys.identityKey, key: fallback };
  const [ea] = await a.core.encryptFor(a.userId, [target], payload('from alice'));
  const [ec] = await c.core.encryptFor(c.userId, [target], payload('from carol'));
  assert.equal((await bob.core.receive(bob.userId, item(a, bob, ea))).message.text, 'from alice');
  assert.equal((await bob.core.receive(bob.userId, item(c, bob, ec))).message.text, 'from carol');
});

test('one message is encrypted separately for every device', async () => {
  const alice = await makeDevice('alice');
  const phone = await makeDevice('bob-phone');
  const laptop = await makeDevice('bob-laptop');
  const envelopes = await alice.core.encryptFor(alice.userId, [targetFor(phone), targetFor(laptop)], payload('both'));
  assert.deepEqual(envelopes.map((e) => e.deviceId), ['bob-phone', 'bob-laptop']);
  assert.notEqual(envelopes[0].body, envelopes[1].body);
  assert.equal((await phone.core.receive(phone.userId, item(alice, phone, envelopes[0]))).message.text, 'both');
  assert.equal((await laptop.core.receive(laptop.userId, item(alice, laptop, envelopes[1]))).message.text, 'both');
  const wrong = await phone.core.receive(phone.userId, item(alice, phone, envelopes[1], 'cross'));
  assert.equal(wrong.status, 'undecryptable');
});

test('sessionsFor reports which devices already have a session', async () => {
  const alice = await makeDevice('alice');
  const bob = await makeDevice('bob');
  assert.deepEqual(await alice.core.sessionsFor(alice.userId, ['bob', 'carol']), []);
  await alice.core.encryptFor(alice.userId, [targetFor(bob)], payload('x'));
  assert.deepEqual(await alice.core.sessionsFor(alice.userId, ['bob', 'carol']), ['bob']);
});

test('local message store: order, lookup, patch, delete, expiry, isolation, wipe', async () => {
  const { core } = newCore();
  const U = 'u1';
  const base = { senderEclipseId: 'A', receiverEclipseId: 'B', messageType: 'text', undecryptable: false, isSeen: false, seenAt: null, expiresAt: null, isSavedBySender: false, isSavedByReceiver: false, onServer: false };
  await core.putMessage(U, { ...base, id: 'm2', peerEclipseId: 'P1', timestamp: '2026-01-01T00:00:02.000Z', text: 'second' });
  await core.putMessage(U, { ...base, id: 'm1', peerEclipseId: 'P1', timestamp: '2026-01-01T00:00:01.000Z', text: 'first' });
  await core.putMessage(U, { ...base, id: 'm3', peerEclipseId: 'P2', timestamp: '2026-01-01T00:00:03.000Z', text: 'other peer' });
  await core.putMessage('u2', { ...base, id: 'm9', peerEclipseId: 'P1', timestamp: '2026-01-01T00:00:09.000Z', text: 'other user' });

  assert.deepEqual((await core.listMessages(U, 'P1')).map((m) => m.text), ['first', 'second']);
  assert.deepEqual((await core.listMessages(U, 'P2')).map((m) => m.text), ['other peer']);
  assert.deepEqual(Object.keys(await core.getMessages(U, ['m1', 'm3', 'nope'])).sort(), ['m1', 'm3']);

  await core.patchMessages(U, [{ id: 'm1', patch: { isSeen: true, expiresAt: '2026-01-01T00:05:00.000Z' } }, { id: 'ghost', patch: { isSeen: true } }]);
  const patched = (await core.getMessages(U, ['m1'])).m1;
  assert.equal(patched.isSeen, true);
  assert.equal(patched.text, 'first');

  assert.deepEqual(await core.purgeExpired(U, '2026-01-01T00:04:00.000Z'), []);
  assert.deepEqual(await core.purgeExpired(U, '2026-01-01T00:05:00.000Z'), ['m1']);
  assert.deepEqual((await core.listMessages(U, 'P1')).map((m) => m.id), ['m2']);

  await core.deleteMessages(U, ['m2']);
  assert.deepEqual(await core.listMessages(U, 'P1'), []);
  assert.deepEqual(await core.getMessages(U, ['m2']), {});

  await core.wipe(U);
  assert.deepEqual(await core.listMessages(U, 'P2'), []);
  assert.equal((await core.listMessages('u2', 'P1')).length, 1);
});
