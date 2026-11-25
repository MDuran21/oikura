import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { TextField } from '@/components/text-field';

type Props = {
  visible: boolean;
  title: string;
  label: string;
  initialValue: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
  loading?: boolean;
  errorText?: string | null;
  maxLength?: number;
};

// Diálogo centrado con un campo de texto (por ejemplo, para renombrar).
export function PromptDialog({
  visible,
  title,
  label,
  initialValue,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  loading = false,
  errorText,
  maxLength,
}: Props) {
  const [value, setValue] = useState(initialValue);

  // Cada vez que se abre, el campo arranca con el valor actual.
  useEffect(() => {
    if (visible) setValue(initialValue);
  }, [visible, initialValue]);

  const disabled = loading || value.trim().length === 0;

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View className="flex-1 items-center justify-center px-8">
        <Pressable style={StyleSheet.absoluteFill} className="bg-black/40" onPress={onCancel} disabled={loading} />
        <View className="w-full gap-4 rounded-2xl bg-white p-6 dark:bg-neutral-900">
          <Text numberOfLines={2} className="text-xl font-bold text-black dark:text-white">
            {title}
          </Text>
          <TextField label={label} value={value} onChangeText={setValue} maxLength={maxLength} autoFocus />
          {errorText ? <Text className="text-sm text-red-600">{errorText}</Text> : null}
          <View className="flex-row gap-3">
            <Pressable
              onPress={onCancel}
              disabled={loading}
              className="flex-1 items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800">
              <Text className="text-base font-semibold text-black dark:text-white">{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={() => onConfirm(value)}
              disabled={disabled}
              className={`flex-1 items-center rounded-xl bg-neutral-900 py-3 dark:bg-white ${disabled ? 'opacity-50' : ''}`}>
              {loading ? (
                <ActivityIndicator />
              ) : (
                <Text className="text-base font-semibold text-white dark:text-neutral-900">{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
