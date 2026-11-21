import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Mic, Receipt } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { Sheet } from '@/components/sheet';
import { ActionButton } from '@/components/action-button';
import { useIconColors } from '@/lib/use-icon-colors';
import { useTicketEntry } from '@/lib/use-ticket-entry';
import { trpc } from '@/lib/trpc';

export default function StoreDetail() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [creating, setCreating] = useState(false);
  const openTicket = useTicketEntry();
  const icons = useIconColors();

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
            <ActionButton compact label={t('createProduct')} onPress={() => setCreating(true)} />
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

      <Sheet visible={creating} title={t('chooseMethod')} onClose={() => setCreating(false)}>
        <View className="gap-3">
          <Pressable
            onPress={() => {
              setCreating(false);
              router.push({ pathname: '/create-product', params: { storeId: id } });
            }}
            className="flex-row items-center gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Mic size={22} color={icons.strong} />
            <View className="flex-1 gap-1">
              <Text className="text-base font-semibold text-black dark:text-white">{t('methodVoice')}</Text>
              <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('methodVoiceText')}</Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => {
              setCreating(false);
              openTicket();
            }}
            className="flex-row items-center gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Receipt size={22} color={icons.strong} />
            <View className="flex-1 gap-1">
              <Text className="text-base font-semibold text-black dark:text-white">{t('methodTicket')}</Text>
              <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('methodTicketText')}</Text>
            </View>
          </Pressable>
        </View>
      </Sheet>
    </Screen>
  );
}
