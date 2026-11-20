import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { trpc } from '@/lib/trpc';

export default function StoreDetail() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [confirming, setConfirming] = useState(false);

  const { data: store } = useQuery(trpc.store.get.queryOptions({ id }));
  const { data: products } = useQuery(trpc.product.list.queryOptions({ storeId: id }));

  const remove = useMutation(
    trpc.store.delete.mutationOptions({
      onSuccess: async () => {
        setConfirming(false);
        await queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() });
        router.back();
      },
      onError: () => setConfirming(false),
    }),
  );

  const hasProducts = (store?.productCount ?? 0) > 0;

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900">
      <Stack.Screen options={{ title: store?.name ?? '' }} />

      <ScrollView contentContainerStyle={{ gap: 24, padding: 24 }}>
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

        <View className="gap-2 pt-4">
          <Pressable
            onPress={() => setConfirming(true)}
            disabled={!store || hasProducts}
            className={`items-center rounded-xl border border-red-600 py-3 ${!store || hasProducts ? 'opacity-40' : ''}`}>
            <Text className="text-base font-semibold text-red-600">{t('deleteStore')}</Text>
          </Pressable>
          {hasProducts ? (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('deleteBlocked')}</Text>
          ) : null}
          {remove.isError ? <Text className="text-sm text-red-600">{t('deleteError')}</Text> : null}
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        title={t('deleteTitle')}
        message={t('deleteMessage', { name: store?.name ?? '' })}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onConfirm={() => remove.mutate({ id })}
        onCancel={() => setConfirming(false)}
        loading={remove.isPending}
      />
    </View>
  );
}
