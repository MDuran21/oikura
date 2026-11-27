import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

// Preferencia solo de este móvil: recibir o no el aviso diario de caducidades. Por defecto, no: se
// activa desde Ajustes, que es donde se piden los permisos.
const DIGEST_KEY = 'dailyDigest';

let enabled = SecureStore.getItem(DIGEST_KEY) === 'on';
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getDailyDigest = () => enabled;

export function setDailyDigest(value: boolean) {
  enabled = value;
  SecureStore.setItem(DIGEST_KEY, value ? 'on' : 'off');
  listeners.forEach((listener) => listener());
}

export function useDailyDigest() {
  return useSyncExternalStore(subscribe, () => enabled);
}
