import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { Toast } from '@/components/toast';
import { AssociateSheet } from '@/features/shopping/associate-sheet';
import { CreateProductSheet } from '@/features/shopping/create-product-sheet';
import { LooseLineCard } from '@/features/shopping/loose-line-card';
import { purchaseDate } from '@/features/shopping/purchase-label';
import { clearSortDraft, flushSortDraft, loadSortDraft, saveSortDraft } from '@/features/shopping/sort-draft-store';
import { TicketCard } from '@/features/shopping/ticket-card';
import { useSortPurchase } from '@/features/shopping/use-sort-purchase';
import { PendingStockCard } from '@/features/stock/pending-stock-card';
import { useStockDraft, type DraftProduct } from '@/features/stock/use-stock-draft';
import { TicketPhotosSheet } from '@/features/ticket/ticket-photos-sheet';
import { startTicket, takePurchaseNotice, type TicketPhoto } from '@/features/ticket/ticket-runner';
import { ticketErrorKey, useTicket } from '@/features/ticket/use-ticket';
import { isDateInputInvalid, isoToInput, parseDateInput } from '@/lib/date-input';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

const MAX_NAMES_IN_DIALOG = 3;
// Fotos como máximo al empezar un ticket.
const MAX_TICKET_PHOTOS = 4;

type Target = { id: string; name: string };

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

