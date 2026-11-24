import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ExpiryPill } from '@/components/expiry-pill';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { useStockEntries } from '@/features/inventory/use-stock-entries';
import { StockActionsSheet } from '@/features/stock/stock-actions-sheet';
import { useRouter } from '@/lib/router';

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-4 py-3">
      <Text className="text-base text-neutral-500 dark:text-neutral-400">{label}</Text>
      <View className="flex-1 items-end">{children}</View>
    </View>
  );
}

const Value = ({ children }: { children: React.ReactNode }) => (
  <Text className="text-base text-black dark:text-white">{children}</Text>
);

// Detalle de una tanda de stock: lo que se sabe de ella y el menú de acciones.
export default function StockDetail() {
  const { t } = useTranslation('inventory');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const entries = useStockEntries();
  const entry = entries?.find((e) => e.id === id);
  const [menuOpen, setMenuOpen] = useState(false);

  // Si la tanda se acaba o se tira desde aquí, ya no hay nada que enseñar: se vuelve atrás.
  const gone = entries !== undefined && entry === undefined;
  useEffect(() => {
    if (gone) router.back();
  }, [gone, router]);

  const status = entry?.frozenAt ? t('filters.frozen') : entry?.status === 'opened' ? t('filters.opened') : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 20, padding: 24 }}>
        <View className="flex-row items-center justify-between gap-4">
          {entry ? (
            <Text className="flex-1 text-2xl font-bold text-black dark:text-white" numberOfLines={2}>
              {entry.emoji ? `${entry.emoji}  ` : ''}{entry.name}
            </Text>
          ) : (
            <Skeleton className="h-8 w-48 rounded-lg" />
          )}
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>

        {entry ? (
          <>
            <View className="rounded-2xl bg-neutral-100 px-4 dark:bg-neutral-800">
              <InfoRow label={t('detail.expiry')}>
                {entry.expiresAt || entry.frozenAt ? (
                  <ExpiryPill expiresAt={entry.expiresAt} frozenAt={entry.frozenAt} />
                ) : (
                  <Value>{t('detail.noDate')}</Value>
                )}
              </InfoRow>
              <InfoRow label={t('detail.quantity')}>
                <Value>{entry.quantity ?? 1}</Value>
              </InfoRow>
              <InfoRow label={t('detail.location')}>
                <Value>{entry.locationName}</Value>
              </InfoRow>
              <InfoRow label={t('detail.store')}>
                <Value>{entry.storeName}</Value>
              </InfoRow>
              {status ? (
                <InfoRow label={t('detail.state')}>
                  <Value>{status}</Value>
                </InfoRow>
              ) : null}
            </View>

            <ActionButton label={t('detail.actions')} onPress={() => setMenuOpen(true)} />
          </>
        ) : null}
      </ScrollView>

      <StockActionsSheet entry={menuOpen ? (entry ?? null) : null} onClose={() => setMenuOpen(false)} />
    </Screen>
  );
}
