import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ExpiryPill } from '@/components/expiry-pill';
import { daysUntil } from '@/lib/expiry';
import type { InventoryEntry } from '@/lib/inventory-view';

export function InventoryRow({ item, onPress }: { item: InventoryEntry; onPress?: () => void }) {
  const { t } = useTranslation('inventory');

  return (
    <Pressable onPress={onPress} className="flex-row items-center justify-between gap-3 px-6 py-3">
      <Text className="w-8 text-center text-2xl">{item.emoji ?? '•'}</Text>
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1} className="text-base text-black dark:text-white">
          {item.name}
          {item.quantity && item.quantity > 1 ? `  ×${item.quantity}` : ''}
        </Text>
        <Text numberOfLines={1} className="text-sm text-neutral-500 dark:text-neutral-400">
          {item.status === 'opened' ? `${item.locationName} · ${t('opened')}` : item.locationName}
          {item.status === 'draft' ? ` · ${t('filters.draft').toLowerCase()}` : ''}
          {item.frozenAt ? ` · ${t('expiry.frozenSince', { days: -daysUntil(item.frozenAt) })}` : ''}
        </Text>
      </View>
      <ExpiryPill expiresAt={item.expiresAt} frozenAt={item.frozenAt} />
    </Pressable>
  );
}
