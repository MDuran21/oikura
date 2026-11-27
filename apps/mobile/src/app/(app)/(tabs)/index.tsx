import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { Skeleton } from '@/components/skeleton';
import { TabContentPadding } from '@/constants/theme';
import { ExpirySections } from '@/features/home/expiry-sections';
import { GuideCard } from '@/features/home/guide-card';
import { ShoppingNowSection } from '@/features/home/shopping-now-section';
import { ToBuySection } from '@/features/home/to-buy-section';
import { ToManageSection } from '@/features/home/to-manage-section';
import type { StockEntry } from '@/features/inventory/use-stock-entries';
import { useCreateProductEntry } from '@/features/products/use-create-product-entry';
import { StockActionsSheet } from '@/features/stock/stock-actions-sheet';
import { SuggestionDeck } from '@/features/suggestions/suggestion-deck';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

// Inicio: lo que está pasando con las compras, lo que caduca, sugerencias y lo que hay por comprar.
// La primera vez, unas cards guían a crear la primera cesta y el primer producto.
export default function Home() {
  const { t } = useTranslation('home');
  const router = useRouter();
  const { data: household } = useQuery(trpc.household.getCurrent.queryOptions());
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  const [selected, setSelected] = useState<StockEntry | null>(null);
  const creator = useCreateProductEntry();

  const noStores = stores?.length === 0;
  // Ya hay cestas pero ningún producto: se invita a crear el primero.
  const noProducts = (stores?.length ?? 0) > 0 && (stores ?? []).every((s) => s.products === 0);

  return (
    <Screen withBottomInset={false}>
      <ScrollView contentContainerStyle={{ gap: 28, paddingBottom: TabContentPadding }}>
        <View className="flex-row items-center justify-between px-6 pt-4">
          {household === undefined ? (
            <Skeleton className="h-8 w-44 rounded-lg" />
          ) : (
            <Text className="flex-1 text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {household?.name ?? t('title')}
            </Text>
          )}
        </View>

        <ShoppingNowSection />
        <ToManageSection />

        {noStores ? (
          <GuideCard title={t('firstStoreTitle')} text={t('firstStoreText')}>
            <ActionButton label={t('firstStoreButton')} onPress={() => router.push('/create-store')} />
          </GuideCard>
        ) : null}

        {noProducts ? (
          <GuideCard title={t('firstProductTitle')} text={t('firstProductText')}>
            <ActionButton label={t('firstProductButton')} onPress={() => creator.start()} />
          </GuideCard>
        ) : null}

        <ExpirySections onSelect={setSelected} />

        <Section title={t('suggestions.title')}>
          <SuggestionDeck />
        </Section>

        <ToBuySection stores={stores} />
      </ScrollView>

      {creator.sheet}

      <StockActionsSheet
        entry={selected}
        onClose={() => setSelected(null)}
        onView={() => {
          const id = selected?.id;
          setSelected(null);
          if (id) router.push({ pathname: '/stock/[id]', params: { id } });
        }}
      />
    </Screen>
  );
}
