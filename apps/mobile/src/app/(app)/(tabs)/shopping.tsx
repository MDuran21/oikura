import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FlatList, Text } from 'react-native';

import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { TabContentPadding } from '@/constants/theme';
import { StoreListCard } from '@/features/shopping/store-list-card';
import { StoreListCardSkeleton } from '@/features/shopping/store-list-card-skeleton';
import { trpc } from '@/lib/trpc';

// Una sección por cesta con el estado de su lista de la compra.
export default function Shopping() {
  const { t } = useTranslation('shopping');
  const { data: stores } = useQuery(trpc.store.list.queryOptions());

  return (
    <Screen withBottomInset={false}>
      <FlatList
        data={stores ?? []}
        keyExtractor={(store) => store.id}
        contentContainerStyle={{ gap: 24, paddingHorizontal: 24, paddingBottom: TabContentPadding }}
        ListHeaderComponent={
          <TabHeader
            title={t('title')}
            subtitle={t('listsSubtitle')}
            helpTitle={t('listsHelpTitle')}
            helpText={t('listsHelpText')}
          />
        }
        ListEmptyComponent={
          stores ? (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listsEmpty')}</Text>
          ) : (
            <StoreListCardSkeleton />
          )
        }
        renderItem={({ item }) => <StoreListCard list={item} />}
      />
    </Screen>
  );
}
