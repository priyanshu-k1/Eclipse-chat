import { cryptoApi } from './cryptoClient.js';
import { e2eeApi } from './api.js';
import { createDeviceManager } from './deviceManager.js';
import { createMessageManager } from './messageManager.js';
import { createIdentityManager } from './identityManager.js';

export { DeviceError } from './deviceManager.js';
export { ApiError } from './api.js';
export { MessageError, UNDECRYPTABLE_TEXT, UNVERIFIED_TEXT } from './messageManager.js';

export const deviceManager = createDeviceManager({ crypto: cryptoApi, apiFor: e2eeApi });
export const messageManager = createMessageManager({
  crypto: cryptoApi,
  apiFor: e2eeApi,
  topUpKeys: (token) => deviceManager.topUpKeys(token)
});
export const identityManager = createIdentityManager({
  crypto: cryptoApi,
  apiFor: e2eeApi,
  afterAccept: (session) => messageManager.syncInbox(session)
});
export { onDeviceEvent, emitDeviceEvent, attachDeviceEvents } from './deviceEvents.js';
export { DeviceContext, useDevice } from './deviceContext.js';