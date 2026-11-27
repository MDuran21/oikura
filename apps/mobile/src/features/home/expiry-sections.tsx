import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ExpiryHints } from '@/components/expiry-hints';
import { Section } from '@/components/section';
import { Skeleton } from '@/components/skeleton';
import { useStockEntries, type StockEntry } from '@/features/inventory/use-stock-entries';
import { groupByExpiry } from '@/lib/expiry';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

import { StockCarousel } from './stock-carousel';

// Lo caducado (solo si hay) y lo que caduca pronto. Sin nada en casa, una explicación de los colores.
export function ExpirySections({ onSelect }: { onSelect: (item: StockEntry) => void }) {
  const { t } = useTranslation('home');
  const router = useRouter();
  const entries = useStockEntries();
  // También se recarga (esqueleto) cuando el inventario cambia por algo hecho fuera de esta pantalla.
  const { isFetching } = useQuery(trpc.stock.list.queryOptions());
  const { expired, upcoming } = useMemo(() => groupByExpiry(entries ?? []), [entries]);

  if (entries === undefined || isFetching) {
    return (
      <Section title={t('soon')}>
        <View className="gap-2 px-6">
          <Skeleton className="h-24 rounded-xl" />
        </View>
      </Section>
    );
  }

  if (entries.length === 0) {
    return (
      <Section title={t('soon')}>
        <ExpiryHints />
      </Section>
    );
  }

  return (
    <>
      {expired.length > 0 ? (
        <Section title={t('expired')}>
          <StockCarousel entries={expired} onSelect={onSelect} />
        </Section>
      ) : null}
      <Section
        title={t('soon')}
        actionLabel={t('seeAll')}
        onAction={() => router.push({ pathname: '/inventory', params: { expiry: 'soon' } })}>
        {upcoming.length > 0 ? (
          <StockCarousel entries={upcoming} onSelect={onSelect} />
        ) : (
          <Text className="px-6 text-base text-neutral-500 dark:text-neutral-400">{t('nothingSoon')}</Text>
        )}
      </Section>
    </>
  );
}
