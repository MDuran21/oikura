import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
};

// Diálogo de confirmación para acciones destructivas: el botón es siempre rojo
// (el Alert nativo solo lo pone rojo en iOS).
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  loading = false,
}: Props) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View className="flex-1 items-center justify-center bg-black/40 px-8">
        <View className="w-full gap-4 rounded-2xl bg-white p-6 dark:bg-neutral-900">
          <Text className="text-xl font-bold text-black dark:text-white">{title}</Text>
          <Text className="text-base text-neutral-600 dark:text-neutral-300">{message}</Text>
          <View className="flex-row gap-3">
            <Pressable
              onPress={onCancel}
              disabled={loading}
              className="flex-1 items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800">
              <Text className="text-base font-semibold text-black dark:text-white">{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={loading}
              className={`flex-1 items-center rounded-xl bg-red-600 py-3 ${loading ? 'opacity-50' : ''}`}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-base font-semibold text-white">{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
