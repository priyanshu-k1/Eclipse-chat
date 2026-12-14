import { cryptoApi } from './cryptoClient.js';
import { e2eeApi } from './api.js';
import { createDeviceManager } from './deviceManager.js';

export { DeviceError } from './deviceManager.js';
export { ApiError } from './api.js';

// App-wide singleton wired to the real worker and REST API.
export const deviceManager = createDeviceManager({ crypto: cryptoApi, apiFor: e2eeApi });
export { DeviceContext, useDevice } from './deviceContext.js';
