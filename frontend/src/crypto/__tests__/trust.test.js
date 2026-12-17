import test from 'node:test';
import assert from 'node:assert/strict';
import { newCore } from './helpers.js';
import { devicePayload } from '../encoding.js';

const U = 'me';

const makePeer = async (peerUserId, deviceIds = ['p1']) => {
  const peer = newCore();
  const { rootKey } = await peer.core.createRoot(peerUserId);
  const devices = [];
  for (const deviceId of deviceIds) {
    const owner = newCore();
    const keys = await owner.core.createDevice(`${peerUserId}-${deviceId}`, deviceId);
    const rootSignature = await peer.core.signWithRoot(
      peerUserId,
      devicePayload(peerUserId, deviceId, keys.identityKey, keys.signingKey)
    );
    devices.push({ deviceId, identityKey: keys.identityKey, signingKey: keys.signingKey, rootSignature });
  }
  return { peer, rootKey, bundle: { userId: peerUserId, rootKey, rootKeyVersion: 1, devices } };
};

test('first sight pins the root key; later sights agree with it', async () => {
  const { core } = newCore();
  const { rootKey, bundle } = await makePeer('bob');
  const first = await core.evaluateBundle(U, 'BOB1', bundle);
  assert.equal(first.status, 'new');
  assert.equal(first.devices.length, 1);
  assert.equal(first.verified, false);

  const pinned = await core.getTrust(U, 'BOB1');
  assert.equal(pinned.rootKey, rootKey);
  assert.equal(pinned.peerUserId, 'bob');
  assert.equal(pinned.pending, null);
  assert.ok(pinned.firstSeenAt);

  assert.equal((await core.evaluateBundle(U, 'BOB1', bundle)).status, 'trusted');
});

test('a different root key is held back as pending and never replaces the pin', async () => {
  const { core } = newCore();
  const real = await makePeer('bob');
  const fake = await makePeer('bob');
  await core.evaluateBundle(U, 'BOB1', real.bundle);

  const changed = await core.evaluateBundle(U, 'BOB1', fake.bundle);
  assert.equal(changed.status, 'changed');
  assert.deepEqual(changed.devices, []);
  const trust = await core.getTrust(U, 'BOB1');
  assert.equal(trust.rootKey, real.rootKey);
  assert.equal(trust.pending.rootKey, fake.rootKey);

  const back = await core.evaluateBundle(U, 'BOB1', real.bundle);
  assert.equal(back.status, 'trusted');
  assert.equal((await core.getTrust(U, 'BOB1')).pending, null);
});

test('the same root key claimed by a different account counts as a change', async () => {
  const { core } = newCore();
  const real = await makePeer('bob');
  await core.evaluateBundle(U, 'BOB1', real.bundle);
  const result = await core.evaluateBundle(U, 'BOB1', { ...real.bundle, userId: 'mallory' });
  assert.equal(result.status, 'changed');
});

test('accepting a change moves the pin, clears verification and remembers the old key', async () => {
  const { core } = newCore();
  const real = await makePeer('bob');
  const next = await makePeer('bob');
  await core.evaluateBundle(U, 'BOB1', real.bundle);
  await core.setVerified(U, 'BOB1', true);
  await core.evaluateBundle(U, 'BOB1', next.bundle);

  const accepted = await core.acceptKeyChange(U, 'BOB1');
  assert.equal(accepted.rootKey, next.rootKey);
  assert.equal(accepted.previousRootKey, real.rootKey);
  assert.equal(accepted.verified, false);
  assert.equal(accepted.pending, null);
  assert.ok(accepted.changedAt);
  assert.equal((await core.evaluateBundle(U, 'BOB1', next.bundle)).status, 'trusted');
  assert.equal((await core.acceptKeyChange(U, 'BOB1')).rootKey, next.rootKey);
});

