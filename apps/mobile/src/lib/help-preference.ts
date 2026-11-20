import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

// Preferencia solo de este móvil: mostrar o no los "?" de ayuda. Por defecto, visibles.
const HELP_KEY = 'showHelp';

let showHelp = SecureStore.getItem(HELP_KEY) !== 'off';
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setShowHelp(value: boolean) {
  showHelp = value;
  SecureStore.setItem(HELP_KEY, value ? 'on' : 'off');
  listeners.forEach((listener) => listener());
}

export function useShowHelp() {
  return useSyncExternalStore(subscribe, () => showHelp);
}
