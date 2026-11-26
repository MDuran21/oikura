import { useNavigation, useRouter as useExpoRouter } from 'expo-router';
import { useMemo } from 'react';

// Tiempo durante el que se ignora otra navegación tras una (por si dos toques llegan antes de que la
// navegación cambie de pantalla).
const LOCK_MS = 600;
let lockedUntil = 0;

// El router de expo-router, protegido contra dobles toques. Úsalo siempre en vez del de expo-router.
// Dos defensas:
// - Solo navega la pantalla que está delante. Si ya has salido de ella (o abriste otra encima), lo que
//   llegue después se ignora. Esto cubre los toques que se quedan en cola mientras el móvil está
//   ocupado montando la pantalla nueva, que un simple temporizador no frena.
// - Un bloqueo corto entre navegaciones, para dos toques casi a la vez.
export function useRouter() {
  const router = useExpoRouter();
  const navigation = useNavigation();

  return useMemo(() => {
    function guarded<A extends unknown[]>(navigate: (...args: A) => void, lock = true) {
      return (...args: A) => {
        if (!navigation.isFocused()) return;
        if (!lock) {
          navigate(...args);
          return;
        }
        const now = Date.now();
        if (now < lockedUntil) return;
        lockedUntil = now + LOCK_MS;
        navigate(...args);
      };
    }
    return {
      ...router,
      push: guarded(router.push),
      navigate: guarded(router.navigate),
      replace: guarded(router.replace),
      back: guarded(router.back),
      // Lo usa la app sola al volver (no un toque), a veces justo tras abrir: sin el bloqueo de tiempo.
      dismissTo: guarded(router.dismissTo, false),
    } as typeof router;
  }, [router, navigation]);
}
