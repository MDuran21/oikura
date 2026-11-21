import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { AddToList } from '@/features/shopping/add-to-list';
import { ListRow } from '@/features/shopping/list-row';
import { useShoppingList } from '@/features/shopping/use-shopping-list';
import { trpc } from '@/lib/trpc';

export default function ShoppingListScreen() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { data: store } = useQuery(trpc.store.get.queryOptions({ id: storeId }));
  const list = useShoppingList(storeId);
  const [confirmFinish, setConfirmFinish] = useState(false);

  const total = list.items?.length ?? 0;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 20, padding: 24 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between gap-4">
          {store ? (
            <Text className="flex-1 text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {store.name}
            </Text>
          ) : (
            <Skeleton className="h-8 w-44 rounded-lg" />
          )}
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>

        <AddToList
          suggestable={list.suggestable}
          onAddNames={list.addNames}
          onAddExisting={list.addExisting}
          adding={list.adding}
        />

        {list.loading ? (
          <View className="gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 rounded-xl" />
            ))}
          </View>
        ) : total === 0 ? (
          <View className="gap-1 py-6">
            <Text className="text-base font-medium text-black dark:text-white">{t('listEmptyTitle')}</Text>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listEmptyText')}</Text>
          </View>
        ) : (
          <>
            {list.inCart.length > 0 ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">
                {t('listProgress', { done: list.inCart.length, total })}
              </Text>
            ) : null}

            {list.pending.length > 0 ? (
              <View className="gap-2">
                <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
                  {t('listPending')}
                </Text>
                {list.pending.map((item) => (
                  <ListRow
                    key={item.id}
                    item={item}
                    onToggle={() => list.toggleInCart(item.id, true)}
                    onQuantityChange={(quantity) => list.setQuantity(item.id, quantity)}
                    onRemove={() => list.remove(item.id)}
                  />
                ))}
              </View>
            ) : null}

            {list.inCart.length > 0 ? (
              <View className="gap-2">
                <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
                  {t('listInCartSection')}
                </Text>
                {list.inCart.map((item) => (
                  <ListRow
                    key={item.id}
                    item={item}
                    onToggle={() => list.toggleInCart(item.id, false)}
                    onQuantityChange={(quantity) => list.setQuantity(item.id, quantity)}
                    onRemove={() => list.remove(item.id)}
                  />
                ))}
              </View>
            ) : null}

            {list.finishFailed ? <Text className="text-sm text-red-600">{t('finishError')}</Text> : null}

            {list.inCart.length > 0 ? (
              <ActionButton
                label={t('finishShopping')}
                onPress={() => setConfirmFinish(true)}
                loading={list.finishing}
              />
            ) : null}
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmFinish}
        tone="default"
        title={t('finishTitle')}
        message={
          list.pending.length > 0
            ? t('finishMessagePending', { n: list.pending.length })
            : t('finishMessage', { n: list.inCart.length })
        }
        confirmLabel={t('finishConfirm')}
        cancelLabel={t('cancel')}
        loading={list.finishing}
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() => {
          setConfirmFinish(false);
          list.finish();
        }}
      />
    </Screen>
  );
}
