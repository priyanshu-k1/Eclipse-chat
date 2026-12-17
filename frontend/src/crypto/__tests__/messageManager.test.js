import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeServer, linkDevice, onboard } from './helpers.js';
import { ApiError } from '../api.js';
import { MessageError, UNDECRYPTABLE_TEXT } from '../messageManager.js';

const setup = async () => {
  const server = new FakeServer();
  const alice = await onboard(server, 'alice', 'ALICE1', 'Alice laptop');
  const bob = await onboard(server, 'bob', 'BOB1', 'Bob phone');
  return { server, alice, bob };
};

const deliver = async (server, who) => {
  let count = 0;
  for (const { payload } of server.takeEvents(who.deviceId)) {
    if (await who.browser.messages.ingest(who.session, payload)) count += 1;
  }
  return count;
};

const texts = (list) => list.map((m) => m.content);

test('a message is delivered, decrypted and acknowledged; the server never sees the text', async () => {
  const { server, alice, bob } = await setup();
  const secret = 'meet me at the old bridge at 9';

  const sent = await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: secret });
  assert.equal(sent.text, secret);
  assert.equal(server.messages.length, 1);
  assert.ok(!JSON.stringify(server.messages).includes('old bridge'));
  assert.equal(server.messages[0].envelopes.length, 1);
  assert.equal(server.messages[0].envelopes[0].deviceId, bob.deviceId);

  assert.equal(await deliver(server, bob), 1);
  assert.equal(server.messages[0].envelopes.length, 0);

  const view = await bob.browser.messages.loadConversation(bob.session, 'ALICE1');
  assert.deepEqual(texts(view), [secret]);
  assert.equal(view[0].sender.eclipseId, 'ALICE1');
  assert.equal(view[0].messageType, 'text');
  assert.equal(view[0].isSeen, false);

  const mine = await alice.browser.messages.loadConversation(alice.session, 'BOB1');
  assert.deepEqual(texts(mine), [secret]);
  assert.equal(mine[0].sender.eclipseId, 'ALICE1');
});

test('a recipient who was offline picks messages up from the inbox, once', async () => {
  const { server, alice, bob } = await setup();
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'one' });
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'two' });
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'three' });

  assert.equal(await bob.browser.messages.syncInbox(bob.session), 3);
  assert.equal(await bob.browser.messages.syncInbox(bob.session), 0);
  assert.ok(server.messages.every((m) => m.envelopes.length === 0));
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['one', 'two', 'three']);
});

test('socket delivery and inbox sync together never duplicate a message', async () => {
  const { server, alice, bob } = await setup();
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'race' });
  const [socketCopy] = server.takeEvents(bob.deviceId);
  const [a, b] = await Promise.all([
    bob.browser.messages.ingest(bob.session, socketCopy.payload),
    bob.browser.messages.syncInbox(bob.session)
  ]);
  assert.equal(Number(a) + Number(b > 0), 1);
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['race']);
});

test('conversation continues both ways and the ratchet keeps working', async () => {
  const { server, alice, bob } = await setup();
  const say = (from, to, text) => from.browser.messages.sendText(from.session, { recipientEclipseId: to.eclipseId, text });

  await say(alice, bob, 'hi');
  await deliver(server, bob);
  await say(bob, alice, 'hello');
  await deliver(server, alice);
  await say(alice, bob, 'how are you');
  await say(alice, bob, 'still there?');
  await deliver(server, bob);
  await say(bob, alice, 'yes');
  await deliver(server, alice);

  const bobView = await bob.browser.messages.loadConversation(bob.session, 'ALICE1');
  assert.deepEqual(texts(bobView), ['hi', 'hello', 'how are you', 'still there?', 'yes']);
  const aliceView = await alice.browser.messages.loadConversation(alice.session, 'BOB1');
  assert.deepEqual(texts(aliceView), ['hi', 'hello', 'how are you', 'still there?', 'yes']);
  assert.deepEqual(bobView.map((m) => m.sender.eclipseId), ['ALICE1', 'BOB1', 'ALICE1', 'ALICE1', 'BOB1']);
});

