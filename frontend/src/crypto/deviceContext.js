import { createContext, useContext } from 'react';

// Filled by <DeviceGate>: { userId, deviceId, isPrimary, hasRoot }
export const DeviceContext = createContext(null);
export const useDevice = () => useContext(DeviceContext);
