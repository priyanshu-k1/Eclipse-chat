import { useSyncExternalStore } from 'react';
import { DEFAULT_WALLPAPER_ID, findWallpaper } from './registry.js';

const STORAGE_KEY = 'wallpaper';
const listeners = new Set();

const readPreference = () => {
  try {
    return findWallpaper(localStorage.getItem(STORAGE_KEY)).id;
  } catch (error) {
    console.error(error);
    return DEFAULT_WALLPAPER_ID;
  }
};

let preference = readPreference();

const getPreference = () => preference;

const emit = () => listeners.forEach((listener) => listener());

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const selectWallpaper = (id) => {
  preference = findWallpaper(id).id;
  try {
    localStorage.setItem(STORAGE_KEY, preference);
  } catch (error) {
    console.error(error);
  }
  emit();
};

window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  preference = readPreference();
  emit();
});

export const useWallpaper = () => findWallpaper(useSyncExternalStore(subscribe, getPreference));