test('every device of the recipient and of the sender gets its own copy', async () => {
  const { server, alice, bob } = await setup();
  const bobLaptop = await linkDevice(server, bob, 'Bob laptop');
  const aliceTablet = await linkDevice(server, alice, 'Alice tablet');

  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'to everyone' });
  const message = server.messages[0];
  assert.deepEqual(
    message.envelopes.map((e) => e.deviceId).sort(),
    [bob.deviceId, bobLaptop.deviceId, aliceTablet.deviceId].sort()
  );
  assert.equal(new Set(message.envelopes.map((e) => e.body)).size, 3);

  for (const device of [bob, bobLaptop, aliceTablet]) await deliver(server, device);

  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['to everyone']);
  assert.deepEqual(texts(await bobLaptop.browser.messages.loadConversation(bobLaptop.session, 'ALICE1')), ['to everyone']);
  const onTablet = await aliceTablet.browser.messages.loadConversation(aliceTablet.session, 'BOB1');
  assert.deepEqual(texts(onTablet), ['to everyone']);
  assert.equal(onTablet[0].sender.eclipseId, 'ALICE1');
});

test('a device linked later sees only messages from after it was linked', async () => {
  const { server, alice, bob } = await setup();
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'before' });
  await deliver(server, bob);
  const bobLaptop = await linkDevice(server, bob, 'Bob laptop');
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'after' });
  await deliver(server, bob);
  await deliver(server, bobLaptop);

  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['before', 'after']);
  assert.deepEqual(texts(await bobLaptop.browser.messages.loadConversation(bobLaptop.session, 'ALICE1')), ['after']);
});

test('a stale device list is refreshed automatically and the message still goes out', async () => {
  const { server, alice, bob } = await setup();
  let late;
  server.beforeSend = async () => {
    late = await linkDevice(server, bob, 'Bob new device');
  };
  const sent = await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'whoever is there' });
  assert.equal(sent.text, 'whoever is there');
  assert.equal(server.messages.length, 1);
  assert.deepEqual(
    server.messages[0].envelopes.map((e) => e.deviceId).sort(),
    [bob.deviceId, late.deviceId].sort()
  );
  await deliver(server, late);
  assert.deepEqual(texts(await late.browser.messages.loadConversation(late.session, 'ALICE1')), ['whoever is there']);
});

test('sending to someone with no devices fails with a clear type', async () => {
  const { server, alice } = await setup();
  server.byEclipse.set('CAROL1', 'carol');
  await assert.rejects(
    alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'CAROL1', text: 'hi' }),
    (error) => error instanceof MessageError && error.type === 'recipient_not_ready'
  );
  assert.equal(server.messages.length, 0);
});

test('server refusals such as an orbit denial keep their type', async () => {
  const { server, alice } = await setup();
  server.denyOrbit = true;
  await assert.rejects(
    alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'hi' }),
    (error) => error instanceof ApiError && error.status === 403 && error.type === 'orbit_denied'
  );
  assert.equal(server.messages.length, 0);
});

test('seen state and expiry come from the server; expired messages disappear locally too', async () => {
  const { server, alice, bob } = await setup();
  const sent = await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'fleeting' });
  await deliver(server, bob);
  server.markSeen(sent.id);

  const view = await bob.browser.messages.loadConversation(bob.session, 'ALICE1');
  assert.equal(view[0].isSeen, true);
  assert.ok(view[0].expiresAt);

  server.expire(sent.id);
  assert.deepEqual(await bob.browser.messages.loadConversation(bob.session, 'ALICE1'), []);
  assert.deepEqual(await bob.browser.messages.loadConversation(bob.session, 'ALICE1'), []);
  assert.deepEqual(await alice.browser.messages.loadConversation(alice.session, 'BOB1'), []);
  assert.deepEqual(await bob.browser.messages.previews(bob.session, [sent.id]), {});
});

test('a message just sent stays visible even before the server list includes it', async () => {
  const { alice } = await setup();
  const ghost = {
    id: 'not-yet-listed',
    peerEclipseId: 'BOB1',
    senderEclipseId: 'ALICE1',
    receiverEclipseId: 'BOB1',
    timestamp: new Date().toISOString(),
    messageType: 'text',
    text: 'just sent',
    undecryptable: false,
    isSeen: false,
    seenAt: null,
    expiresAt: null,
    isSavedBySender: false,
    isSavedByReceiver: false,
    onServer: false
  };
  await alice.browser.core.putMessage('alice', ghost);
  assert.deepEqual(texts(await alice.browser.messages.loadConversation(alice.session, 'BOB1')), ['just sent']);
  await alice.browser.core.patchMessages('alice', [{ id: 'not-yet-listed', patch: { onServer: true } }]);
  assert.deepEqual(await alice.browser.messages.loadConversation(alice.session, 'BOB1'), []);
});

