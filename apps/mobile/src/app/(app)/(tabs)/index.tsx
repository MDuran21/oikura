import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { StockCard } from '@/components/stock-card';
import { groupByExpiry } from '@/lib/expiry';
import { trpc } from '@/lib/trpc';
import { MOCK_PENDING, MOCK_STOCK, type MockStockItem } from '@/mocks/home';

const CAROUSEL_STYLE = { gap: 12, paddingHorizontal: 24 } as const;

function Carousel({ entries }: { entries: { item: MockStockItem }[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={CAROUSEL_STYLE}>
      {entries.map(({ item }) => (
        <StockCard
          key={item.id}
          name={item.name}
          locationName={item.locationName}
          opened={item.status === 'opened'}
          expiresAt={item.expiresAt}
          frozenAt={item.frozenAt}
        />
      ))}
    </ScrollView>
  );
}

export default function Home() {
  const { t } = useTranslation('home');
  const router = useRouter();
  const { data: household } = useQuery(trpc.household.getCurrent.queryOptions());
  const { data: stores } = useQuery(trpc.store.list.queryOptions());

  const { expired, upcoming } = useMemo(() => groupByExpiry(MOCK_STOCK), []);
  const { drafts, withoutExpiry } = MOCK_PENDING;

  // Sin cestas no se puede subir un ticket: primero se crea la primera.
  const openTicket = () => {
    if (stores?.length === 0) router.push({ pathname: '/create-store', params: { next: '/ticket' } });
    else router.push('/ticket');
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 28, paddingBottom: 32 }}>
        <View className="flex-row items-center justify-between px-6 pt-4">
          <Text className="flex-1 text-3xl font-bold text-black dark:text-white" numberOfLines={1}>
            {household?.name ?? t('title')}
          </Text>
          <Pressable onPress={() => router.push('/notifications')} hitSlop={8}>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('notifications')}</Text>
          </Pressable>
        </View>

        <View className="flex-row gap-3 px-6">
          <View className="flex-1">
            <ActionButton label={t('speak')} onPress={() => router.push('/voice')} />
          </View>
          <View className="flex-1">
            <ActionButton label={t('ticket')} onPress={openTicket} />
          </View>
        </View>

        {expired.length > 0 ? (
          <Section title={t('expired')}>
            <Carousel entries={expired} />
          </Section>
        ) : null}

        <Section title={t('soon')} actionLabel={t('seeAll')} onAction={() => router.push('/inventory')}>
          {upcoming.length > 0 ? (
            <Carousel entries={upcoming} />
          ) : (
            <Text className="px-6 text-base text-neutral-500 dark:text-neutral-400">{t('nothingSoon')}</Text>
          )}
        </Section>

        <Section title={t('shopping')} actionLabel={t('seeAll')} onAction={() => router.push('/shopping')}>
          {stores?.length === 0 ? (
            <View className="mx-6 gap-3 rounded-xl border border-neutral-200 p-4 dark:border-neutral-700">
              <Text className="text-base text-neutral-600 dark:text-neutral-300">{t('noStores')}</Text>
              <ActionButton label={t('createFirstStore')} onPress={() => router.push('/create-store')} />
            </View>
          ) : (
            <View className="gap-2 px-6">
              {(stores ?? []).map((store) => (
                <Pressable
                  key={store.id}
                  onPress={() => router.push('/shopping')}
                  className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                  <Text className="text-base font-medium text-black dark:text-white">{store.name}</Text>
                  <Text className="text-sm text-neutral-500 dark:text-neutral-400">
                    {t('pending', { n: store.pending })}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </Section>

        {drafts + withoutExpiry > 0 ? (
          <Section title={t('toComplete')}>
            <View className="mx-6 gap-1 rounded-xl border border-neutral-200 p-4 dark:border-neutral-700">
              {drafts > 0 ? (
                <Text className="text-base text-black dark:text-white">{t('drafts', { n: drafts })}</Text>
              ) : null}
              {withoutExpiry > 0 ? (
                <Text className="text-base text-black dark:text-white">{t('noExpiry', { n: withoutExpiry })}</Text>
              ) : null}
            </View>
          </Section>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
