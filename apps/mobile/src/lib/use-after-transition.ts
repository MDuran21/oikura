import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';

// Tope por si la navegación no avisa del final de la animación.
const FALLBACK_MS = 450;

// true cuando ha terminado la animación de entrada a la pantalla. Sirve para pintar después lo pesado:
// la pantalla entra al momento (con skeletons) en vez de quedarse congelada la anterior mientras se monta.
export function useAfterTransition() {
  const navigation = useNavigation();
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const show = () => setEntered(true);
    const fallback = setTimeout(show, FALLBACK_MS);
    const off = navigation.addListener('transitionEnd' as never, show);
    return () => {
      clearTimeout(fallback);
      off();
    };
  }, [navigation]);
  return entered;
}
