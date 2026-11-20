import { ActivityIndicator, Pressable, Text } from 'react-native';

type Props = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  // compact: botón pequeño que ocupa lo que ocupa su texto, en vez de todo el ancho.
  compact?: boolean;
};

// Botón principal sobrio (blanco y negro) para las pantallas nuevas.
export function ActionButton({ label, onPress, loading = false, disabled = false, compact = false }: Props) {
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      className={`items-center justify-center bg-neutral-900 dark:bg-white ${
        compact ? 'self-start rounded-lg px-4 py-2' : 'rounded-xl py-3'
      } ${inactive ? 'opacity-50' : ''}`}>
      {loading ? (
        <ActivityIndicator />
      ) : (
        <Text className={`font-semibold text-white dark:text-neutral-900 ${compact ? 'text-sm' : 'text-base'}`}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
