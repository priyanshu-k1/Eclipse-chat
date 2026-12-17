const MAX_ENVELOPES = 16;
const MAX_BODY_CHARS = 32 * 1024;
const BODY_RE = /^[A-Za-z0-9+/_=-]+$/;

const isEnvelope = (e) =>
  Boolean(e) &&
  typeof e.deviceId === 'string' &&
  e.deviceId.length > 0 &&
  e.deviceId.length <= 64 &&
  (e.kind === 0 || e.kind === 1) &&
  typeof e.body === 'string' &&
  e.body.length > 0 &&
  e.body.length <= MAX_BODY_CHARS &&
  BODY_RE.test(e.body);

const validateEnvelopes = (envelopes) =>
  Array.isArray(envelopes) &&
  envelopes.length > 0 &&
  envelopes.length <= MAX_ENVELOPES &&
  envelopes.every(isEnvelope);

const compareDevices = (expectedIds, envelopes) => {
  const expected = new Set(expectedIds);
  const given = envelopes.map((e) => e.deviceId);
  const givenSet = new Set(given);
  return {
    duplicates: givenSet.size !== given.length,
    missing: [...expected].filter((id) => !givenSet.has(id)),
    extra: [...givenSet].filter((id) => !expected.has(id))
  };
};

const sameDevices = (diff) => !diff.duplicates && diff.missing.length === 0 && diff.extra.length === 0;

module.exports = { MAX_ENVELOPES, MAX_BODY_CHARS, validateEnvelopes, compareDevices, sameDevices };
