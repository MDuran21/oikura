import { ActivityIndicator, Pressable, Text } from 'react-native';

type Props = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
};

// Botón principal sobrio (blanco y negro) para las pantallas nuevas.
export function ActionButton({ label, onPress, loading = false, disabled = false }: Props) {
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      className={`items-center justify-center rounded-xl bg-neutral-900 py-3 dark:bg-white ${inactive ? 'opacity-50' : ''}`}>
      {loading ? (
        <ActivityIndicator />
      ) : (
        <Text className="text-base font-semibold text-white dark:text-neutral-900">{label}</Text>
      )}
    </Pressable>
  );
}
