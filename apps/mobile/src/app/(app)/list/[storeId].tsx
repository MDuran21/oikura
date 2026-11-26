import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ShoppingCart, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { notifyNow } from '@/lib/notifications';
import { AddToList } from '@/features/shopping/add-to-list';
import { ListRow } from '@/features/shopping/list-row';
import { ListSuggestions } from '@/features/shopping/list-suggestions';
import { ShopRow } from '@/features/shopping/shop-row';
import { useShoppingList } from '@/features/shopping/use-shopping-list';
import { trpc } from '@/lib/trpc';
import { useIconColors } from '@/lib/use-icon-colors';
import { useRouter } from '@/lib/router';

type Line = { id: string; name: string; emoji: string | null; quantity: number };

function SectionTitle({ label, count, hint }: { label: string; count: number; hint?: string }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-2">
        <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">{label}</Text>
        <View className="rounded-full bg-neutral-200 px-2 py-0.5 dark:bg-neutral-700">
          <Text className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">{count}</Text>
        </View>
      </View>
      {hint ? <Text className="text-sm text-neutral-500 dark:text-neutral-400">{hint}</Text> : null}
    </View>
  );
}

export default function ShoppingListScreen() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const icons = useIconColors();
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { data: store } = useQuery(trpc.store.get.queryOptions({ id: storeId }));
  const list = useShoppingList(storeId);
  // Con el máximo de compras abiertas en esta cesta no se empieza otra: se lleva a gestionar una.
  const openPurchases = useQuery(trpc.purchase.list.queryOptions());
  // La que menos tiene por ordenar (la más fácil de dejar resuelta); con empate, la más antigua.
  const easiestOpen = (openPurchases.data ?? [])
    .filter((p) => p.storeId === storeId)
    .sort((a, b) => a.toSort - b.toSort || new Date(a.finishedAt).getTime() - new Date(b.finishedAt).getTime())[0];
  const limitReached = store !== undefined && store.purchases >= store.maxPurchases;

  // Línea con el menú abierto y línea pendiente de confirmar que se quita.
  const [menuLine, setMenuLine] = useState<{ id: string; name: string } | null>(null);
  const [removeLine, setRemoveLine] = useState<{ id: string; name: string } | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  // Líneas cuya fecha de caducidad está mal: mientras haya alguna no se puede terminar la compra.
  const [badDates, setBadDates] = useState<Set<string>>(new Set());
  const markBadDate = useCallback((id: string, bad: boolean) => {
    setBadDates((prev) => {
      if (prev.has(id) === bad) return prev;
      const next = new Set(prev);
      if (bad) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const total = list.items?.length ?? 0;
  const ready = !list.loading && store !== undefined;
  const shopping = store?.shopping ?? false;
  // Líneas de texto apuntándose ahora: se enseñan como esqueletos en su sitio hasta que llegan.
  const addingText = list.addingText;
  const lineSkeletons = Array.from({ length: addingText }, (_, i) => <Skeleton key={`adding-${i}`} className="h-14 rounded-xl" />);
  // Igual con un producto ya creado: aparece su esqueleto en "Tus productos" (o en lo que falta por coger).
  const addingProduct = list.addingProduct;
  // Mientras se añade, se quita o cambia el estado de la compra (empezar, terminar, cancelar) la lista no se
  // toca. Tachar y cambiar cantidades no bloquean entre sí, porque se tocan muchas veces seguidas.
  const changingState = list.starting || list.cancelling || list.finishing || list.removing.length > 0;
  const locked = changingState || list.adding;
  const productSkeletons = Array.from({ length: addingProduct }, (_, i) => <Skeleton key={`adding-product-${i}`} className="h-14 rounded-xl" />);

  const renderPrepare = (lines: Line[]) =>
    lines.map((item) => (
      <ListRow
        key={item.id}
        item={item}
        onQuantityChange={(quantity) => list.setQuantity(item.id, quantity)}
        onRemove={() => setRemoveLine({ id: item.id, name: item.name })}
        removing={list.removing.includes(item.id)}
      />
    ));

  const renderShop = (lines: NonNullable<typeof list.items>) =>
    lines.map((item) => (
      <ShopRow
        key={item.id}
        item={item}
        onToggle={() => list.toggleInCart(item.id, !item.inCart)}
        onMenu={() => setMenuLine({ id: item.id, name: item.name })}
        onExpiry={(expiresOn) => list.setExpiry(item.id, expiresOn)}
        removing={list.removing.includes(item.id)}
        onInvalidChange={(bad) => markBadDate(item.id, bad)}
      />
    ));

  return (
    <Screen>
      <View className="gap-4 px-6 pb-3 pt-6" style={{ zIndex: 20 }}>
  <View className="flex-row items-start justify-between gap-4">
    <View className="flex-1 gap-1">
      <View className="flex-row items-center gap-2">
        {store ? (
          <Text className="shrink text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
            {store.name}
          </Text>
        ) : (
          <Skeleton className="h-8 w-44 rounded-lg" />
        )}
        {shopping ? (
          <View className="rounded-full bg-green-100 px-2.5 py-1 dark:bg-green-950">
            <Text className="text-xs font-medium text-green-700 dark:text-green-300">{t('statusPill')}</Text>
          </View>
        ) : null}
      </View>
      {list.items && store ? (
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {shopping
            ? t('shoppingProgress', { done: list.inCart.length, total })
            : t('listCount', { count: total })}
        </Text>
      ) : null}
    </View>
    <Pressable onPress={() => router.back()} hitSlop={8}>
      <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
    </Pressable>
  </View>

  <AddToList
    storeId={storeId}
    onAddNames={list.addNames}
    onAddExisting={list.addExisting}
    adding={list.adding}
    disabled={changingState}
  />

      </View>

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
        ) : total === 0 && addingText === 0 && addingProduct === 0 ? (
          <View className="gap-1 py-2">
            <Text className="text-base font-medium text-black dark:text-white">{t('listEmptyTitle')}</Text>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listEmptyText')}</Text>
          </View>
        ) : shopping ? (
          <>
            {list.pending.length > 0 || addingText > 0 || addingProduct > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('toGrab')} count={list.pending.length} />
                <View className="gap-2">
                  {renderShop(list.pending)}
                  {productSkeletons}
                  {lineSkeletons}
                </View>
              </View>
            ) : null}

            {list.inCart.length > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('inCartTitle')} count={list.inCart.length} />
                <View className="gap-2">{renderShop(list.inCart)}</View>
              </View>
            ) : null}
          </>
        ) : (
          <>
            {list.associated.length > 0 || addingProduct > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('yourProducts')} count={list.associated.length} />
                <View className="gap-2">
                  {renderPrepare(list.associated)}
                  {productSkeletons}
                </View>
              </View>
            ) : null}

            {list.loose.length > 0 || addingText > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('others')} count={list.loose.length} hint={t('othersHint')} />
                <View className="gap-2">
                  {renderPrepare(list.loose)}
                  {lineSkeletons}
                </View>
              </View>
            ) : null}
          </>
        )}

        {ready && total > 0 && !shopping && limitReached ? (
          <View collapsable={false} className="gap-3 rounded-2xl bg-amber-50 p-4 dark:bg-amber-950">
            <Text className="text-base font-semibold text-black dark:text-white">{t('purchaseLimitTitle')}</Text>
            <Text className="text-sm text-neutral-600 dark:text-neutral-300">
              {t('purchaseLimitText', { count: store?.purchases ?? 0, store: store?.name ?? '' })}
            </Text>
            <ActionButton
              label={t('purchaseLimitAction')}
              loading={easiestOpen === undefined}
              onPress={() =>
                easiestOpen && router.push({ pathname: '/sort/[purchaseId]', params: { purchaseId: easiestOpen.id } })
              }
            />
          </View>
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
              onPress={() =>
                list.startShopping(() => {
                  // Simula el aviso que recibiría el resto del hogar (de momento solo local; sin permiso, no pasa nada).
                  void notifyNow(
                    t('startedContentTitle', { store: store?.name ?? '' }),
                    t('startedContentBody'),
                  ).catch(() => {});
                })
              }
              disabled={list.busy}
              loading={list.starting}
            />
          </View>
        ) : null}

        {ready && shopping ? (
          <View className="gap-3">
            {badDates.size > 0 ? <Text className="text-sm text-red-600">{t('finishBadDates')}</Text> : null}
            {list.inCart.length > 0 ? (
              <ActionButton
                disabled={badDates.size > 0 || list.busy}
                label={t('finishShopping')}
                onPress={() => {
                  list.resetFinish();
                  setConfirmFinish(true);
                }}
                loading={list.finishing}
              />
            ) : null}
            <Pressable
              onPress={() => {
                if (list.inCart.length > 0) {
                  list.resetCancel();
                  setConfirmCancel(true);
                } else {
                  list.cancelShopping();
                }
              }}
              disabled={list.cancelling || list.busy}
              hitSlop={8}
              className="items-center py-2">
              {list.cancelling ? (
                <ActivityIndicator />
              ) : (
                <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('cancelShopping')}</Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <Sheet visible={menuLine !== null} title={menuLine?.name ?? ''} onClose={() => setMenuLine(null)}>
        <Pressable
          onPress={() => {
            setRemoveLine(menuLine);
            setMenuLine(null);
          }}
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3.5 dark:bg-neutral-800">
          <Trash2 size={20} color="#dc2626" />
          <Text className="text-base text-red-600 dark:text-red-400">{t('dontWant')}</Text>
        </Pressable>
      </Sheet>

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
