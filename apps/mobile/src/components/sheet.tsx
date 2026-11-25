import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode };

// Panel que sube desde abajo. Se cierra tocando fuera o con el botón atrás.
// Deja el margen inferior del sistema (barra de gestos o botones) para que no tape el contenido.
// El fondo oscuro aparece con un fundido y solo el panel se desliza; el modal no se anima por su cuenta.
export function Sheet({ visible, title, onClose, children }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  // El modal sigue montado mientras el panel baja, y se desmonta cuando termina.
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, progress]);

  return (
    <Modal transparent visible={mounted} animationType="none" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]} className="bg-black/40">
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={{
            maxHeight: '80%',
            transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
          }}>
          <View
            className="shrink gap-4 rounded-t-2xl bg-white p-6 dark:bg-neutral-900"
            style={{ paddingBottom: insets.bottom + 24 }}>
            <Text numberOfLines={2} className="text-xl font-bold text-black dark:text-white">
              {title}
            </Text>
            {children}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
