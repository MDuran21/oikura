import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  // compact: botón pequeño que ocupa lo que ocupa su texto, en vez de todo el ancho.
  compact?: boolean;
  icon?: LucideIcon;
};

// Botón principal sobrio (blanco y negro) para las pantallas nuevas.
export function ActionButton({ label, onPress, loading = false, disabled = false, compact = false, icon: Icon }: Props) {
  const colors = useIconColors();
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
        <View className="flex-row items-center gap-2">
          {Icon ? <Icon size={compact ? 16 : 18} color={colors.onButton} /> : null}
          <Text className={`font-semibold text-white dark:text-neutral-900 ${compact ? 'text-sm' : 'text-base'}`}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
