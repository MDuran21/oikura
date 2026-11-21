import { Plus } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { useIconColors } from '@/lib/use-icon-colors';

type Props = { label: string; onPress: () => void };

// Botón redondo con un "+" para las cabeceras de las pestañas.
export function PlusButton({ label, onPress }: Props) {
  const colors = useIconColors();

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-9 w-9 items-center justify-center rounded-full bg-neutral-900 dark:bg-white">
      <Plus size={20} color={colors.onButton} />
    </Pressable>
  );
}
