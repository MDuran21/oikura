import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { HelpButton } from '@/components/help-button';
import { PlusButton } from '@/components/plus-button';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { Toast } from '@/components/toast';
import { TabContentPadding } from '@/constants/theme';
import { FiltersSheet } from '@/features/inventory/filters-sheet';
import { InventoryRow } from '@/features/inventory/inventory-row';
import { InventoryToolbar } from '@/features/inventory/inventory-toolbar';
import { SortSheet } from '@/features/inventory/sort-sheet';
import { useInventoryView } from '@/features/inventory/use-inventory-view';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

type SheetName = 'sort' | 'filters' | null;

export default function Inventory() {
  const { t } = useTranslation('inventory');
  const { expiry, saved, savedAt } = useLocalSearchParams<{ expiry?: string; saved?: string; savedAt?: string }>();
  const router = useRouter();
  const view = useInventoryView(expiry);
  // Los filtros ofrecen todas las ubicaciones y cestas que existen, no solo las que ya tienen algo.
  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  const [sheet, setSheet] = useState<SheetName>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  // Aviso al volver de añadir productos: llega por parámetro y `savedAt` distingue un guardado de otro.
  useEffect(() => {
    if (saved && savedAt) setToast({ id: Number(savedAt), text: saved });
  }, [saved, savedAt]);
  const closeSheet = () => setSheet(null);

  return (
    <Screen withBottomInset={false}>
      <View className="gap-3 px-6 pb-3 pt-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Text className="text-2xl font-bold text-black dark:text-white">{t('title')}</Text>
            <HelpButton
              label={t('helpTitle')}
              paragraphs={[t('helpWhat'), t('helpVsStores'), t('helpVsLists'), t('helpHowIn')]}
            />
          </View>
          <PlusButton label={t('add.title')} onPress={() => router.push('/add-stock')} />
        </View>

        <InventoryToolbar
          query={view.query}
          onQueryChange={view.setQuery}
          sort={view.sort}
          activeCount={view.activeCount}
          onOpenSort={() => setSheet('sort')}
          onOpenFilters={() => setSheet('filters')}
          onClearFilters={view.clearFilters}
        />
      </View>

      <FlatList
        // Mientras se busca o filtra, la lista se sustituye por skeletons.
        data={view.refreshing ? [] : (view.items ?? [])}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TabContentPadding }}
        onEndReached={view.loadMore}
        onEndReachedThreshold={0.6}
        ListFooterComponent={view.loadingMore ? <ActivityIndicator className="py-4" /> : undefined}
        ItemSeparatorComponent={() => <View className="mx-6 h-px bg-neutral-200 dark:bg-neutral-800" />}
        ListEmptyComponent={
          view.loading || view.refreshing ? (
            <View className="gap-2 px-6 py-3">
              {Array.from({ length: 10 }, (_, i) => i).map((i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </View>
          ) : view.failed ? (
            <Pressable onPress={view.retry} className="px-6 py-6">
              <Text className="text-base text-red-600">{t('stock.searchError')}</Text>
            </Pressable>
          ) : (
            <Text className="px-6 py-6 text-base text-neutral-500 dark:text-neutral-400">
              {view.unfiltered ? t('empty') : t('noResults')}
            </Text>
          )
        }
        renderItem={({ item }) => (
          <InventoryRow item={item} onPress={() => router.push({ pathname: '/stock/[id]', params: { id: item.id } })} />
        )}
      />

      <SortSheet visible={sheet === 'sort'} value={view.sort} onSelect={view.setSort} onClose={closeSheet} />
      <FiltersSheet
        visible={sheet === 'filters'}
        filters={view.filters}
        locationOptions={(locations ?? []).map((l) => l.name)}
        storeOptions={(stores ?? []).map((s) => s.name)}
        onApply={(filters) => {
          view.setFilters(filters);
          closeSheet();
        }}
        onClose={closeSheet}
      />
      <Toast key={toast?.id} message={toast?.text ?? null} onHide={() => setToast(null)} />
    </Screen>
  );
}
