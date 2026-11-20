import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ActionButton } from '@/components/action-button';
import { useTicketEntry } from '@/lib/use-ticket-entry';
import { trpc } from '@/lib/trpc';

export default function StoreDetail() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [creating, setCreating] = useState(false);
  const openTicket = useTicketEntry();

  const { data: store } = useQuery(trpc.store.get.queryOptions({ id }));
  const { data: products } = useQuery(trpc.product.list.queryOptions({ storeId: id }));

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 24, padding: 24 }}>
        <View className="gap-3">
          <View className="flex-row items-center justify-between gap-4">
            <Text className="flex-1 text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {store?.name ?? ''}
            </Text>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
            </Pressable>
          </View>
          <View className="flex-row items-center justify-between gap-4">
            <Text className="text-base text-neutral-500 dark:text-neutral-400">
              {store ? t('productCount', { n: store.productCount }) : ''}
            </Text>
            <ActionButton compact label={t('createProduct')} onPress={() => setCreating(true)} />
          </View>
        </View>

        <View className="gap-3">
          <Text className="text-lg font-semibold text-black dark:text-white">{t('storeProducts')}</Text>
          {products && products.length > 0 ? (
            <View className="gap-2">
              {products.map((p) => (
                <View key={p.id} className="rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                  <Text className="text-base text-black dark:text-white">{p.name}</Text>
                </View>
              ))}
            </View>
          ) : products ? (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('noProducts')}</Text>
          ) : null}
        </View>
      </ScrollView>

      <Sheet visible={creating} title={t('chooseMethod')} onClose={() => setCreating(false)}>
        <View className="gap-3">
          <Pressable
            onPress={() => {
              setCreating(false);
              router.push({ pathname: '/create-product', params: { storeId: id } });
            }}
            className="gap-1 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Text className="text-base font-semibold text-black dark:text-white">{t('methodVoice')}</Text>
            <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('methodVoiceText')}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setCreating(false);
              openTicket();
            }}
            className="gap-1 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Text className="text-base font-semibold text-black dark:text-white">{t('methodTicket')}</Text>
            <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('methodTicketText')}</Text>
          </Pressable>
        </View>
      </Sheet>
    </Screen>
  );
}
