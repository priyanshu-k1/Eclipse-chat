import { ApiError } from './api.js';
import { parseToken } from './deviceManager.js';

export const UNDECRYPTABLE_TEXT = "Couldn't decrypt this message.";
export const UNVERIFIED_TEXT = "Couldn't verify the sender of this message.";

const placeholderFor = (record) => (record.reason === 'unverified_device' ? UNVERIFIED_TEXT : UNDECRYPTABLE_TEXT);
const UNLISTED_GRACE_MS = 2 * 60 * 1000;
export const CAPTURE_NOTICE_TYPE = 'capture_notice';
export const CAPTURE_NOTICE_TEXT = 'Screen capture attempt detected';

export class MessageError extends Error {
  constructor(type, message) {
    super(message || type);
    this.name = 'MessageError';
    this.type = type;
  }
}

const iso = (value) => new Date(value).toISOString();

const metaFrom = (server) => ({
  isSeen: Boolean(server.isSeen),
  seenAt: server.seenAt ? iso(server.seenAt) : null,
  expiresAt: server.expiresAt ? iso(server.expiresAt) : null,
  isSavedBySender: Boolean(server.isSavedBySender),
  isSavedByReceiver: Boolean(server.isSavedByReceiver)
});

const metaOf = (local) => ({
  isSeen: local.isSeen,
  seenAt: local.seenAt,
  expiresAt: local.expiresAt,
  isSavedBySender: local.isSavedBySender,
  isSavedByReceiver: local.isSavedByReceiver
});

const toView = (local, server, meta) => ({
  id: local.id,
  content: local.undecryptable ? placeholderFor(local) : local.text,
  sender: server?.sender || { eclipseId: local.senderEclipseId },
  receiver: server?.receiver || { eclipseId: local.receiverEclipseId },
  timestamp: local.timestamp,
  messageType: local.messageType,
  fileMetadata: null,
  downloadStatus: null,
  undecryptable: local.undecryptable,
  ...(local.replyTo ? { replyTo: local.replyTo } : {}),
  ...meta
});

const pickKey = (device) => device?.oneTimeKey?.key || device?.fallbackKey?.key || null;

