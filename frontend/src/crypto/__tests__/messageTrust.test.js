import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeServer, makeRootSigner, newBrowser, onboard } from './helpers.js';
import { devicePayload } from '../encoding.js';
import { MessageError, UNVERIFIED_TEXT } from '../messageManager.js';

const setup = async () => {
  const server = new FakeServer();
  const alice = await onboard(server, 'alice', 'ALICE1', 'Alice laptop');
  const bob = await onboard(server, 'bob', 'BOB1', 'Bob phone');
  return { server, alice, bob };
};

const send = (from, to, text) => from.browser.messages.sendText(from.session, { recipientEclipseId: to.eclipseId, text });
const texts = (list) => list.map((m) => m.content);

const rotateRoot = (server, targetEclipseId, userId, signer) => {
  server.contactHook = (info) =>
    info.contact.eclipseId === targetEclipseId ? { ...info, security: { ...info.security, rootKey: signer.rootKey } } : info;
  server.bundleHook = (bundle, { eclipseId }) => {
    if (eclipseId !== targetEclipseId) return bundle;
    return {
      ...bundle,
      rootKey: signer.rootKey,
      devices: bundle.devices.map((d) => ({
        ...d,
        rootSignature: signer.sign(devicePayload(userId, d.deviceId, d.identityKey, d.signingKey))
      }))
    };
  };
};

test('the first message pins the contact; verifying and unverifying persist', async () => {
  const { alice } = await setup();
  assert.equal((await alice.browser.identity.status(alice.session, 'BOB1')).state, 'unknown');
  await send(alice, { eclipseId: 'BOB1' }, 'hello');
  assert.equal((await alice.browser.identity.status(alice.session, 'BOB1')).state, 'unverified');

  assert.equal((await alice.browser.identity.setVerified(alice.session, 'BOB1', true)).state, 'verified');
  await send(alice, { eclipseId: 'BOB1' }, 'again');
  assert.equal((await alice.browser.identity.status(alice.session, 'BOB1')).state, 'verified');
  assert.equal((await alice.browser.identity.setVerified(alice.session, 'BOB1', false)).state, 'unverified');
});

test('a changed root key blocks sending until the user accepts it', async () => {
  const { server, alice, bob } = await setup();
  await send(alice, bob, 'before');
  const next = makeRootSigner();
  rotateRoot(server, 'BOB1', 'bob', next);

  await assert.rejects(send(alice, bob, 'after the swap'), (e) => e instanceof MessageError && e.type === 'identity_changed');
  assert.equal(server.messages.length, 1);
  assert.equal((await alice.browser.identity.status(alice.session, 'BOB1')).state, 'changed');

  const accepted = await alice.browser.identity.acceptChange(alice.session, 'BOB1');
  assert.equal(accepted.state, 'unverified');
  const sent = await send(alice, bob, 'after accepting');
  assert.equal(sent.text, 'after accepting');
  assert.equal(server.messages.length, 2);
});

test('accepting a change drops an earlier verification', async () => {
  const { server, alice, bob } = await setup();
  await send(alice, bob, 'hi');
  await alice.browser.identity.setVerified(alice.session, 'BOB1', true);
  rotateRoot(server, 'BOB1', 'bob', makeRootSigner());
  await assert.rejects(send(alice, bob, 'x'));
  assert.equal((await alice.browser.identity.acceptChange(alice.session, 'BOB1')).verified, false);
});

test('a device the server invents is never encrypted for, and the send fails closed', async () => {
  const { server, alice, bob } = await setup();
  await send(alice, bob, 'one');
  server.addRogueDevice('bob', { rootSigner: makeRootSigner() });

  await assert.rejects(send(alice, bob, 'two'), (e) => e instanceof MessageError && e.type === 'unverified_device');
  assert.equal(server.messages.length, 1);
  assert.ok(server.messages.every((m) => !m.envelopes.some((e) => e.deviceId === 'rogue-device')));
});

test('a device with a made-up signature is treated the same way', async () => {
  const { server, alice, bob } = await setup();
  server.addRogueDevice('bob');
  await assert.rejects(send(alice, bob, 'x'), (e) => e.type === 'unverified_device');
  assert.equal(server.messages.length, 0);
});

test('a rogue device injected into your own account is not trusted either', async () => {
  const { server, alice, bob } = await setup();
  server.addRogueDevice('alice', { rootSigner: makeRootSigner() });
  await assert.rejects(send(alice, bob, 'x'), (e) => e.type === 'unverified_device');
  assert.equal(server.messages.length, 0);
});

test('a swapped root key for your own account is caught', async () => {
  const { server, alice, bob } = await setup();
  const attacker = makeRootSigner();
  server.bundleHook = (bundle, { eclipseId }) => (eclipseId === 'ALICE1' ? { ...bundle, rootKey: attacker.rootKey } : bundle);
  await assert.rejects(send(alice, bob, 'x'), (e) => e.type === 'identity_changed');
});

