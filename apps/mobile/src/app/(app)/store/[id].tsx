import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Link, Search, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { InfoDialog } from '@/components/info-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import {
  ProductFiltersSheet,
  countProductFilters,
  type ProductFilters,
} from '@/features/products/product-filters-sheet';
import { useProductSearch } from '@/features/products/use-product-search';
import { useIconColors } from '@/lib/use-icon-colors';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

const PAGE_SIZE = 30;
const SKELETONS = 9;

export default function StoreDetail() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: store } = useQuery(trpc.store.get.queryOptions({ id }));
  // Aviso de qué significa el icono de enlazado.
  const [linkInfo, setLinkInfo] = useState(false);
  const icons = useIconColors();
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<ProductFilters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterCount = countProductFilters(filters);
  // Los productos de la cesta, buscados y filtrados en el servidor, de página en página.
  const products = useProductSearch(text, { storeId: id, pageSize: PAGE_SIZE, ...filters });
  // Primera carga, o buscando / filtrando: la lista se sustituye por skeletons.
  const showSkeleton = products.loading || products.refreshing;

  const header = (
    <View className="gap-2 px-6 pb-3 pt-6">
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-4">
          {store ? (
            <Text className="flex-1 text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {store.name}
            </Text>
          ) : (
            <Skeleton className="h-8 w-48 rounded-lg" />
          )}
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>
        <View className="flex-row items-center justify-between gap-4">
          {store ? (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">
              {t('productCount', { count: store.productCount })}
            </Text>
          ) : (
            <Skeleton className="h-5 w-32 rounded-lg" />
          )}
          <ActionButton
            compact
            label={t('createProduct')}
            onPress={() => router.push({ pathname: '/create-product', params: { storeId: id } })}
          />
        </View>
      </View>
      <View className="gap-3">
        <Text className="text-lg font-semibold text-black dark:text-white">{t('storeProducts')}</Text>
        <View className="flex-row gap-2">
          <View className="flex-1 justify-center">
            <View className="absolute left-3 z-10">
              <Search size={18} color={icons.muted} />
            </View>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('storeSearch')}
              placeholderTextColor="#9ca3af"
              autoCorrect={false}
              className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </View>
          <Pressable
            onPress={() => setFiltersOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('productFilters')}
            className="flex-row items-center gap-2 rounded-lg bg-neutral-100 px-3 dark:bg-neutral-800">
            <SlidersHorizontal size={16} color={icons.strong} />
            <Text className="text-sm text-black dark:text-white">
              {t('productFilters')}
              {filterCount > 0 ? ` (${filterCount})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <Screen>
      {header}
      <FlatList
        data={showSkeleton ? [] : products.items}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 24, paddingBottom: 24 }}
        onEndReached={products.loadMore}
        onEndReachedThreshold={0.6}
        renderItem={({ item: p }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}
            className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Text numberOfLines={2} className="flex-1 text-base text-black dark:text-white">
              {p.emoji ? `${p.emoji}  ` : ''}
              {p.name}
            </Text>
            {p.linked ? (
              <Pressable
                onPress={() => setLinkInfo(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('linkedTitle')}>
                <Link size={18} color="#16a34a" />
              </Pressable>
            ) : null}
          </Pressable>
        )}
        ListEmptyComponent={
          showSkeleton ? (
            <View className="gap-2">
              {Array.from({ length: SKELETONS }, (_, i) => i).map((i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </View>
          ) : products.failed ? (
            <Pressable onPress={products.retry}>
              <Text className="text-base text-red-600">{t('searchError')}</Text>
            </Pressable>
          ) : (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">
              {text.trim() === '' && filterCount === 0 ? t('noProducts') : t('noProductMatches')}
            </Text>
          )
        }
        ListFooterComponent={products.loadingMore ? <ActivityIndicator className="py-3" /> : undefined}
        keyboardShouldPersistTaps="handled"
      />

      <ProductFiltersSheet
        visible={filtersOpen}
        filters={filters}
        onApply={(next) => {
          setFilters(next);
          setFiltersOpen(false);
        }}
        onClose={() => setFiltersOpen(false)}
      />
      <InfoDialog
        visible={linkInfo}
        title={t('linkedTitle')}
        paragraphs={[t('linkedText')]}
        closeLabel={tc('close')}
        onClose={() => setLinkInfo(false)}
      />
    </Screen>
  );
}
