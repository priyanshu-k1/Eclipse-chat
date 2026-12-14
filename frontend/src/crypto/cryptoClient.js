// Main-thread handle to the crypto worker. Usage: await cryptoApi.getLocal(userId)
let worker = null;
let nextId = 1;
const pending = new Map();

const failAll = (message) => {
  for (const { reject } of pending.values()) reject(new Error(message));
  pending.clear();
  worker = null;
};

const ensureWorker = () => {
  if (worker) return worker;
  worker = new Worker(new URL('./cryptoWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: { id, result, error } }) => {
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    if (error) entry.reject(new Error(error.message));
    else entry.resolve(result);
  };
  worker.onerror = () => failAll('crypto_worker_failed');
  return worker;
};

const call = (method, args) =>
  new Promise((resolve, reject) => {
    const id = nextId;
    nextId += 1;
    pending.set(id, { resolve, reject });
    ensureWorker().postMessage({ id, method, args });
  });

export const cryptoApi = new Proxy({}, { get: (_, method) => (...args) => call(method, args) });
