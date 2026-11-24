import { useRouter as useExpoRouter } from 'expo-router';
import { useMemo } from 'react';

// Tiempo durante el que se ignora otra navegación tras una. Evita que dos toques rápidos abran
// la misma pantalla dos veces (o que "volver" quite dos de golpe).
const LOCK_MS = 600;
let lockedUntil = 0;

function once<A extends unknown[]>(navigate: (...args: A) => void) {
  return (...args: A) => {
    const now = Date.now();
    if (now < lockedUntil) return;
    lockedUntil = now + LOCK_MS;
    navigate(...args);
  };
}

// El router de expo-router, con push / navigate / replace / back protegidos contra dobles toques.
// Úsalo siempre en vez del de expo-router.
export function useRouter() {
  const router = useExpoRouter();
  return useMemo(
    () =>
      ({
        ...router,
        push: once(router.push),
        navigate: once(router.navigate),
        replace: once(router.replace),
        back: once(router.back),
      }) as typeof router,
    [router],
  );
}
