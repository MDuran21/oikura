import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, Text, View } from 'react-native';

import { PlusButton } from '@/components/plus-button';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { TabContentPadding } from '@/constants/theme';
import { StoreActions } from '@/features/stores/store-actions';
import { StoreRowsSkeleton } from '@/features/stores/store-row-skeleton';
import { useStoreActions } from '@/features/stores/use-store-actions';
import { trpc } from '@/lib/trpc';

export default function Stores() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  const actions = useStoreActions();

  return (
    <Screen withBottomInset={false}>
      <FlatList
        data={stores ?? []}
        keyExtractor={(store) => store.id}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 24, paddingBottom: TabContentPadding }}
        ListHeaderComponent={
          <TabHeader
            bottomSpace
            title={t('storesTitle')}
            subtitle={t('storesSubtitle')}
            helpTitle={t('howItWorks')}
            helpText={t('howItWorksText')}
            action={stores ? <PlusButton label={t('newStore')} onPress={() => router.push('/create-store')} /> : null}
          />
        }
        ListEmptyComponent={
          stores ? (
            <View className="gap-1 py-6">
              <Text className="text-base font-medium text-black dark:text-white">{t('emptyTitle')}</Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('emptyText')}</Text>
            </View>
          ) : (
            <StoreRowsSkeleton />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/store/[id]', params: { id: item.id } })}
            onLongPress={() => actions.openMenu(item)}
            className="gap-0.5 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Text className="text-base font-medium text-black dark:text-white">{item.name}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">
              {t('productCount', { count: item.products })}
            </Text>
          </Pressable>
        )}
      />

      <StoreActions actions={actions} />
    </Screen>
  );
}
