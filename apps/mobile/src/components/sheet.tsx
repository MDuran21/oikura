import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode };

// Panel que sube desde abajo. Se cierra tocando fuera o con el botón atrás.
// Deja el margen inferior del sistema (barra de gestos o botones) para que no tape el contenido.
export function Sheet({ visible, title, onClose, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable style={StyleSheet.absoluteFill} className="bg-black/40" onPress={onClose} />
        <View
          className="max-h-[80%] gap-4 rounded-t-2xl bg-white p-6 dark:bg-neutral-900"
          style={{ paddingBottom: insets.bottom + 24 }}>
          <Text className="text-xl font-bold text-black dark:text-white">{title}</Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}
