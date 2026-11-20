import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { HelpButton } from '@/components/help-button';
import { Screen } from '@/components/screen';
import { TabContentPadding } from '@/constants/theme';
import { useShowHelp } from '@/lib/help-preference';
import { trpc } from '@/lib/trpc';

type ListStatus = 'writing' | 'shopping' | 'review';

const STATUS_STYLES: Record<ListStatus, { box: string; text: string }> = {
  writing: { box: 'bg-neutral-200 dark:bg-neutral-700', text: 'text-neutral-700 dark:text-neutral-200' },
  shopping: { box: 'bg-green-100 dark:bg-green-950', text: 'text-green-700 dark:text-green-300' },
  review: { box: 'bg-amber-100 dark:bg-amber-950', text: 'text-amber-700 dark:text-amber-300' },
};

const STATUS_LABELS: Record<ListStatus, string> = {
  writing: 'statusWriting',
  shopping: 'statusShopping',
  review: 'statusReview',
};

function StatusPill({ status }: { status: ListStatus }) {
  const { t } = useTranslation('shopping');
  const styles = STATUS_STYLES[status];

  return (
    <View className={`rounded-full px-2.5 py-1 ${styles.box}`}>
      <Text className={`text-xs font-medium ${styles.text}`}>{t(STATUS_LABELS[status])}</Text>
    </View>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-base text-neutral-600 dark:text-neutral-300">{label}</Text>
      {children}
    </View>
  );
}

// Una sección por cesta. El estado se deduce de los datos: con productos en el carro se está
// comprando; con stock recién comprado sin confirmar toca ordenar; si no, solo se va apuntando.
export default function Shopping() {
  const { t } = useTranslation('shopping');
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  const [helpOpen, setHelpOpen] = useState(false);
  const showHelp = useShowHelp();

  return (
    <Screen withBottomInset={false}>
      <FlatList
        data={stores ?? []}
        keyExtractor={(store) => store.id}
        contentContainerStyle={{ gap: 24, paddingHorizontal: 24, paddingBottom: TabContentPadding }}
        ListHeaderComponent={
          <View className="gap-3 pt-4">
            <View className="flex-row items-center gap-3">
              <Text className="text-2xl font-bold text-black dark:text-white">{t('title')}</Text>
              <HelpButton label={t('listsHelpTitle')} onPress={() => setHelpOpen((o) => !o)} />
            </View>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listsSubtitle')}</Text>
            {showHelp && helpOpen ? (
              <View className="gap-1 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">
                <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">{t('listsHelpTitle')}</Text>
                <Text className="text-sm text-neutral-700 dark:text-neutral-300">{t('listsHelpText')}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          stores ? (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listsEmpty')}</Text>
          ) : undefined
        }
        renderItem={({ item }) => {
          const status: ListStatus = item.inCart > 0 ? 'shopping' : item.drafts > 0 ? 'review' : 'writing';
          return (
            <View className="gap-3">
              <Text className="text-xl font-semibold text-black dark:text-white" numberOfLines={1}>
                {item.name}
              </Text>
              <View className="gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
                <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
                  {t('listCardTitle')}
                </Text>
                <Row label={t('listStatus')}>
                  <StatusPill status={status} />
                </Row>
                <Row label={t('listProducts')}>
                  <Text className="text-base font-medium text-black dark:text-white">{item.pending}</Text>
                </Row>
                {status === 'shopping' ? (
                  <Row label={t('listInCart')}>
                    <Text className="text-base font-medium text-black dark:text-white">{item.inCart}</Text>
                  </Row>
                ) : null}
                {status === 'review' ? (
                  <Row label={t('listToConfirm')}>
                    <Text className="text-base font-medium text-black dark:text-white">{item.drafts}</Text>
                  </Row>
                ) : null}
              </View>
            </View>
          );
        }}
      />
    </Screen>
  );
}