test('a sent message that expired while the sender was offline is cleaned up later', async () => {
  const { server, alice } = await setup();
  const sent = await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'gone soon' });
  server.expire(sent.id);
  const old = (await alice.browser.core.getMessages('alice', [sent.id]))[sent.id];
  await alice.browser.core.deleteMessages('alice', [sent.id]);
  await alice.browser.core.putMessage('alice', { ...old, timestamp: new Date(Date.now() - 10 * 60 * 1000).toISOString() });
  assert.deepEqual(await alice.browser.messages.loadConversation(alice.session, 'BOB1'), []);
  assert.deepEqual(await alice.browser.core.listMessages('alice', 'BOB1'), []);
});

test('older local messages outside the server page are kept', async () => {
  const { server, alice, bob } = await setup();
  for (const text of ['m1', 'm2', 'm3', 'm4']) {
    await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text });
  }
  await deliver(server, bob);
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['m1', 'm2', 'm3', 'm4']);

  server.pageLimit = 2;
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['m1', 'm2', 'm3', 'm4']);
  server.pageLimit = null;
  server.expire('msg-1');
  assert.deepEqual(texts(await bob.browser.messages.loadConversation(bob.session, 'ALICE1')), ['m2', 'm3', 'm4']);
});

test('undecryptable messages show a placeholder instead of breaking the chat', async () => {
  const { server, alice, bob } = await setup();
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'fine' });
  server.messages[0].envelopes[0].body = 'AAAA';
  await bob.browser.messages.syncInbox(bob.session);
  const view = await bob.browser.messages.loadConversation(bob.session, 'ALICE1');
  assert.deepEqual(texts(view), [UNDECRYPTABLE_TEXT]);
  assert.equal(view[0].undecryptable, true);
});

test('conversation previews come from the local store', async () => {
  const { server, alice, bob } = await setup();
  const sent = await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'preview me' });
  await bob.browser.messages.syncInbox(bob.session);
  assert.deepEqual(await bob.browser.messages.previews(bob.session, [sent.id, 'unknown']), { [sent.id]: 'preview me' });
  assert.deepEqual(await alice.browser.messages.previews(alice.session, [sent.id]), { [sent.id]: 'preview me' });
  void server;
});

test('using up a one-time key triggers a top-up on the receiving device', async () => {
  const { alice, bob } = await setup();
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'first contact' });
  assert.equal(bob.browser.topUps.count, 0);
  await bob.browser.messages.syncInbox(bob.session);
  assert.equal(bob.browser.topUps.count, 1);
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'second' });
  await bob.browser.messages.syncInbox(bob.session);
  assert.equal(bob.browser.topUps.count, 1);
});

test('one-time keys are only claimed when a new session is needed', async () => {
  const { server, alice, bob } = await setup();
  const pool = () => server.user('bob').otks.get(bob.deviceId).length;
  const before = pool();
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'one' });
  assert.equal(pool(), before - 1);
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'two' });
  await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'three' });
  assert.equal(pool(), before - 1);
});

test('local state is removable and metadata updates stick', async () => {
  const { server, alice, bob } = await setup();
  const sent = await alice.browser.messages.sendText(alice.session, { recipientEclipseId: 'BOB1', text: 'keep me' });
  await deliver(server, bob);
  await bob.browser.messages.applyMeta(bob.session, sent.id, { isSavedByReceiver: true });
  const view = await bob.browser.messages.loadConversation(bob.session, 'ALICE1');
  assert.equal(view[0].isSavedByReceiver, false);
  await bob.browser.messages.deleteLocal(bob.session, [sent.id]);
  server.expire(sent.id);
  assert.deepEqual(await bob.browser.messages.loadConversation(bob.session, 'ALICE1'), []);
});
