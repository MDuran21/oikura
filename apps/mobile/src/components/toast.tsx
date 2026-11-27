import { CircleCheck } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { Animated, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIconColors } from '@/lib/use-icon-colors';

type Props = { message: string | null; onHide: () => void; duration?: number };

// Aviso breve arriba de la pantalla, con un tick. Se oculta solo y no bloquea los toques.
// Para repetir el mismo mensaje, cambia la `key` desde fuera.
export function Toast({ message, onHide, duration = 2400 }: Props) {
  const insets = useSafeAreaInsets();
  const colors = useIconColors();
  const opacity = useRef(new Animated.Value(0)).current;
  // onHide suele llegar como función nueva en cada render de la pantalla. Si fuera dependencia del
  // efecto, cada repintado (p. ej. al refrescarse los datos tras guardar) reiniciaría la animación y el
  // aviso se vería dos veces. Se guarda aparte y el efecto solo depende del mensaje.
  const onHideRef = useRef(onHide);
  useEffect(() => {
    onHideRef.current = onHide;
  }, [onHide]);

  useEffect(() => {
    if (!message) return;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => onHideRef.current());
    }, duration);
    return () => clearTimeout(timer);
  }, [message, duration, opacity]);

  if (!message) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        opacity,
        position: 'absolute',
        left: 16,
        right: 16,
        top: insets.top + 8,
        transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }],
      }}
      className="flex-row items-center gap-3 rounded-xl bg-neutral-900 px-4 py-3 dark:bg-white">
      <CircleCheck size={22} color={colors.onButton} />
      <Text className="flex-1 text-base font-medium text-white dark:text-neutral-900">{message}</Text>
    </Animated.View>
  );
}