export const createMessageManager = ({ crypto, apiFor, topUpKeys = async () => {}, now = () => Date.now() }) => {
  let syncing = null;

  const context = (token) => {
    const { userId, eclipseId } = parseToken(token);
    return { userId, eclipseId, api: apiFor(token) };
  };

  const toItem = (m, myEclipseId) => {
    const senderEclipseId = m.senderEclipseId;
    const receiverEclipseId = m.receiverEclipseId;
    return {
      id: String(m.id),
      peerEclipseId: senderEclipseId === myEclipseId ? receiverEclipseId : senderEclipseId,
      senderEclipseId,
      receiverEclipseId,
      timestamp: iso(m.timestamp),
      senderDeviceId: m.senderDeviceId,
      kind: m.envelope.kind,
      body: m.envelope.body
    };
  };

  const refillAfter = async (token, consumed) => {
    if (consumed) await topUpKeys(token).catch(() => {});
  };

  const screen = async (userId, myEclipseId, api, item) => {
    const trust = await crypto.getTrust(userId, item.senderEclipseId);
    if (trust?.pending) return { action: 'defer' };
    if (item.kind !== 0) return { action: 'process', item };

    const have = await crypto.sessionsFor(userId, [item.senderDeviceId]);
    if (have.length) return { action: 'process', item };

    let bundle;
    try {
      bundle = await api.bundle(item.senderEclipseId);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return { action: 'process', item: { ...item, untrusted: 'unverified_device' } };
      }
      throw error;
    }
    const evaluation = await crypto.evaluateBundle(userId, item.senderEclipseId, bundle, {
      self: item.senderEclipseId === myEclipseId
    });
    if (evaluation.status === 'changed') return { action: 'defer' };

    const device = evaluation.devices.find((d) => d.deviceId === item.senderDeviceId);
    if (!device) return { action: 'process', item: { ...item, untrusted: 'unverified_device' } };
    return { action: 'process', item: { ...item, expectedIdentityKey: device.identityKey } };
  };

  const runSync = async (token) => {
    const { userId, eclipseId, api } = context(token);
    let fresh = 0;
    let consumed = false;

    for (let page = 0; page < 20; page += 1) {
      const { messages, hasMore } = await api.inbox();
      if (!messages.length) break;

      const ids = [];
      for (const m of messages) {
        const verdict = await screen(userId, eclipseId, api, toItem(m, eclipseId));
        if (verdict.action === 'defer') continue;
        const result = await crypto.receive(userId, verdict.item);
        if (result.status !== 'duplicate') fresh += 1;
        if (result.consumed) consumed = true;
        ids.push(String(m.id));
      }
      if (ids.length) await api.ack(ids);
      if (!ids.length || !hasMore) break;
    }

    await refillAfter(token, consumed);
    return fresh;
  };

  const syncInbox = (session) => {
    if (syncing) return syncing;
    syncing = runSync(session.token).finally(() => {
      syncing = null;
    });
    return syncing;
  };

  const ingest = async (session, payload) => {
    const { userId, eclipseId, api } = context(session.token);
    const item = toItem(
      {
        id: payload.id,
        senderEclipseId: payload.sender?.eclipseId,
        receiverEclipseId: payload.receiver?.eclipseId,
        timestamp: payload.timestamp,
        senderDeviceId: payload.senderDeviceId,
        envelope: payload.envelope
      },
      eclipseId
    );
    const verdict = await screen(userId, eclipseId, api, item);
    if (verdict.action === 'defer') return false;
    const result = await crypto.receive(userId, verdict.item);
    await api.ack([String(payload.id)]).catch(() => {});
    await refillAfter(session.token, result.consumed);
    return result.status !== 'duplicate';
  };

  const refreshContact = async (session, peerEclipseId) => {
    const { userId, eclipseId, api } = context(session.token);
    await syncInbox(session).catch(() => 0);
    const bundle = await api.bundle(peerEclipseId);
    const evaluation = await crypto.evaluateBundle(userId, peerEclipseId, bundle, {
      self: peerEclipseId === eclipseId
    });
    if (evaluation.status !== 'changed' && evaluation.status !== 'no_keys') {
      await crypto.pruneSessions(
        userId,
        peerEclipseId,
        evaluation.devices.map((d) => d.deviceId)
      );
    }
    return evaluation.status;
  };

  const resolveTargets = async (session, api, recipientEclipseId, myEclipseId) => {
    const [theirs, mine] = await Promise.all([api.bundle(recipientEclipseId), api.bundle(myEclipseId)]);
    const theirCheck = await crypto.evaluateBundle(session.userId, recipientEclipseId, theirs);
    const myCheck = await crypto.evaluateBundle(session.userId, myEclipseId, mine, { self: true });

    if (theirCheck.status === 'changed' || myCheck.status === 'changed') {
      throw new MessageError('identity_changed', "A security code changed, so the message was not sent. Review it first.");
    }
    if (theirCheck.status === 'no_keys' || !theirs.devices.length) {
      throw new MessageError('recipient_not_ready', 'This person has not set up secure messaging yet.');
    }
    if (!theirCheck.devices.length) {
      throw new MessageError('unverified_device', "None of this person's devices could be verified.");
    }

    const owners = [
      { eclipseId: recipientEclipseId, devices: theirCheck.devices },
      { eclipseId: myEclipseId, devices: myCheck.devices }
    ];
    const rejected = [...theirCheck.rejected, ...myCheck.rejected];
    const devices = new Map();
    for (const owner of owners) {
      for (const device of owner.devices) {
        if (device.deviceId !== session.deviceId && !devices.has(device.deviceId)) {
          devices.set(device.deviceId, { ...device, owner: owner.eclipseId });
        }
      }
    }

    const have = new Set(await crypto.sessionsFor(session.userId, [...devices.keys()]));
    const needed = [...devices.values()].filter((d) => !have.has(d.deviceId));

    const claimed = new Map();
    for (const owner of owners) {
      const ids = needed.filter((d) => d.owner === owner.eclipseId).map((d) => d.deviceId);
      if (!ids.length) continue;
      const result = await api.bundle(owner.eclipseId, ids);
      for (const device of result.devices) claimed.set(device.deviceId, device);
    }

    const targets = [...devices.values()].map((device) => ({
      deviceId: device.deviceId,
      identityKey: device.identityKey,
      owner: device.owner,
      key: have.has(device.deviceId) ? null : pickKey(claimed.get(device.deviceId))
    }));
    return { targets, rejected };
  };

  const explain = (error) => {
    const message = String(error?.message || '');
    if (message.startsWith('no_prekey')) {
      return new MessageError('device_unreachable', "Couldn't reach one of the recipient's devices. Try again in a moment.");
    }
    if (message === 'identity_changed') {
      return new MessageError('identity_changed', "This contact's security keys changed, so the message was not sent.");
    }
    return error;
  };

  const deliver = async (session, recipientEclipseId, plaintext, post) => {
    const { userId, eclipseId, api } = context(session.token);
    const scoped = { ...session, userId };

    let rejected;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let envelopes;
      try {
        const resolved = await resolveTargets(scoped, api, recipientEclipseId, eclipseId);
        rejected = resolved.rejected;
        envelopes = await crypto.encryptFor(userId, resolved.targets, plaintext);
      } catch (error) {
        throw explain(error);
      }

      try {
        return await post(api, envelopes);
      } catch (error) {
        const stale = error instanceof ApiError && error.type === 'device_list_changed';
        if (stale && attempt === 2 && rejected?.length) {
          throw new MessageError(
            'unverified_device',
            "Some devices on this chat couldn't be verified, so the message was not sent."
          );
        }
        if (!stale || attempt === 2) throw error;
      }
    }
    return null;
  };

  const sendPayload = async (session, recipientEclipseId, { type, text, replyTo }) => {
    const { userId, eclipseId } = context(session.token);
    const reply = replyTo ? { replyTo: String(replyTo) } : {};
    const plaintext = JSON.stringify({ v: 1, type, text, ...reply });
    const sent = await deliver(session, recipientEclipseId, plaintext, (api, envelopes) =>
      api.sendMessage({ recipientEclipseId, envelopes })
    );
    const record = {
      id: String(sent.messageId),
      peerEclipseId: recipientEclipseId,
      senderEclipseId: eclipseId,
      receiverEclipseId: recipientEclipseId,
      timestamp: iso(sent.timestamp),
      messageType: type,
      text,
      ...reply,
      undecryptable: false,
      isSeen: false,
      seenAt: null,
      expiresAt: sent.expiresAt ? iso(sent.expiresAt) : null,
      isSavedBySender: false,
      isSavedByReceiver: false,
      onServer: false
    };
    await crypto.putMessage(userId, record);
    return record;
  };

  const setReaction = async (session, { messageId, recipientEclipseId, emoji }) => {
    const { userId, eclipseId, api } = context(session.token);
    const targetId = String(messageId);
    if (!emoji) {
      await api.removeReaction(targetId);
      return;
    }
    const plaintext = JSON.stringify({ v: 1, type: 'reaction', targetId, emoji });
    const { rev } = await deliver(session, recipientEclipseId, plaintext, (client, envelopes) =>
      client.setReaction(targetId, { envelopes })
    );
    await crypto.saveReaction(userId, { messageId: targetId, from: eclipseId, rev, emoji });
  };

  const readReactions = async (token, message) => {
    const { userId, eclipseId, api } = context(token);
    const messageId = String(message.id);
    const out = [];
    let consumed = false;

    for (const r of message.reactions || []) {
      try {
        const lookup = { messageId, from: r.eclipseId, rev: r.rev };
        let result = await crypto.openReaction(userId, lookup);
        if (!result.hit && r.envelope) {
          const verdict = await screen(userId, eclipseId, api, {
            ...lookup,
            senderEclipseId: r.eclipseId,
            senderDeviceId: r.senderDeviceId,
            kind: r.envelope.kind,
            body: r.envelope.body
          });
          if (verdict.action === 'defer') continue;
          result = await crypto.openReaction(userId, verdict.item);
          consumed = consumed || result.consumed;
        }
        if (result.emoji) out.push({ eclipseId: r.eclipseId, emoji: result.emoji, isMine: r.eclipseId === eclipseId });
      } catch (error) {
        console.warn('Could not read a reaction:', error);
      }
    }

    await refillAfter(token, consumed);
    return out;
  };

  const sendText = (session, { recipientEclipseId, text, replyTo }) =>
    sendPayload(session, recipientEclipseId, { type: 'text', text, replyTo });

  const sendCaptureNotice = (session, { recipientEclipseId }) =>
    sendPayload(session, recipientEclipseId, { type: CAPTURE_NOTICE_TYPE, text: CAPTURE_NOTICE_TEXT });

  const loadConversation = async (session, peerEclipseId) => {
    const { userId, api } = context(session.token);
    await syncInbox(session);
    await crypto.purgeExpired(userId, new Date().toISOString());

    const server = await api.conversation(peerEclipseId);
    const local = await crypto.listMessages(userId, peerEclipseId);
    const localById = new Map(local.map((m) => [m.id, m]));
    const serverMessages = server.messages || [];
    const serverIds = new Set(serverMessages.map((m) => String(m.id)));
    const oldest =
      server.pagination?.hasMore && serverMessages.length ? iso(serverMessages[0].timestamp) : null;

    const view = [];
    const patches = [];
    const drop = [];

    for (const s of serverMessages) {
      if (s.deletedForEveryone) {
        const id = String(s.id);
        if (localById.has(id)) drop.push(id);
        view.push({ ...s, content: '', fileMetadata: null, downloadStatus: null, reactions: [] });
        continue;
      }
      if (!s.e2ee) {
        view.push({ ...s, reactions: await readReactions(session.token, s) });
        continue;
      }
      const l = localById.get(String(s.id));
      if (!l) continue;
      const meta = metaFrom(s);
      patches.push({ id: l.id, patch: { ...meta, onServer: true } });
      view.push({ ...toView(l, s, meta), reactions: await readReactions(session.token, s) });
    }

    for (const l of local) {
      if (serverIds.has(l.id)) continue;
      const covered = !oldest || l.timestamp >= oldest;
      const settled = l.onServer || now() - new Date(l.timestamp).getTime() > UNLISTED_GRACE_MS;
      if (settled && covered) drop.push(l.id);
      else view.push(toView(l, null, metaOf(l)));
    }

    if (patches.length) await crypto.patchMessages(userId, patches);
    if (drop.length) await crypto.deleteMessages(userId, drop);

    return view.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  };

  const previews = async (session, ids) => {
    if (!ids.length) return {};
    const { userId } = context(session.token);
    const found = await crypto.getMessages(userId, ids);
    const out = {};
    for (const [id, record] of Object.entries(found)) {
      out[id] = record.undecryptable ? placeholderFor(record) : record.text;
    }
    return out;
  };

  const applyMeta = (session, messageId, patch) => {
    const { userId } = context(session.token);
    return crypto.patchMessages(userId, [{ id: String(messageId), patch }]);
  };

  const deleteLocal = (session, ids) => {
    const { userId } = context(session.token);
    return crypto.deleteMessages(userId, ids.map(String));
  };

  const purgeExpired = (session) => {
    const { userId } = context(session.token);
    return crypto.purgeExpired(userId, new Date().toISOString());
  };

  return { refreshContact, syncInbox, ingest, sendText, setReaction, sendCaptureNotice, loadConversation, previews, applyMeta, deleteLocal, purgeExpired };
};