import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { AddToList } from '@/features/shopping/add-to-list';
import { ListRow } from '@/features/shopping/list-row';
import { ListSuggestions } from '@/features/shopping/list-suggestions';
import { useShoppingList } from '@/features/shopping/use-shopping-list';
import { trpc } from '@/lib/trpc';

type Line = { id: string; name: string; emoji: string | null; quantity: number };

function SectionTitle({ label, count, hint }: { label: string; count: number; hint?: string }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-2">
        <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">{label}</Text>
        <View className="rounded-full bg-neutral-200 px-2 py-0.5 dark:bg-neutral-700">
          <Text className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">{count}</Text>
        </View>
      </View>
      {hint ? <Text className="text-sm text-neutral-500 dark:text-neutral-400">{hint}</Text> : null}
    </View>
  );
}

export default function ShoppingListScreen() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { data: store } = useQuery(trpc.store.get.queryOptions({ id: storeId }));
  const list = useShoppingList(storeId);

  const total = list.items?.length ?? 0;

  const renderLines = (lines: Line[]) =>
    lines.map((item) => (
      <ListRow
        key={item.id}
        item={item}
        onQuantityChange={(quantity) => list.setQuantity(item.id, quantity)}
        onRemove={() => list.remove(item.id)}
        removing={list.removing.includes(item.id)}
      />
    ));

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 24, padding: 24 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-start justify-between gap-4">
          <View className="flex-1 gap-0.5">
            {store ? (
              <Text className="text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
                {store.name}
              </Text>
            ) : (
              <Skeleton className="h-8 w-44 rounded-lg" />
            )}
            {list.items ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">
                {t('listCount', { count: total })}
              </Text>
            ) : null}
          </View>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>

        <ListSuggestions
          items={list.suggestions}
          onAccept={list.acceptSuggestion}
          onDismiss={list.dismissSuggestion}
        />

        <AddToList
          suggestable={list.suggestable}
          onAddNames={list.addNames}
          onAddExisting={list.addExisting}
          adding={list.adding}
        />

        {list.loading ? (
          <View className="gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </View>
        ) : total === 0 ? (
          <View className="gap-1 py-2">
            <Text className="text-base font-medium text-black dark:text-white">{t('listEmptyTitle')}</Text>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listEmptyText')}</Text>
          </View>
        ) : (
          <>
            {list.associated.length > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('yourProducts')} count={list.associated.length} />
                <View className="gap-2">{renderLines(list.associated)}</View>
              </View>
            ) : null}

            {list.loose.length > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('others')} count={list.loose.length} hint={t('othersHint')} />
                <View className="gap-2">{renderLines(list.loose)}</View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
