// Dedicated worker: owns vodozemac, the encrypted key store and every private
// key. The main thread only ever sends requests and receives public results.
import init, { Account, Session } from '@dtelecom/vodozemac-wasm';
import { createDeviceCore } from './deviceCore.js';
import { openStore } from './idbStore.js';

const ready = (async () => {
  await init();
  return createDeviceCore({ vz: { Account, Session }, store: await openStore() });
})();

self.onmessage = async ({ data: { id, method, args } }) => {
  try {
    const core = await ready;
    if (typeof core[method] !== 'function') throw new Error(`Unknown crypto method: ${method}`);
    self.postMessage({ id, result: await core[method](...args) });
  } catch (error) {
    self.postMessage({ id, error: { message: error?.message || String(error) } });
  }
};
