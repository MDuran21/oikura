import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { ExpiryPill } from '@/components/expiry-pill';
import { Screen } from '@/components/screen';
import { daysUntil } from '@/lib/expiry';
import { MOCK_STOCK, type MockStockItem } from '@/mocks/home';

// Con fecha primero (lo más urgente arriba), luego congelados, luego sin fecha.
function sortKey(item: MockStockItem): number {
  if (item.frozenAt) return 10_000;
  if (item.expiresAt) return daysUntil(item.expiresAt);
  return 20_000;
}

export default function Inventory() {
  const { t } = useTranslation('inventory');

  const items = useMemo(() => [...MOCK_STOCK].sort((a, b) => sortKey(a) - sortKey(b)), []);

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <Text className="px-6 pb-4 pt-4 text-3xl font-bold text-black dark:text-white">{t('title')}</Text>
        }
        contentContainerStyle={{ paddingBottom: 32 }}
        ItemSeparatorComponent={() => <View className="mx-6 h-px bg-neutral-200 dark:bg-neutral-800" />}
        renderItem={({ item }) => (
          <View className="flex-row items-center justify-between gap-3 px-6 py-3">
            <View className="flex-1 gap-0.5">
              <Text numberOfLines={1} className="text-base text-black dark:text-white">
                {item.name}
              </Text>
              <Text numberOfLines={1} className="text-sm text-neutral-500 dark:text-neutral-400">
                {item.status === 'opened' ? `${item.locationName} · ${t('opened')}` : item.locationName}
                {item.frozenAt ? ` · ${t('expiry.frozenSince', { days: -daysUntil(item.frozenAt) })}` : ''}
              </Text>
            </View>
            <ExpiryPill expiresAt={item.expiresAt} frozenAt={item.frozenAt} />
          </View>
        )}
      />
    </Screen>
  );
}
