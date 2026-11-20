import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode };

// Panel que sube desde abajo. Se cierra tocando fuera o con el botón atrás.
export function Sheet({ visible, title, onClose, children }: Props) {
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable style={StyleSheet.absoluteFill} className="bg-black/40" onPress={onClose} />
        <View className="max-h-[80%] gap-4 rounded-t-2xl bg-white p-6 pb-10 dark:bg-neutral-900">
          <Text className="text-xl font-bold text-black dark:text-white">{title}</Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}
