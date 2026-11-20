import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { TabContentPadding } from '@/constants/theme';
import { trpc } from '@/lib/trpc';

// Esqueleto: aquí irá la lista de cada supermercado y el modo tienda.
export default function Shopping() {
  const { t } = useTranslation('shopping');
  const { data: stores } = useQuery(trpc.store.list.queryOptions());

  return (
    <Screen withBottomInset={false}>
      <FlatList
        data={stores ?? []}
        keyExtractor={(store) => store.id}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 24, paddingBottom: TabContentPadding }}
        ListHeaderComponent={
          <Text className="pb-4 pt-4 text-3xl font-bold text-black dark:text-white">{t('title')}</Text>
        }
        ListEmptyComponent={
          stores ? (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listsEmpty')}</Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Text className="text-base font-medium text-black dark:text-white">{item.name}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('pending', { n: item.pending })}</Text>
          </View>
        )}
      />
    </Screen>
  );
}
