import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { useProductSearch } from '@/features/products/use-product-search';
import { trpc } from '@/lib/trpc';

const PAGE_SIZE = 30;

export default function StoreDetail() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: store } = useQuery(trpc.store.get.queryOptions({ id }));
  // Los productos de la cesta, de página en página: se cargan más al acercarte al final.
  const products = useProductSearch('', { storeId: id, pageSize: PAGE_SIZE });

  const header = (
    <View className="gap-6 pb-3">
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
      <Text className="text-lg font-semibold text-black dark:text-white">{t('storeProducts')}</Text>
    </View>
  );

  return (
    <Screen>
      <FlatList
        data={products.items}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ gap: 8, padding: 24 }}
        ListHeaderComponent={header}
        onEndReached={products.loadMore}
        onEndReachedThreshold={0.6}
        renderItem={({ item: p }) => (
          <View className="rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Text className="text-base text-black dark:text-white">
              {p.emoji ? `${p.emoji}  ` : ''}
              {p.name}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          products.loading ? (
            <View className="gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </View>
          ) : products.failed ? (
            <Pressable onPress={products.retry}>
              <Text className="text-base text-red-600">{t('searchError')}</Text>
            </Pressable>
          ) : (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('noProducts')}</Text>
          )
        }
        ListFooterComponent={products.loadingMore ? <ActivityIndicator className="py-3" /> : undefined}
      />
    </Screen>
  );
}
