import { Minus, Plus, Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  item: { id: string; name: string; emoji: string | null; quantity: number; inCart: boolean };
  onToggle: () => void;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
};

function StepperButton({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-8 w-8 items-center justify-center rounded-lg bg-white dark:bg-neutral-700">
      {children}
    </Pressable>
  );
}

// Una línea de la lista. Tocarla la tacha (ya la has cogido) o la devuelve a la estantería.
// Con cantidad 1, el botón de quitar una la saca de la lista.
export function ListRow({ item, onToggle, onQuantityChange, onRemove }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: item.inCart }}
      className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
      <Text className="text-xl">{item.emoji ?? '•'}</Text>

      <Text
        numberOfLines={1}
        className={`flex-1 text-base ${
          item.inCart ? 'text-neutral-400 line-through dark:text-neutral-500' : 'text-black dark:text-white'
        }`}>
        {item.name}
      </Text>

      {item.inCart ? (
        <Text className="text-sm text-neutral-400 dark:text-neutral-500">×{item.quantity}</Text>
      ) : (
        <View className="flex-row items-center gap-2">
          {item.quantity > 1 ? (
            <StepperButton onPress={() => onQuantityChange(item.quantity - 1)} label={t('decrease')}>
              <Minus size={16} color={icons.strong} />
            </StepperButton>
          ) : (
            <StepperButton onPress={onRemove} label={t('removeFromList')}>
              <Trash2 size={16} color={icons.muted} />
            </StepperButton>
          )}
          <Text className="w-5 text-center text-base font-medium text-black dark:text-white">{item.quantity}</Text>
          <StepperButton onPress={() => onQuantityChange(item.quantity + 1)} label={t('increase')}>
            <Plus size={16} color={icons.strong} />
          </StepperButton>
        </View>
      )}
    </Pressable>
  );
}
