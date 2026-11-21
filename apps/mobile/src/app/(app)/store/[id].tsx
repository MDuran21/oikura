import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { ActionButton } from '@/components/action-button';
import { trpc } from '@/lib/trpc';

export default function StoreDetail() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: store } = useQuery(trpc.store.get.queryOptions({ id }));
  const { data: products } = useQuery(trpc.product.list.queryOptions({ storeId: id }));

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 24, padding: 24 }}>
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
            <ActionButton compact label={t('createProduct')} onPress={() => router.push({ pathname: '/create-product', params: { storeId: id } })} />
          </View>
        </View>

        <View className="gap-3">
          <Text className="text-lg font-semibold text-black dark:text-white">{t('storeProducts')}</Text>
          {products && products.length > 0 ? (
            <View className="gap-2">
              {products.map((p) => (
                <View key={p.id} className="rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                  <Text className="text-base text-black dark:text-white">
                    {p.emoji ? `${p.emoji}  ` : ''}
                    {p.name}
                  </Text>
                </View>
              ))}
            </View>
          ) : products ? (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('noProducts')}</Text>
          ) : (
            <View className="gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12 rounded-xl" />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
