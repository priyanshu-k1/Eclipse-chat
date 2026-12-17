import { safetyNumber } from './encoding.js';
import { parseToken } from './deviceManager.js';

const summarize = (trust) => {
  if (!trust) return { state: 'unknown', verified: false, firstSeenAt: null, verifiedAt: null, changedAt: null };
  const state = trust.pending ? 'changed' : trust.verified ? 'verified' : 'unverified';
  return {
    state,
    verified: Boolean(trust.verified),
    firstSeenAt: trust.firstSeenAt || null,
    verifiedAt: trust.verifiedAt || null,
    changedAt: trust.changedAt || null
  };
};

export const createIdentityManager = ({ crypto, apiFor, afterAccept = async () => {} }) => {
  const context = (token) => {
    const { userId, eclipseId } = parseToken(token);
    return { userId, eclipseId, api: apiFor(token) };
  };

  const status = async (session, peerEclipseId) => {
    const { userId } = context(session.token);
    return summarize(await crypto.getTrust(userId, peerEclipseId));
  };

  const check = async (session, peerEclipseId) => {
    const { userId, api } = context(session.token);
    const info = await api.contact(peerEclipseId);
    if (!info.security.rootKey) return { ...summarize(null), state: 'unavailable', info };
    const seen = await crypto.observeRoot(userId, peerEclipseId, {
      rootKey: info.security.rootKey,
      rootKeyVersion: info.security.rootKeyVersion,
      peerUserId: info.contact.userId
    });
    return { ...summarize(seen.trust), info, trust: seen.trust };
  };

  const contactInfo = async (session, peerEclipseId) => {
    const { userId, eclipseId, api } = context(session.token);
    const checked = await check(session, peerEclipseId);
    const { info, trust } = checked;

    const list = await api.list();
    const mine = eclipseId
      ? await crypto.observeRoot(
          userId,
          eclipseId,
          { rootKey: list.rootKey, rootKeyVersion: list.rootKeyVersion, peerUserId: userId },
          { self: true }
        )
      : { status: 'no_keys', trust: null };
    const selfConflict = mine.status === 'changed';

    let number = null;
    let pendingNumber = null;
    if (mine.trust && !selfConflict && trust) {
      number = await safetyNumber(userId, mine.trust.rootKey, trust.peerUserId, trust.rootKey);
      if (trust.pending) {
        pendingNumber = await safetyNumber(userId, mine.trust.rootKey, trust.pending.peerUserId, trust.pending.rootKey);
      }
    }

    return {
      contact: info.contact,
      connection: info.connection,
      devices: { theirs: info.security.activeDevices, yours: info.you.activeDevices },
      trust: { state: checked.state, verified: checked.verified, firstSeenAt: checked.firstSeenAt, verifiedAt: checked.verifiedAt, changedAt: checked.changedAt },
      safetyNumber: number,
      pendingSafetyNumber: pendingNumber,
      selfConflict
    };
  };

  const acceptChange = async (session, peerEclipseId) => {
    const { userId } = context(session.token);
    const trust = await crypto.acceptKeyChange(userId, peerEclipseId);
    await afterAccept(session).catch(() => 0);
    return summarize(trust);
  };

  const setVerified = async (session, peerEclipseId, value) => {
    const { userId } = context(session.token);
    return summarize(await crypto.setVerified(userId, peerEclipseId, value));
  };

  return { status, check, contactInfo, acceptChange, setVerified };
};
