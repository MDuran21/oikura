import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ShoppingCart } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { AddToList } from '@/features/shopping/add-to-list';
import { LineMenuSheet } from '@/features/shopping/line-menu-sheet';
import { ListHeader } from '@/features/shopping/list-header';
import { ListItems } from '@/features/shopping/list-items';
import { ListSuggestions } from '@/features/shopping/list-suggestions';
import { PurchaseLimitCard } from '@/features/shopping/purchase-limit-card';
import { ShoppingFooter } from '@/features/shopping/shopping-footer';
import { useBadDates } from '@/features/shopping/use-bad-dates';
import { useShoppingList } from '@/features/shopping/use-shopping-list';
import { notifyNow } from '@/lib/notifications';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

type Target = { id: string; name: string };

// La lista de la compra de una cesta. Una sola pantalla que cambia según el momento: preparando (con
// sugerencias, se apunta y se ajusta) o comprando (se tacha y se termina la compra).
export default function ShoppingListScreen() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { data: store } = useQuery(trpc.store.get.queryOptions({ id: storeId }));
  const list = useShoppingList(storeId);
  const badDates = useBadDates();

  // Con el máximo de compras abiertas en esta cesta no se empieza otra: se lleva a gestionar una, la que
  // menos tiene por ordenar (la más fácil de dejar resuelta) y, con empate, la más antigua.
  const openPurchases = useQuery(trpc.purchase.list.queryOptions());
  const easiestOpen = (openPurchases.data ?? [])
    .filter((p) => p.storeId === storeId)
    .sort((a, b) => a.toSort - b.toSort || new Date(a.finishedAt).getTime() - new Date(b.finishedAt).getTime())[0];
  const limitReached = store !== undefined && store.purchases >= store.maxPurchases;

  const [menuLine, setMenuLine] = useState<Target | null>(null);
  const [removeLine, setRemoveLine] = useState<Target | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const total = list.items?.length ?? 0;
  const ready = !list.loading && store !== undefined;
  const shopping = store?.shopping ?? false;
  // Mientras se añade, se quita o cambia el estado de la compra (empezar, terminar, cancelar) la lista no se
  // toca. Tachar y cambiar cantidades no bloquean entre sí, porque se tocan muchas veces seguidas.
  const changingState = list.starting || list.cancelling || list.finishing || list.removing.length > 0;
  const locked = changingState || list.adding;

  const startShopping = () =>
    list.startShopping(() => {
      // Simula el aviso que recibiría el resto del hogar (de momento solo local; sin permiso, no pasa nada).
      void notifyNow(t('startedContentTitle', { store: store?.name ?? '' }), t('startedContentBody')).catch(() => {});
    });

  return (
    <Screen>
      <ListHeader
        name={store?.name}
        shopping={shopping}
        count={
          list.items && store
            ? shopping
              ? t('shoppingProgress', { done: list.inCart.length, total })
              : t('listCount', { count: total })
            : null
        }
        onBack={() => router.back()}>
        <AddToList
          storeId={storeId}
          onAddNames={list.addNames}
          onAddExisting={list.addExisting}
          adding={list.adding}
          disabled={changingState}
        />
      </ListHeader>

      <ScrollView
        pointerEvents={locked ? 'none' : 'auto'}
        contentContainerStyle={{ gap: 24, paddingHorizontal: 24, paddingBottom: 48, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled">
        {ready && !shopping ? (
          <ListSuggestions
            items={list.suggestions}
            loading={list.suggestionsLoading}
            onAccept={list.acceptSuggestion}
            onDismiss={list.dismissSuggestion}
          />
        ) : null}

        {!ready ? (
          <View className="gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </View>
        ) : (
          <ListItems
            list={list}
            shopping={shopping}
            onRemove={setRemoveLine}
            onMenu={setMenuLine}
            onBadDate={badDates.mark}
          />
        )}

        {ready && total > 0 && !shopping && limitReached ? (
          <PurchaseLimitCard
            storeName={store?.name ?? ''}
            open={store?.purchases ?? 0}
            loading={easiestOpen === undefined}
            onGo={() =>
              easiestOpen && router.push({ pathname: '/sort/[purchaseId]', params: { purchaseId: easiestOpen.id } })
            }
          />
        ) : null}

        {ready && total > 0 && !shopping && !limitReached ? (
          <View className="gap-2">
            {list.startFailed ? (
              <Text className="text-sm text-red-600">
                {list.startErrorCode === 'PURCHASE_LIMIT' ? t('purchaseLimitError') : t('startError')}
              </Text>
            ) : null}
            <ActionButton
              icon={ShoppingCart}
              label={t('startShopping')}
              onPress={startShopping}
              disabled={list.busy}
              loading={list.starting}
            />
          </View>
        ) : null}

        {ready && shopping ? (
          <ShoppingFooter
            badDates={badDates.count > 0}
            inCart={list.inCart.length}
            busy={list.busy}
            finishing={list.finishing}
            cancelling={list.cancelling}
            onFinish={() => {
              list.resetFinish();
              setConfirmFinish(true);
            }}
            onCancel={() => {
              if (list.inCart.length > 0) {
                list.resetCancel();
                setConfirmCancel(true);
              } else {
                list.cancelShopping();
              }
            }}
          />
        ) : null}
      </ScrollView>

      <LineMenuSheet
        line={menuLine}
        onClose={() => setMenuLine(null)}
        onRemove={(line) => {
          setRemoveLine(line);
          setMenuLine(null);
        }}
      />

      <ConfirmDialog
        visible={removeLine !== null}
        title={t('removeTitle', { name: removeLine?.name ?? '' })}
        message={t('removeMessage')}
        confirmLabel={t('removeConfirm')}
        cancelLabel={t('cancel')}
        onCancel={() => setRemoveLine(null)}
        onConfirm={() => {
          if (removeLine) list.remove(removeLine.id);
          setRemoveLine(null);
        }}
      />

      <ConfirmDialog
        visible={confirmFinish}
        tone="default"
        title={t('finishTitle')}
        message={
          list.pending.length > 0
            ? t('finishMessagePending', { n: list.pending.length })
            : t('finishMessage', { n: list.inCart.length })
        }
        confirmLabel={t('finishConfirm')}
        cancelLabel={t('keepShopping')}
        loading={list.finishing}
        errorText={
          list.finishFailed ? (list.finishErrorCode === 'PURCHASE_LIMIT' ? t('purchaseLimitError') : t('finishError')) : null
        }
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() =>
          list.finish((purchaseId) => {
            setConfirmFinish(false);
            // Al terminar toca ordenar lo comprado.
            router.replace({ pathname: '/sort/[purchaseId]', params: { purchaseId } });
          })
        }
      />

      <ConfirmDialog
        visible={confirmCancel}
        title={t('cancelTitle')}
        message={t('cancelMessage')}
        confirmLabel={t('cancelConfirm')}
        cancelLabel={t('keepShopping')}
        loading={list.cancelling}
        errorText={list.cancelFailed ? t('cancelError') : null}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => list.cancelShopping(() => setConfirmCancel(false))}
      />
    </Screen>
  );
}
