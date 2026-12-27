const DEBOUNCE_MS = 1000;
const listeners = new Map();

export const onDeviceEvent = (name, fn) => {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(fn);
  return () => listeners.get(name).delete(fn);
};

export const emitDeviceEvent = (name, detail = {}) => {
  listeners.get(name)?.forEach((fn) => fn(detail));
};

export const attachDeviceEvents = (socket) => {
  const timers = new Map();
  const handlers = {
    device_link_requested: (data) => emitDeviceEvent('devices', data),
    devices_changed: (data) => emitDeviceEvent('devices', data),
    device_removed: (data) => emitDeviceEvent('removed', { deviceId: data?.deviceId || null }),
    contact_devices_changed: (data) => {
      const eclipseId = data?.eclipseId;
      if (!eclipseId) return;
      clearTimeout(timers.get(eclipseId));
      timers.set(
        eclipseId,
        setTimeout(() => {
          timers.delete(eclipseId);
          emitDeviceEvent('contact', { eclipseId });
        }, DEBOUNCE_MS)
      );
    },
    connect_error: (error) => {
      if (error?.data?.type === 'device_revoked') emitDeviceEvent('removed', { deviceId: null });
    }
  };
  Object.entries(handlers).forEach(([event, fn]) => socket.on(event, fn));

  return () => {
    Object.entries(handlers).forEach(([event, fn]) => socket.off(event, fn));
    timers.forEach(clearTimeout);
  };
};
