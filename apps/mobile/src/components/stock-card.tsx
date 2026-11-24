import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ExpiryPill } from '@/components/expiry-pill';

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

export function StockCard({ name, emoji, quantity, onPress, locationName, opened, expiresAt, frozenAt }: Props) {
  const { t } = useTranslation('inventory');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="min-w-40 max-w-64 gap-2 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">
      <Text numberOfLines={2} className="text-base font-medium text-black dark:text-white">
        {name}
        {quantity && quantity > 1 ? `  ×${quantity}` : ''}
      </Text>
      <View className="flex-row items-center gap-1.5">
        {emoji ? <Text className="text-base">{emoji}</Text> : null}
        <Text numberOfLines={1} className="flex-1 text-sm text-neutral-500 dark:text-neutral-400">
          {opened ? `${locationName} · ${t('opened')}` : locationName}
        </Text>
      </View>
      <ExpiryPill expiresAt={expiresAt} frozenAt={frozenAt} />
    </Pressable>
  );
}
