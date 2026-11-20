import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { InfoHint } from '@/components/info-hint';
import { Screen } from '@/components/screen';
import { TabContentPadding } from '@/constants/theme';
import { trpc } from '@/lib/trpc';

export default function Stores() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const { data: stores } = useQuery(trpc.store.list.queryOptions());

  return (
    <Screen withBottomInset={false}>
      <FlatList
        data={stores ?? []}
        keyExtractor={(store) => store.id}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 24, paddingBottom: TabContentPadding }}
        ListHeaderComponent={
          <View className="gap-3 pb-4 pt-4">
            <Text className="text-3xl font-bold text-black dark:text-white">{t('storesTitle')}</Text>
            <InfoHint label={t('howItWorks')} text={t('howItWorksText')} />
          </View>
        }
        ListEmptyComponent={
          stores ? (
            <View className="gap-1 py-6">
              <Text className="text-base font-medium text-black dark:text-white">{t('emptyTitle')}</Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('emptyText')}</Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          stores ? (
            <View className="pt-4">
              <ActionButton label={t('newStore')} onPress={() => router.push('/create-store')} />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/store/[id]', params: { id: item.id } })}
            className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Text className="text-base font-medium text-black dark:text-white">{item.name}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('pending', { n: item.pending })}</Text>
          </Pressable>
        )}
      />
    </Screen>
  );
}
