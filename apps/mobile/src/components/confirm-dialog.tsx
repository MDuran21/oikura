import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  // Error de la acción (ya traducido). Se enseña en rojo bajo el mensaje y el diálogo sigue abierto.
  errorText?: string | null;
  // danger: botón rojo (eliminar, cerrar sesión). default: botón blanco, para confirmar cosas importantes.
  tone?: 'danger' | 'default';
};

// Diálogo de confirmación. Por defecto es el de acciones duras, con el botón rojo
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
  errorText = null,
  tone = 'danger',
}: Props) {
  const danger = tone === 'danger';
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View className="flex-1 items-center justify-center px-8">
        <Pressable style={StyleSheet.absoluteFill} className="bg-black/40" onPress={onCancel} disabled={loading} />
        <View className="w-full gap-4 rounded-2xl bg-white p-6 dark:bg-neutral-900">
          <Text numberOfLines={3} className="text-xl font-bold text-black dark:text-white">
            {title}
          </Text>
          <Text className="text-base text-neutral-600 dark:text-neutral-300">{message}</Text>
          {errorText ? <Text className="text-sm text-red-600">{errorText}</Text> : null}
          <View className="flex-row gap-3">
            <Pressable
              onPress={onCancel}
              disabled={loading}
              className="flex-1 items-center justify-center rounded-xl bg-neutral-100 px-3 py-3 dark:bg-neutral-800">
              <Text className="text-center text-base font-semibold text-black dark:text-white">{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={loading}
              className={`flex-1 items-center justify-center rounded-xl px-3 py-3 ${
                danger ? 'bg-red-600' : 'border border-neutral-300 bg-white dark:border-white'
              } ${loading ? 'opacity-50' : ''}`}>
              {loading ? (
                <ActivityIndicator color={danger ? '#fff' : '#000'} />
              ) : (
                <Text className={`text-center text-base font-semibold ${danger ? 'text-white' : 'text-black'}`}>
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
