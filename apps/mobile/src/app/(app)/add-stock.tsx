import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { DiscardChangesDialog } from '@/components/discard-changes-dialog';
import { Screen } from '@/components/screen';
import { PendingStockCard } from '@/features/stock/pending-stock-card';
import { ProductSearch } from '@/features/stock/product-search';
import { useSaveStock } from '@/features/stock/use-save-stock';
import { useStockDraft } from '@/features/stock/use-stock-draft';
import { isDateInputInvalid } from '@/lib/date-input';
import { trpc } from '@/lib/trpc';
import { useLeaveGuard } from '@/lib/use-leave-guard';

// Añadir al inventario productos que ya existen: se buscan, cada uno aparece como una card
// que se retoca (cantidad, ubicación, caducidad) y se guardan todas de golpe.
export default function AddStock() {
  const { t } = useTranslation('inventory');
  const { t: tc } = useTranslation('common');
  const router = useRouter();

  const { data: products } = useQuery(trpc.product.list.queryOptions());
  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const draft = useStockDraft();

  const guard = useLeaveGuard(draft.cards.length > 0, false);
  const saver = useSaveStock(() => {
    guard.allowLeaving();
    router.back();
  });

  const excludedIds = useMemo(() => draft.cards.map((c) => c.product.id), [draft.cards]);
  const canSave =
    draft.cards.length > 0 &&
    draft.cards.every((c) => c.locationId !== null && !c.lots.some((l) => isDateInputInvalid(l.date)));

  return (
    <Screen>
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <View className="gap-4 px-6 pb-3 pt-6" style={{ zIndex: 20 }}>
          <View className="flex-row items-center justify-between">
            <Text className="text-2xl font-bold text-black dark:text-white">{t('stock.title')}</Text>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
            </Pressable>
          </View>
          <ProductSearch products={products} excludedIds={excludedIds} onPick={draft.add} />
        </View>

        <ScrollView
          contentContainerStyle={{ gap: 16, paddingHorizontal: 24, paddingBottom: 48, paddingTop: 8 }}
          keyboardShouldPersistTaps="handled">
          {draft.cards.length === 0 ? (
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('stock.emptyHint')}</Text>
          ) : (
            draft.cards.map((card) => (
              <PendingStockCard key={card.product.id} card={card} locations={locations} draft={draft} />
            ))
          )}

          {saver.failed ? <Text className="text-sm text-red-600">{t('stock.error')}</Text> : null}

          {draft.cards.length > 0 ? (
            <ActionButton
              label={t('stock.save')}
              onPress={() => saver.save(draft.cards)}
              disabled={!canSave}
              loading={saver.saving}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <DiscardChangesDialog visible={guard.confirming} onStay={guard.stay} onLeave={guard.leave} />
    </Screen>
  );
}