// Ordenar una compra: cada línea acaba en el inventario con su ubicación y su caducidad, y se puede
// comprobar todo con el ticket. Lo que dejes sin resolver sigue pendiente para otro momento. Cuando
// ya no queda nada, la compra se cierra (sola si su ticket está aplicado; si no, a mano).
export default function SortPurchase() {
  const { t, i18n } = useTranslation('shopping');
  const { t: ti } = useTranslation('inventory');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  // El tipo por defecto de la navegación no conoce 'beforeRemove', que sí existe en tiempo de ejecución.
  const navigation = useNavigation() as unknown as {
    addListener: (type: 'beforeRemove', listener: (e: { preventDefault: () => void }) => void) => () => void;
  };
  const { purchaseId } = useLocalSearchParams<{ purchaseId: string }>();

  const purchase = useQuery(trpc.purchase.get.queryOptions({ id: purchaseId }));
  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const sorter = useSortPurchase(purchaseId);
  // Lo que se llevaba ajustado a mano de esta compra (si se salió antes), para seguir igual.
  const [stored] = useState(() => loadSortDraft(purchaseId));
  const draft = useStockDraft(stored?.cards);
  const ticket = useTicket(purchaseId);

  const [creating, setCreating] = useState<Target | null>(null);
  const [associating, setAssociating] = useState<Target | null>(null);
  const [ignoring, setIgnoring] = useState<Target | null>(null);
  const [warning, setWarning] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  // Avisos que deja la página del ticket (p. ej. al aplicarlo), para verlos al volver aquí.
  useFocusEffect(
    useCallback(() => {
      const text = takePurchaseNotice(purchaseId);
      if (text) setToast({ id: Date.now(), text });
    }, [purchaseId]),
  );

  // Mientras se guarda o se cierra no se puede salir de la página (ni con el gesto o el botón atrás).
  // `leaving` deja pasar la navegación propia que se hace al terminar con éxito.
  const leaving = useRef(false);
  const busyRef = useRef(false);
  useEffect(() => {
    return navigation.addListener('beforeRemove', (e) => {
      if (busyRef.current && !leaving.current) e.preventDefault();
    });
  }, [navigation]);
  // Solo se guarda lo que has aceptado: dar luz verde a cada card.
  const [accepted, setAccepted] = useState<Set<string>>(() => new Set(stored?.accepted ?? []));
  // Cards plegadas: también se recuerdan al salir y volver.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(stored?.collapsed ?? []));
  const toggleCollapsed = (productId: string) =>
    setCollapsed((all) => {
      const next = new Set(all);
      if (!next.delete(productId)) next.add(productId);
      return next;
    });
  const toggleAccepted = (productId: string) =>
    setAccepted((all) => {
      const next = new Set(all);
      if (!next.delete(productId)) next.add(productId);
      return next;
    });

  // Subir el ticket: se eligen las fotos aquí, se crea en el servidor y se pasa a su página, donde se
  // ve cómo se lee. A partir de ahí sigue solo aunque salgas.
  const [photosOpen, setPhotosOpen] = useState(false);
  const [startingTicket, setStartingTicket] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const openTicket = () => {
    setOpening(true);
    router.push({ pathname: '/ticket/[purchaseId]', params: { purchaseId } });
  };
  // Al volver de la pantalla del ticket el botón vuelve a estar listo.
  useFocusEffect(
    useCallback(() => {
      setOpening(false);
    }, []),
  );
  const readPhotos = async (photos: TicketPhoto[]) => {
    setStartingTicket(true);
    setStartError(null);
    try {
      await startTicket(purchaseId, photos);
      setPhotosOpen(false);
      openTicket();
    } catch (error) {
      setStartError(t(ticketErrorKey(error instanceof Error ? error.message : null) ?? 'ticketError'));
    } finally {
      setStartingTicket(false);
    }
  };

  // Las líneas con producto pasan a ser cards de stock, una sola vez cada una.
  const seenLines = useRef(new Set<string>(Object.keys(stored?.seen ?? {})));
  // Cantidad con la que se vio cada línea, para aplicar solo la diferencia cuando el ticket la cambia:
  // así lo que hayas ajustado a mano (fechas, tandas, ubicación) se conserva.
  const seenQuantity = useRef(new Map<string, number>(Object.entries(stored?.seen ?? {})));
  // Réplica reactiva de seenLines: indica cuándo las cards ya están montadas.
  const [processed, setProcessed] = useState<Set<string>>(() => new Set(Object.keys(stored?.seen ?? {})));
  useEffect(() => {
    if (!sorter.loaded) return;
    // Lo que ya no está por ordenar (se guardó o se quitó, aquí o en otro móvil) sale del borrador.
    const present = new Set(sorter.lines.map((l) => l.id));
    for (const id of [...seenLines.current]) {
      if (!present.has(id)) {
        seenLines.current.delete(id);
        seenQuantity.current.delete(id);
      }
    }
    const productsLeft = new Set(sorter.lines.flatMap((l) => (l.productId ? [l.productId] : [])));
    for (const card of draft.cards) if (!productsLeft.has(card.product.id)) draft.remove(card.product.id);

    for (const line of sorter.lines) {
      if (line.productId === null || !seenLines.current.has(line.id)) continue;
      const before = seenQuantity.current.get(line.id);
      if (before !== undefined && before !== line.quantity) {
        draft.shiftQuantity(line.productId, line.quantity - before);
      }
      seenQuantity.current.set(line.id, line.quantity);
    }

    const fresh = sorter.lines.filter((l) => l.productId !== null && !seenLines.current.has(l.id));
    if (fresh.length === 0) return;

    const grouped = new Map<string, { product: DraftProduct; lots: { quantity: number; date: string | null }[] }>();
    for (const line of fresh) {
      seenLines.current.add(line.id);
      seenQuantity.current.set(line.id, line.quantity);
      const productId = line.productId as string;
      const lot = { quantity: line.quantity, date: line.expiresOn ? isoToInput(line.expiresOn) : null };

      const nonFood = (line.category ?? 'food') !== 'food';

      // Si ya hay card de ese producto, la línea nueva se suma como otra tanda (o, si no caduca, a su cantidad).
      if (draft.cards.some((c) => c.product.id === productId)) {
        if (nonFood) draft.addQuantity(productId, lot.quantity);
        else draft.addLotWith(productId, lot.quantity, lot.date ?? '');
        continue;
      }
      const group = grouped.get(productId);
      if (group) {
        const first = group.lots[0];
        if (nonFood && first) group.lots[0] = { ...first, quantity: first.quantity + lot.quantity };
        else group.lots.push(lot);
      } else {
        grouped.set(productId, {
          product: {
            id: productId,
            name: line.name,
            emoji: line.emoji,
            storeName: line.storeName,
            category: line.category ?? 'food',
            defaultLocationId: line.defaultLocationId,
            shelfLifeDays: line.shelfLifeDays,
            openedShelfLifeDays: line.openedShelfLifeDays,
          },
          lots: [lot],
        });
      }
    }
    for (const { product, lots } of grouped.values()) draft.add(product, lots);
    setProcessed(new Set(seenLines.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorter.lines, sorter.loaded]);

  // Todo lo que tocas a mano se guarda solo en el móvil: salir o cerrar la app no lo pierde.
  useEffect(() => {
    if (!sorter.loaded) return;
    saveSortDraft(purchaseId, {
      cards: draft.cards,
      accepted: [...accepted],
      seen: Object.fromEntries(seenQuantity.current),
      // Solo las de cards que siguen ahí.
      collapsed: [...collapsed].filter((id) => draft.cards.some((c) => c.product.id === id)),
    });
  }, [draft.cards, accepted, collapsed, sorter.lines, sorter.loaded, purchaseId]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushSortDraft(purchaseId);
    });
    return () => {
      sub.remove();
      flushSortDraft(purchaseId);
    };
  }, [purchaseId]);

  busyRef.current = sorter.saving || sorter.closing;
  const toSave = draft.cards.filter((c) => accepted.has(c.product.id));

  // Lo primero que impide guardar lo aceptado, dicho con el nombre del producto.
  const problem = (() => {
    for (const card of toSave) {
      if (card.locationId === null) return ti('stock.missingLocation', { name: card.product.name });
      if (card.lots.some((l) => isDateInputInvalid(l.date))) return ti('stock.fixDate', { name: card.product.name });
    }
    return null;
  })();
  const canSave = toSave.length > 0 && problem === null;

  // Comestibles a los que les falta alguna fecha: se avisa antes de guardar.
  const withoutDate = toSave
    .filter((c) => c.product.category === 'food' && c.lots.some((l) => l.date.trim() === ''))
    .map((c) => c.product.name);
  const extra = withoutDate.length - MAX_NAMES_IN_DIALOG;
  const namesWithoutDate =
    withoutDate.slice(0, MAX_NAMES_IN_DIALOG).join(', ') + (extra > 0 ? ` ${ti('stock.andMore', { n: extra })}` : '');

  const save = () => {
    const names = toSave.map((c) => c.product.name);
    const savedIds = toSave.map((c) => c.product.id);
    sorter.save(
      {
        purchaseId,
        items: toSave.map((card) => ({
          productId: card.product.id,
          // La pantalla no deja guardar mientras falte alguna ubicación.
          locationId: card.locationId as string,
          lineIds: sorter.lines.filter((l) => l.productId === card.product.id).map((l) => l.id),
          lots: card.lots.map((lot) => ({
            quantity: lot.quantity,
            expiresOn: card.product.category === 'food' ? parseDateInput(lot.date)?.iso : undefined,
          })),
        })),
      },
      (result) => {
        savedIds.forEach((id) => draft.remove(id));
        setAccepted(new Set());
        const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
        const saved = names.length === 1 ? ti('stock.savedOne', { name: shown }) : ti('stock.savedMany', { names: shown });
        // La compra quedó cerrada (todo ordenado y con su ticket aplicado): se va al inventario.
        if (result.closed) {
          leaving.current = true;
          router.navigate({ pathname: '/inventory', params: { saved, savedAt: String(Date.now()) } });
          return;
        }
        // Si no, se sigue aquí: o queda algo por ordenar, o toca cerrarla (con o sin ticket).
        setToast({ id: Date.now(), text: saved });
      },
    );
  };

  const onSave = () => (withoutDate.length > 0 ? setWarning(true) : save());

  const close = () =>
    sorter.close(() => {
      setConfirmClose(false);
      leaving.current = true;
      router.back();
    });
  // Cerrar siempre se confirma (no tiene vuelta atrás). Con un ticket a medias se avisa además de que
  // se descartará.
  const ticketInProgress = ticket.phase !== 'none' && ticket.phase !== 'applied';
  const onClose = () => {
    sorter.resetClose();
    setConfirmClose(true);
  };

  // Hasta que las cards de lo asociado no están montadas (tardan más) se sigue mostrando el skeleton.
  const cardsReady = sorter.lines.every((l) => l.productId === null || processed.has(l.id));
  const info = purchase.data;
  const gone = purchase.isError;
  const closed = info?.closedAt != null;
  // Solo se olvida el borrador si la compra se cerró o ya no existe (un fallo de red no cuenta).
  const notFound = purchase.error?.message === 'PURCHASE_NOT_FOUND';
  useEffect(() => {
    if (closed || notFound) clearSortDraft(purchaseId);
  }, [closed, notFound, purchaseId]);
  const ready = gone || closed || (!sorter.loading && info !== undefined && locations !== undefined && cardsReady && !ticket.loading);
  const total = sorter.lines.length;
  const progress = {
    current: Math.min((ticket.ticket?.photosRead ?? 0) + 1, ticket.ticket?.photosTotal ?? 1),
    total: ticket.ticket?.photosTotal ?? 1,
    pairing: ticket.pairing,
  };
  const ticketCard = (closing: boolean) => (
    <TicketCard
      phase={ticket.phase}
      progress={progress}
      closing={closing}
      onUpload={() => {
        setStartError(null);
        setPhotosOpen(true);
      }}
      onOpen={openTicket}
      opening={opening}
    />
  );

  return (
    <Screen>
      <View className="gap-1 px-6 pb-3 pt-6">
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1 gap-0.5">
            <Text className="text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {t('sortTitle')}
            </Text>
            {info ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {info.storeName} · {purchaseDate(info.finishedAt, i18n.language)}
              </Text>
            ) : gone ? null : (
              <Skeleton className="h-4 w-40 rounded-md" />
            )}
            {info && !closed && !sorter.loading ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {t('sortCount', { count: total })}
              </Text>
            ) : null}
          </View>
          <Pressable onPress={() => router.back()} hitSlop={8} disabled={sorter.saving || sorter.closing}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        pointerEvents={sorter.saving || sorter.closing ? 'none' : 'auto'}
        style={{ opacity: sorter.saving ? 0.6 : 1 }}
        contentContainerStyle={{ gap: 24, paddingHorizontal: 24, paddingBottom: 48, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled">
        {!ready ? (
          <View className="gap-3">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </View>
        ) : gone || closed ? (
          // La compra ya no está (se borró su cesta) o se cerró (aquí o en otro móvil).
          <View className="gap-4 py-2">
            <View className="gap-1">
              <Text className="text-base font-medium text-black dark:text-white">
                {gone ? t('purchaseGoneTitle') : t('purchaseClosedTitle')}
              </Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">
                {gone ? t('purchaseGoneText') : t('purchaseClosedText')}
              </Text>
            </View>
            <ActionButton label={tc('back')} onPress={() => router.back()} />
          </View>
        ) : total === 0 ? (
          // Todo ordenado: último paso, comprobarla con el ticket si quieres y cerrarla.
          <View className="gap-4 py-2">
            <View className="gap-1">
              <Text className="text-base font-medium text-black dark:text-white">{t('sortDoneTitle')}</Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">
                {ticketInProgress ? t('sortDoneTicketText') : t('sortDoneText')}
              </Text>
            </View>
            {ticketCard(true)}
            {sorter.closeFailed && !confirmClose ? (
              <Text className="text-sm text-red-600">{t('closePurchaseError')}</Text>
            ) : null}
            <Pressable
              onPress={onClose}
              disabled={sorter.closing}
              accessibilityRole="button"
              className={`items-center rounded-xl border border-neutral-300 py-3 dark:border-neutral-700 ${
                sorter.closing ? 'opacity-50' : ''
              }`}>
              <Text className="text-base font-medium text-black dark:text-white">{t('closePurchase')}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {ticketCard(false)}
            <Text className="text-2xl font-bold text-black dark:text-white">{t('sortManual')}</Text>
            {ticketInProgress ? (
              <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('sortLockedByTicket')}</Text>
            ) : null}
            {/* Con un ticket en marcha se termina primero el ticket: lo de a mano se ve, pero no se toca. */}
            <View
              pointerEvents={ticketInProgress ? 'none' : 'auto'}
              style={{ opacity: ticketInProgress ? 0.45 : 1 }}
              className="gap-6">
            {draft.cards.length > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('sortToSave')} count={draft.cards.length} />
                <View className="gap-4">
                  {draft.cards.map((card) => (
                    <PendingStockCard
                      key={card.product.id}
                      card={card}
                      locations={locations}
                      draft={draft}
                      accepted={accepted.has(card.product.id)}
                      onToggleAccepted={() => toggleAccepted(card.product.id)}
                      collapsed={collapsed.has(card.product.id)}
                      onToggleCollapsed={() => toggleCollapsed(card.product.id)}
                      emoji={sorter.lines.find((l) => l.productId === card.product.id)?.emoji}
                      onRemove={() => {
                        // Quitar una card aquí borra sus líneas de la compra.
                        sorter.lines
                          .filter((l) => l.productId === card.product.id)
                          .forEach((l) => sorter.ignore(l.id, () => undefined));
                        draft.remove(card.product.id);
                      }}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {sorter.loose.length > 0 ? (
              <View className="gap-3">
                <SectionTitle label={t('sortLoose')} count={sorter.loose.length} hint={t('sortLooseHint')} />
                <View className="gap-3">
                  {sorter.loose.map((line) => (
                    <LooseLineCard
                      key={line.id}
                      line={line}
                      onCreate={() => {
                        sorter.resetCreate();
                        setCreating({ id: line.id, name: line.name });
                      }}
                      onAssociate={() => setAssociating({ id: line.id, name: line.name })}
                      onIgnore={() => setIgnoring({ id: line.id, name: line.name })}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {draft.cards.length > 0 ? (
              <View className="gap-2">
                {toSave.length === 0 ? (
                  <Text className="text-sm text-neutral-500 dark:text-neutral-400">{ti('stock.nothingAccepted')}</Text>
                ) : problem ? (
                  <Text className="text-sm text-neutral-500 dark:text-neutral-400">{problem}</Text>
                ) : null}
                {sorter.saveFailed ? <Text className="text-sm text-red-600">{ti('stock.error')}</Text> : null}
                <ActionButton
                  label={toSave.length > 0 ? `${ti('stock.save')} (${toSave.length})` : ti('stock.save')}
                  onPress={onSave}
                  disabled={!canSave}
                  loading={sorter.saving}
                />
              </View>
            ) : null}
            </View>
          </>
        )}
      </ScrollView>

      <Toast key={toast?.id} message={toast?.text ?? null} onHide={() => setToast(null)} />

      <TicketPhotosSheet
        visible={photosOpen}
        onClose={() => setPhotosOpen(false)}
        maxPhotos={MAX_TICKET_PHOTOS}
        intro={t('ticketPhotosIntro')}
        submitting={startingTicket}
        error={startError}
        onSubmit={readPhotos}
      />

      <CreateProductSheet
        line={creating}
        locations={locations}
        creating={sorter.creating}
        error={sorter.createError}
        onClose={() => setCreating(null)}
        onCreate={(input) => sorter.createProduct(input, () => setCreating(null))}
      />

      <AssociateSheet
        line={associating}
        storeId={info?.storeId ?? ''}
        failed={sorter.associateFailed}
        onClose={() => setAssociating(null)}
        onPick={(lineId, productId) => sorter.associate(lineId, productId, () => setAssociating(null))}
      />

      <ConfirmDialog
        visible={ignoring !== null}
        tone="default"
        title={t('ignoreTitle', { name: ignoring?.name ?? '' })}
        message={t('ignoreMessage')}
        confirmLabel={t('ignoreConfirm')}
        cancelLabel={t('cancel')}
        loading={sorter.ignoring}
        onCancel={() => setIgnoring(null)}
        onConfirm={() => ignoring && sorter.ignore(ignoring.id, () => setIgnoring(null))}
      />

      <ConfirmDialog
        visible={confirmClose}
        tone="default"
        title={t('closeWithTicketTitle')}
        message={ticketInProgress ? t('closeWithTicketMessage') : t('closePurchaseMessage')}
        confirmLabel={t('closePurchase')}
        cancelLabel={t('cancel')}
        loading={sorter.closing}
        errorText={sorter.closeFailed ? t('closePurchaseError') : null}
        onCancel={() => setConfirmClose(false)}
        onConfirm={close}
      />

      <ConfirmDialog
        visible={warning}
        tone="default"
        title={ti('stock.missingDatesTitle')}
        message={ti('stock.missingDatesMessage', { names: namesWithoutDate })}
        confirmLabel={ti('stock.saveAnyway')}
        cancelLabel={ti('stock.reviewDates')}
        loading={sorter.saving}
        onCancel={() => setWarning(false)}
        onConfirm={() => {
          setWarning(false);
          save();
        }}
      />
    </Screen>
  );
}
