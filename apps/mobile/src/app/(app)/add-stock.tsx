import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DiscardChangesDialog } from '@/components/discard-changes-dialog';
import { Screen } from '@/components/screen';
import { useCreateProductEntry } from '@/features/products/use-create-product-entry';
import { takeCreated } from '@/features/stock/created-for-stock';
import { PendingStockCard } from '@/features/stock/pending-stock-card';
import { ProductSearch } from '@/features/stock/product-search';
import { useSaveStock } from '@/features/stock/use-save-stock';
import { useStockDraft } from '@/features/stock/use-stock-draft';
import { isDateInputInvalid } from '@/lib/date-input';
import { trpc } from '@/lib/trpc';
import { useLeaveGuard } from '@/lib/use-leave-guard';
import { useRouter } from '@/lib/router';

const MAX_NAMES_IN_TOAST = 3;
const MAX_NAMES_IN_DIALOG = 3;

// Añadir al inventario productos que ya existen: se buscan, cada uno aparece como una card
// que se retoca (cantidad, ubicación, caducidad) y se guardan todas de golpe.
export default function AddStock() {
  const { t } = useTranslation('inventory');
  const { t: tc } = useTranslation('common');
  const router = useRouter();

  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const draft = useStockDraft();

  // Lo que se acaba de crear desde aquí ("Crear producto") vuelve como card, lista para retocar.
  useFocusEffect(
    useCallback(() => {
      for (const product of takeCreated()) draft.add(product);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Crear un producto que no está (desde el buscador): vuelve aquí como card.
  const creator = useCreateProductEntry({ forStock: true });

  const guard = useLeaveGuard(draft.cards.length > 0, false);
  const saver = useSaveStock(() => {
    // Al volver al inventario se enseña un aviso con un par de nombres de lo que se ha añadido.
    const names = draft.cards.map((c) => c.product.name);
    const shown = names.slice(0, MAX_NAMES_IN_TOAST).join(', ') + (names.length > MAX_NAMES_IN_TOAST ? '…' : '');
    const saved = names.length === 1 ? t('stock.savedOne', { name: shown }) : t('stock.savedMany', { names: shown });
    guard.allowLeaving();
    router.navigate({ pathname: '/inventory', params: { saved, savedAt: String(Date.now()) } });
  });

  const excludedIds = useMemo(() => draft.cards.map((c) => c.product.id), [draft.cards]);
  // Lo primero que impide guardar, para decirlo con el nombre del producto en vez de dejar el botón apagado sin más.
  const problem = (() => {
    for (const card of draft.cards) {
      if (card.locationId === null) return t('stock.missingLocation', { name: card.product.name });
      if (card.lots.some((l) => isDateInputInvalid(l.date))) return t('stock.fixDate', { name: card.product.name });
    }
    return null;
  })();
  const canSave = draft.cards.length > 0 && problem === null;

  // Comestibles a los que les falta alguna fecha de caducidad: se avisa antes de guardar.
  const [warning, setWarning] = useState(false);
  const withoutDate = draft.cards
    .filter((c) => c.product.category === 'food' && c.lots.some((l) => l.date.trim() === ''))
    .map((c) => c.product.name);
  const extraWithoutDate = withoutDate.length - MAX_NAMES_IN_DIALOG;
  const namesWithoutDate =
    withoutDate.slice(0, MAX_NAMES_IN_DIALOG).join(', ') +
    (extraWithoutDate > 0 ? ` ${t('stock.andMore', { n: extraWithoutDate })}` : '');
  const onSave = () => (withoutDate.length > 0 ? setWarning(true) : saver.save(draft.cards));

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
          <ProductSearch excludedIds={excludedIds} onPick={draft.add} onCreate={(name) => creator.start(name)} />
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

          {problem ? <Text className="text-sm text-neutral-500 dark:text-neutral-400">{problem}</Text> : null}
          {saver.failed ? <Text className="text-sm text-red-600">{t('stock.error')}</Text> : null}

          {draft.cards.length > 0 ? (
            <ActionButton
              label={t('stock.save')}
              onPress={onSave}
              disabled={!canSave}
              loading={saver.saving}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={warning}
        tone="default"
        title={t('stock.missingDatesTitle')}
        message={t('stock.missingDatesMessage', { names: namesWithoutDate })}
        confirmLabel={t('stock.saveAnyway')}
        cancelLabel={t('stock.reviewDates')}
        loading={saver.saving}
        onCancel={() => setWarning(false)}
        onConfirm={() => {
          setWarning(false);
          saver.save(draft.cards);
        }}
      />

      {creator.sheet}

      <DiscardChangesDialog visible={guard.confirming} onStay={guard.stay} onLeave={guard.leave} />
    </Screen>
  );
}