test('a prekey message from a device that is not on the sender account is flagged, not decrypted', async () => {
  const { server, alice, bob } = await setup();
  const attacker = newBrowser(server, 'attacker');
  const aliceBundle = await server.api(alice.token).bundle('BOB1', [bob.deviceId]);
  const target = aliceBundle.devices[0];
  const keys = await attacker.core.createDevice('mallory', 'attacker');
  await attacker.core.setDeviceId('mallory', 'rogue-sender');
  const [envelope] = await attacker.core.encryptFor(
    'mallory',
    [{ deviceId: target.deviceId, identityKey: target.identityKey, key: target.oneTimeKey.key }],
    JSON.stringify({ v: 1, type: 'text', text: 'trust me, I am Alice' })
  );
  server.messages.push({
    id: 'forged-1',
    senderEclipseId: 'ALICE1',
    receiverEclipseId: 'BOB1',
    senderDeviceId: 'rogue-sender',
    envelopes: [{ deviceId: bob.deviceId, kind: envelope.kind, body: envelope.body }],
    createdAt: new Date(),
    isSeen: false, seenAt: null, expiresAt: null, isSavedBySender: false, isSavedByReceiver: false
  });
  void keys;

  await bob.browser.messages.syncInbox(bob.session);
  const view = await bob.browser.messages.loadConversation(bob.session, 'ALICE1');
  assert.deepEqual(texts(view), [UNVERIFIED_TEXT]);
  assert.equal(view[0].undecryptable, true);
  assert.equal(server.messages.find((m) => m.id === 'forged-1').envelopes.length, 0);
});

test('a prekey message that uses a real device id with the wrong identity key is flagged', async () => {
  const { server, alice, bob } = await setup();
  const attacker = newBrowser(server, 'attacker');
  const claim = await server.api(alice.token).bundle('BOB1', [bob.deviceId]);
  const target = claim.devices[0];
  await attacker.core.createDevice('mallory', 'attacker');
  await attacker.core.setDeviceId('mallory', alice.deviceId);
  const [envelope] = await attacker.core.encryptFor(
    'mallory',
    [{ deviceId: target.deviceId, identityKey: target.identityKey, key: target.oneTimeKey.key }],
    JSON.stringify({ v: 1, type: 'text', text: 'impersonation' })
  );
  server.messages.push({
    id: 'forged-2',
    senderEclipseId: 'ALICE1',
    receiverEclipseId: 'BOB1',
    senderDeviceId: alice.deviceId,
    envelopes: [{ deviceId: bob.deviceId, kind: envelope.kind, body: envelope.body }],
    createdAt: new Date(),
    isSeen: false, seenAt: null, expiresAt: null, isSavedBySender: false, isSavedByReceiver: false
  });
  await bob.browser.messages.syncInbox(bob.session);
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), [UNVERIFIED_TEXT]);
});

test('messages from a contact whose key changed wait in the inbox until the change is accepted', async () => {
  const { server, alice, bob } = await setup();
  await send(alice, bob, 'first');
  await bob.browser.messages.syncInbox(bob.session);

  await send(alice, bob, 'second');

  const next = makeRootSigner();
  rotateRoot(server, 'ALICE1', 'alice', next);
  assert.equal((await bob.browser.identity.check(bob.session, 'ALICE1')).state, 'changed');
  assert.equal(await bob.browser.messages.syncInbox(bob.session), 0);
  assert.equal(server.messages[1].envelopes.length, 1);
  assert.equal((await bob.browser.identity.status(bob.session, 'ALICE1')).state, 'changed');
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['first']);

  await bob.browser.identity.acceptChange(bob.session, 'ALICE1');
  assert.equal(server.messages[1].envelopes.length, 0);
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['first', 'second']);
});

test('a deferred inbox never loops forever', async () => {
  const { server, alice, bob } = await setup();
  await send(alice, bob, 'first');
  await bob.browser.messages.syncInbox(bob.session);
  await send(alice, bob, 'second');
  rotateRoot(server, 'ALICE1', 'alice', makeRootSigner());
  await bob.browser.identity.check(bob.session, 'ALICE1');
  assert.equal(await bob.browser.messages.syncInbox(bob.session), 0);
  assert.equal(await bob.browser.messages.syncInbox(bob.session), 0);
});

test('both people see the same safety number, and the pending number is shown on a change', async () => {
  const { server, alice, bob } = await setup();
  const aliceView = await alice.browser.identity.contactInfo(alice.session, 'BOB1');
  const bobView = await bob.browser.identity.contactInfo(bob.session, 'ALICE1');
  assert.match(aliceView.safetyNumber, /^\d{5}( \d{5}){11}$/);
  assert.equal(aliceView.safetyNumber, bobView.safetyNumber);
  assert.equal(aliceView.trust.state, 'unverified');
  assert.equal(aliceView.contact.eclipseId, 'BOB1');
  assert.equal(aliceView.connection.status, 'accepted');
  assert.deepEqual(aliceView.devices, { theirs: 1, yours: 1 });

  const next = makeRootSigner();
  server.contactHook = (info) => (info.contact.eclipseId === 'BOB1' ? { ...info, security: { ...info.security, rootKey: next.rootKey } } : info);
  const changed = await alice.browser.identity.contactInfo(alice.session, 'BOB1');
  assert.equal(changed.trust.state, 'changed');
  assert.equal(changed.safetyNumber, aliceView.safetyNumber);
  assert.match(changed.pendingSafetyNumber, /^\d{5}( \d{5}){11}$/);
  assert.notEqual(changed.pendingSafetyNumber, aliceView.safetyNumber);
});

test('a contact who has not set up secure messaging reports as unavailable', async () => {
  const { server, alice } = await setup();
  server.byEclipse.set('CAROL1', 'carol');
  const view = await alice.browser.identity.check(alice.session, 'CAROL1');
  assert.equal(view.state, 'unavailable');
});

test('own devices still work end to end with verification switched on', async () => {
  const { server, alice, bob } = await setup();
  const tablet = await (await import('./helpers.js')).linkDevice(server, alice, 'Alice tablet');
  await send(alice, bob, 'to all');
  await tablet.browser.messages.syncInbox(tablet.session);
  await bob.browser.messages.syncInbox(bob.session);
  assert.deepEqual(texts(await tablet.browser.messages.loadConversation(tablet.session, 'BOB1')), ['to all']);
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['to all']);
});
