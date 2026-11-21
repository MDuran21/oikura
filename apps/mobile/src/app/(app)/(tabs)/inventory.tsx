import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { PlusButton } from '@/components/plus-button';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { TabContentPadding } from '@/constants/theme';
import { AddSheet } from '@/features/inventory/add-sheet';
import { FiltersSheet } from '@/features/inventory/filters-sheet';
import { InventoryRow } from '@/features/inventory/inventory-row';
import { InventoryToolbar } from '@/features/inventory/inventory-toolbar';
import { SortSheet } from '@/features/inventory/sort-sheet';
import { useInventoryView } from '@/features/inventory/use-inventory-view';
import { useStockEntries } from '@/features/inventory/use-stock-entries';

type SheetName = 'sort' | 'filters' | 'add' | null;

export default function Inventory() {
  const { t } = useTranslation('inventory');
  const { expiry } = useLocalSearchParams<{ expiry?: string }>();
  const entries = useStockEntries();
  const view = useInventoryView(entries ?? [], expiry);
  const [sheet, setSheet] = useState<SheetName>(null);
  const closeSheet = () => setSheet(null);

  return (
    <Screen withBottomInset={false}>
      <View className="gap-3 px-6 pb-3 pt-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-bold text-black dark:text-white">{t('title')}</Text>
          <PlusButton label={t('add.title')} onPress={() => setSheet('add')} />
        </View>

        <InventoryToolbar
          query={view.query}
          onQueryChange={view.setQuery}
          sort={view.sort}
          activeCount={view.activeCount}
          activeFilters={view.activeFilters}
          onRemoveFilter={(f) => view.toggleFilter(f.group, f.value)}
          onOpenSort={() => setSheet('sort')}
          onOpenFilters={() => setSheet('filters')}
        />
      </View>

      <FlatList
        data={view.items}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TabContentPadding }}
        ItemSeparatorComponent={() => <View className="mx-6 h-px bg-neutral-200 dark:bg-neutral-800" />}
        ListEmptyComponent={
          entries === undefined ? (
            <View className="gap-2 px-6 py-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </View>
          ) : (
            <Text className="px-6 py-6 text-base text-neutral-500 dark:text-neutral-400">
              {entries.length === 0 ? t('empty') : t('noResults')}
            </Text>
          )
        }
        renderItem={({ item }) => <InventoryRow item={item} />}
      />

      <SortSheet visible={sheet === 'sort'} value={view.sort} onSelect={view.setSort} onClose={closeSheet} />
      <FiltersSheet
        visible={sheet === 'filters'}
        filters={view.filters}
        locationOptions={view.locationOptions}
        storeOptions={view.storeOptions}
        activeCount={view.activeCount}
        onToggle={view.toggleFilter}
        onClear={view.clearFilters}
        onClose={closeSheet}
      />
      <AddSheet visible={sheet === 'add'} onClose={closeSheet} />
    </Screen>
  );
}
