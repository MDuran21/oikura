import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ExpiryPill } from '@/components/expiry-pill';

// Ancho de la card. Va en `style` (no en clases): dentro de un carrusel horizontal no hay ancho que
// limite, y el texto tiene que tener su propio tope para bajar de línea en vez de estirar la card.
const MIN_WIDTH = 160;
const MAX_WIDTH = 208;
const PADDING = 12;
const TEXT_MAX = MAX_WIDTH - PADDING * 2;

type Props = {
  name: string;
  emoji?: string | null;
  quantity?: number;
  onPress?: () => void;
  locationName: string;
  opened: boolean;
  expiresAt: Date | null;
  frozenAt: Date | null;
};

// El ancho máximo hace que los nombres largos bajen de línea pronto; si no caben en dos, se cortan con "…".
export function StockCard({ name, emoji, quantity, onPress, locationName, opened, expiresAt, frozenAt }: Props) {
  const { t } = useTranslation('inventory');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ minWidth: MIN_WIDTH, maxWidth: MAX_WIDTH, padding: PADDING }}
      className="gap-2 rounded-xl bg-neutral-100 dark:bg-neutral-800">
      <Text
        numberOfLines={2}
        ellipsizeMode="tail"
        style={{ maxWidth: TEXT_MAX }}
        className="text-base font-medium text-black dark:text-white">
        {name}
        {quantity && quantity > 1 ? `  ×${quantity}` : ''}
      </Text>
      <View style={{ maxWidth: TEXT_MAX }} className="flex-row items-center gap-1.5">
        {emoji ? <Text className="text-base">{emoji}</Text> : null}
        <Text numberOfLines={1} className="flex-1 text-sm text-neutral-500 dark:text-neutral-400">
          {opened ? `${locationName} · ${t('opened')}` : locationName}
        </Text>
      </View>
      <ExpiryPill expiresAt={expiresAt} frozenAt={frozenAt} />
    </Pressable>
  );
}
