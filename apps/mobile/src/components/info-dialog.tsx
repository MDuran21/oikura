import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  visible: boolean;
  title: string;
  // Párrafos del cuerpo, uno por elemento.
  paragraphs: string[];
  closeLabel: string;
  onClose: () => void;
};

// Aviso informativo con un solo botón de cerrar, con el mismo aspecto que ConfirmDialog.
export function InfoDialog({ visible, title, paragraphs, closeLabel, onClose }: Props) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center px-8">
        <Pressable style={StyleSheet.absoluteFill} className="bg-black/40" onPress={onClose} />
        <View className="w-full gap-4 rounded-2xl bg-white p-6 dark:bg-neutral-900">
          <Text className="text-xl font-bold text-black dark:text-white">{title}</Text>
          <View className="gap-3">
            {paragraphs.map((p) => (
              <Text key={p} className="text-base text-neutral-600 dark:text-neutral-300">
                {p}
              </Text>
            ))}
          </View>
          <Pressable
            onPress={onClose}
            className="items-center justify-center rounded-xl bg-neutral-100 px-3 py-3 dark:bg-neutral-800">
            <Text className="text-center text-base font-semibold text-black dark:text-white">{closeLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