test('verification can be set and removed, but not while a change is pending', async () => {
  const { core } = newCore();
  const real = await makePeer('bob');
  await assert.rejects(core.setVerified(U, 'BOB1', true), /trust_unavailable/);
  await core.evaluateBundle(U, 'BOB1', real.bundle);

  const verified = await core.setVerified(U, 'BOB1', true);
  assert.equal(verified.verified, true);
  assert.ok(verified.verifiedAt);
  assert.equal((await core.evaluateBundle(U, 'BOB1', real.bundle)).verified, true);
  assert.equal((await core.setVerified(U, 'BOB1', false)).verified, false);

  await core.evaluateBundle(U, 'BOB1', (await makePeer('bob')).bundle);
  await assert.rejects(core.setVerified(U, 'BOB1', true), /trust_unavailable/);
});

test('devices without a valid signature from the pinned root key are rejected', async () => {
  const { core } = newCore();
  const real = await makePeer('bob', ['good', 'tampered', 'unsigned', 'foreign']);
  const foreign = await makePeer('bob', ['foreign']);
  const [good, tampered, unsigned] = real.bundle.devices;
  const bundle = {
    ...real.bundle,
    devices: [
      good,
      { ...tampered, identityKey: foreign.bundle.devices[0].identityKey },
      { ...unsigned, rootSignature: null },
      foreign.bundle.devices[0]
    ]
  };
  const result = await core.evaluateBundle(U, 'BOB1', bundle);
  assert.deepEqual(result.devices.map((d) => d.deviceId), ['good']);
  assert.deepEqual(result.rejected.sort(), ['foreign', 'tampered', 'unsigned']);
});

test('a signature for a different account id does not verify', async () => {
  const { core } = newCore();
  const real = await makePeer('bob');
  const moved = { ...real.bundle, userId: 'bob' };
  const device = { ...moved.devices[0] };
  const other = await makePeer('carol');
  const result = await core.evaluateBundle(U, 'BOB1', { ...moved, devices: [device, other.bundle.devices[0]] });
  assert.deepEqual(result.devices.map((d) => d.deviceId), ['p1']);
});

test('a contact without keys reports no_keys and is never pinned', async () => {
  const { core } = newCore();
  const result = await core.evaluateBundle(U, 'BOB1', { userId: 'bob', rootKey: null, devices: [] });
  assert.equal(result.status, 'no_keys');
  assert.equal(await core.getTrust(U, 'BOB1'), null);
});

test('own account: a server-supplied root key must match the one held on this device', async () => {
  const { core } = newCore();
  const { rootKey } = await core.createRoot(U);
  const mine = { userId: U, rootKey, rootKeyVersion: 1, devices: [] };
  assert.equal((await core.evaluateBundle(U, 'ME1', mine, { self: true })).status, 'new');
  const forged = (await makePeer(U)).bundle;
  assert.equal((await core.evaluateBundle(U, 'ME1', forged, { self: true })).status, 'changed');
});

test('pinTrust overwrites and can mark a key as verified', async () => {
  const { core } = newCore();
  const trust = await core.pinTrust(U, 'ME1', { rootKey: 'R'.repeat(43), rootKeyVersion: 2, peerUserId: U, verified: true });
  assert.equal(trust.verified, true);
  assert.equal((await core.getTrust(U, 'ME1')).rootKeyVersion, 2);
});

test('wiping a user forgets their trust records too', async () => {
  const { core } = newCore();
  await core.evaluateBundle(U, 'BOB1', (await makePeer('bob')).bundle);
  await core.wipe(U);
  assert.equal(await core.getTrust(U, 'BOB1'), null);
});

test('untrusted inbound messages become a labelled placeholder without decrypting', async () => {
  const { core } = newCore();
  await core.createDevice(U, 'x');
  const item = {
    id: 'm1', peerEclipseId: 'P', senderEclipseId: 'P', receiverEclipseId: 'ME1',
    timestamp: '2026-01-01T00:00:00.000Z', senderDeviceId: 'd', kind: 0, body: 'AAAA', untrusted: 'unverified_device'
  };
  const result = await core.receive(U, item);
  assert.equal(result.status, 'undecryptable');
  assert.equal(result.message.reason, 'unverified_device');
});
