import { usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

// Evita salir de una pantalla por descuido (botón volver, atrás del móvil o gesto).
// - blocked: no se puede salir de ninguna manera (p. ej. mientras se guarda o se dicta).
// - dirty: hay cambios sin guardar; al intentar salir se pide confirmación.
export function useLeaveGuard(dirty: boolean, blocked: boolean) {
  const [confirming, setConfirming] = useState(false);
  const repeatRef = useRef<(() => void) | null>(null);

  // El callback de usePreventRemove debe ver el valor actual de blocked.
  const blockedRef = useRef(blocked);
  useEffect(() => {
    blockedRef.current = blocked;
  }, [blocked]);

  // Al dejar salir, la protección también se apaga por prop (si no, el hook avisa de que se descuadra).
  const [leaving, setLeaving] = useState(false);

  const disablePrevention = usePreventRemove(!leaving && (dirty || blocked), ({ repeat }) => {
    if (blockedRef.current) return;
    repeatRef.current = repeat;
    setConfirming(true);
  });

  const allowLeaving = () => {
    setLeaving(true);
    disablePrevention();
  };

  return {
    // Si hay que enseñar el aviso de descartar cambios.
    confirming,
    // "Seguir editando": cierra el aviso y se queda en la pantalla.
    stay: () => setConfirming(false),
    // "Salir": quita el bloqueo y continúa la navegación que se intentó.
    leave: () => {
      allowLeaving();
      setConfirming(false);
      repeatRef.current?.();
    },
    // Para salir sin preguntar, p. ej. justo después de guardar con éxito.
    allowLeaving,
  };
}
