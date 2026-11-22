import { Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { QuantityStepper } from '@/components/quantity-stepper';
import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  item: { id: string; name: string; emoji: string | null; quantity: number };
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
  // Mientras el servidor la quita, la línea se ve apagada y con un indicador.
  removing?: boolean;
};

// Una línea de la lista mientras la preparas: nombre, cantidad y quitar. Aquí no se tacha nada.
export function ListRow({ item, onQuantityChange, onRemove, removing = false }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();

  return (
    <View
      pointerEvents={removing ? 'none' : 'auto'}
      className={`flex-row items-center gap-3 rounded-xl bg-neutral-100 py-2.5 pl-4 pr-2 dark:bg-neutral-800 ${
        removing ? 'opacity-50' : ''
      }`}>
      {item.emoji ? <Text className="text-xl">{item.emoji}</Text> : null}

      <Text numberOfLines={2} className="flex-1 text-base text-black dark:text-white">
        {item.name}
      </Text>

      <QuantityStepper value={item.quantity} onChange={onQuantityChange} />

      <Pressable
        onPress={onRemove}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('removeFromList')}
        className="h-8 w-8 items-center justify-center">
        {removing ? <ActivityIndicator size="small" /> : <Trash2 size={18} color={icons.muted} />}
      </Pressable>
    </View>
  );
}
