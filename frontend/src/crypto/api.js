import { emitDeviceEvent } from './deviceEvents.js';

const ROOT = import.meta.env?.VITE_API_URL || 'http://localhost:5001';
const E2EE = `${ROOT}/api/e2ee`;
const MESSAGES = `${ROOT}/api/messages`;

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.type = body?.type || null;
    this.body = body || {};
  }
}

const request = async (token, method, url, body) => {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && data.type === 'device_revoked') emitDeviceEvent('removed', { deviceId: null });
    throw new ApiError(res.status, data);
  }
  return data;
};

export const e2eeApi = (token) => ({
  register: (body) => request(token, 'POST', `${E2EE}/devices`, body),
  bind: (body) => request(token, 'POST', `${E2EE}/devices/bind`, body),
  list: () => request(token, 'GET', `${E2EE}/devices`),
  approve: (deviceId, body) => request(token, 'POST', `${E2EE}/devices/${encodeURIComponent(deviceId)}/approve`, body),
  promote: (deviceId, body) => request(token, 'POST', `${E2EE}/devices/${encodeURIComponent(deviceId)}/promote`, body),
  handover: (deviceId, body) => request(token, 'POST', `${E2EE}/devices/${encodeURIComponent(deviceId)}/handover`, body),
  rerequest: () => request(token, 'POST', `${E2EE}/devices/rerequest`),
  replaceKeys: (body) => request(token, 'POST', `${E2EE}/rotate`, body),
  rootDropped: () => request(token, 'POST', `${E2EE}/devices/root-dropped`),
  revoke: (deviceId) => request(token, 'POST', `${E2EE}/devices/${encodeURIComponent(deviceId)}/revoke`),
  uploadKeys: (body) => request(token, 'POST', `${E2EE}/keys`, body),
  keyCount: () => request(token, 'GET', `${E2EE}/keys/count`),
  bundle: (eclipseId, claim = []) =>
    request(
      token,
      'GET',
      `${E2EE}/bundle/${encodeURIComponent(eclipseId)}${claim.length ? `?claim=${claim.map(encodeURIComponent).join(',')}` : ''}`
    ),
  contact: (eclipseId) => request(token, 'GET', `${E2EE}/contact/${encodeURIComponent(eclipseId)}`),
  getBackup: () => request(token, 'GET', `${E2EE}/backup`),
  putBackup: (body) => request(token, 'PUT', `${E2EE}/backup`, body),
  sendMessage: (body) => request(token, 'POST', `${MESSAGES}/send`, body),
  setReaction: (id, body) => request(token, 'PUT', `${MESSAGES}/${encodeURIComponent(id)}/reaction`, body),
  removeReaction: (id) => request(token, 'DELETE', `${MESSAGES}/${encodeURIComponent(id)}/reaction`),
  inbox: () => request(token, 'GET', `${MESSAGES}/inbox`),
  ack: (ids) => request(token, 'POST', `${MESSAGES}/ack`, { ids }),
  conversation: (eclipseId) => request(token, 'GET', `${MESSAGES}/conversation/${encodeURIComponent(eclipseId)}`)
});