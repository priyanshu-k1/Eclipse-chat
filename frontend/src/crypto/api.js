// Thin client for the /api/e2ee endpoints (backend/routes/e2eeRoutes.js).
const BASE = `${import.meta.env?.VITE_API_URL || 'http://localhost:5001'}/api/e2ee`;

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.type = body?.type || null;
  }
}

const request = async (token, method, path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
};

export const e2eeApi = (token) => ({
  register: (body) => request(token, 'POST', '/devices', body),
  bind: (body) => request(token, 'POST', '/devices/bind', body),
  list: () => request(token, 'GET', '/devices'),
  approve: (deviceId, body) => request(token, 'POST', `/devices/${encodeURIComponent(deviceId)}/approve`, body),
  revoke: (deviceId) => request(token, 'POST', `/devices/${encodeURIComponent(deviceId)}/revoke`),
  uploadKeys: (body) => request(token, 'POST', '/keys', body),
  keyCount: () => request(token, 'GET', '/keys/count'),
  bundle: (eclipseId) => request(token, 'GET', `/bundle/${encodeURIComponent(eclipseId)}`),
  getBackup: () => request(token, 'GET', '/backup'),
  putBackup: (body) => request(token, 'PUT', '/backup', body)
});
