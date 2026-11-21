import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

type Props = {
  // Medidas y forma con las clases de siempre, p. ej. "h-6 w-40 rounded-lg".
  className?: string;
};

// Bloque gris que late mientras llegan los datos. Que tenga el tamaño del contenido real
// evita que la pantalla dé un salto cuando aparece.
export function Skeleton({ className = '' }: Props) {
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ opacity }}
      className={`bg-neutral-200 dark:bg-neutral-700 ${className}`}
    />
  );
}
