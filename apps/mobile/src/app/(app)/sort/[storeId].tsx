import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Toast } from '@/components/toast';
import { Skeleton } from '@/components/skeleton';
import { AssociateSheet } from '@/features/shopping/associate-sheet';
import { CreateProductSheet } from '@/features/shopping/create-product-sheet';
import { LooseLineCard } from '@/features/shopping/loose-line-card';
import { TicketCard } from '@/features/shopping/ticket-card';
import { useSortPurchase } from '@/features/shopping/use-sort-purchase';
import { pickTicket, TicketReview, type Choice } from '@/features/shopping/ticket-review';
import { useReadTicket, type TicketPhoto } from '@/features/shopping/use-read-ticket';
import { PendingStockCard } from '@/features/stock/pending-stock-card';
import { useStockDraft, type DraftProduct } from '@/features/stock/use-stock-draft';
import { isDateInputInvalid, isoToInput, parseDateInput } from '@/lib/date-input';
import { trpc } from '@/lib/trpc';
import { useIconColors } from '@/lib/use-icon-colors';
import { useRouter } from '@/lib/router';

const MAX_NAMES_IN_DIALOG = 3;
// Fotos como máximo por ticket.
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

// Ordenar lo comprado: cada línea acaba en el inventario con su ubicación y su caducidad.
// Lo que dejes sin resolver sigue pendiente para otro momento.
export default function SortPurchase() {
  const { t } = useTranslation('shopping');
  const { t: ti } = useTranslation('inventory');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  // El tipo por defecto de la navegación no conoce 'beforeRemove', que sí existe en tiempo de ejecución.
  const navigation = useNavigation() as unknown as {
    addListener: (type: 'beforeRemove', listener: (e: { preventDefault: () => void }) => void) => () => void;
  };
  const { storeId } = useLocalSearchParams<{ storeId: string }>();

  const { data: store } = useQuery(trpc.store.get.queryOptions({ id: storeId }));
  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const sorter = useSortPurchase(storeId);
  const draft = useStockDraft();

  const [creating, setCreating] = useState<Target | null>(null);
  const [associating, setAssociating] = useState<Target | null>(null);
  const [ignoring, setIgnoring] = useState<Target | null>(null);
  const [warning, setWarning] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  // Mientras se guarda no se puede salir de la página (ni con el gesto o el botón atrás del sistema).
  // `leaving` deja pasar la navegación propia que se hace al terminar con éxito.
  const leaving = useRef(false);
  const busyRef = useRef(false);
  useEffect(() => {
    return navigation.addListener('beforeRemove', (e) => {
      if (busyRef.current && !leaving.current) e.preventDefault();
    });
  }, [navigation]);
  // Solo se guarda lo que has aceptado: dar luz verde a cada card.
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const toggleAccepted = (productId: string) =>
    setAccepted((all) => {
      const next = new Set(all);
      if (!next.delete(productId)) next.add(productId);
      return next;
    });
  const [ticketMenu, setTicketMenu] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const { t: tt } = useTranslation('shopping');

  // El ticket puede ir en varias fotos (de arriba abajo): se van añadiendo y se leen todas juntas.
  const [photos, setPhotos] = useState<TicketPhoto[]>([]);
  const reader = useReadTicket(storeId);
  const icons = useIconColors();

  const addPhoto = async (from: 'camera' | 'gallery') => {
    setTicketMenu(false);
    setTicketError(null);
    const picked = await pickTicket(from);
    if (picked === 'denied') return setTicketError(tt('ticketDenied'));
    if (picked === 'big') {
      setTicketError(tt('ticketTooBig'));
    } else if (picked) {
      setPhotos((all) => [...all, { key: `${Date.now()}-${all.length}`, ...picked }]);
    }
    setTicketMenu(true);
  };

  // Se leen las fotos, se empareja con lo comprado y se pasa a la revisión.
  const readPhotos = async () => {
    setTicketMenu(false);
    setTicketError(null);
    const errorKey = await reader.read(photos);
    if (errorKey) setTicketError(tt(errorKey));
  };

  const applyTicket = (resolutions: { rawName: string; quantity: number; choice: Choice }[]) => {
    // Qué va a cambiar, para contárselo al usuario al terminar (las líneas se refrescan después).
    const adjusted = resolutions.filter(
      (r) => r.choice.kind === 'line' && sorter.lines.find((l) => l.id === (r.choice as { id: string }).id)?.quantity !== r.quantity,
    ).length;
    const added = resolutions.filter((r) => r.choice.kind === 'product' || r.choice.kind === 'new').length;
    sorter.applyTicket.mutate(
      {
        storeId,
        resolutions: resolutions.map((r) => ({
          rawName: r.rawName,
          quantity: r.quantity,
          target:
            r.choice.kind === 'new' || r.choice.kind === 'ignore'
              ? { kind: r.choice.kind }
              : { kind: r.choice.kind, id: r.choice.id },
        })),
      },
      {
        onSuccess: () => {
          // Las cards no se rehacen: lo ajustado a mano se conserva y solo se aplica lo que cambia el ticket.
          reader.reset();
          setPhotos([]);
          const parts = [
            ...(adjusted > 0 ? [tt('ticketAdjusted', { count: adjusted })] : []),
            ...(added > 0 ? [tt('ticketAdded', { count: added })] : []),
          ];
          const text = parts.length > 0 ? `${tt('ticketApplied')}: ${parts.join(', ')}` : tt('ticketApplied');
          setToast({ id: Date.now(), text });
        },
      },
    );
  };


  // Las líneas con producto pasan a ser cards de stock, una sola vez cada una.
  const seenLines = useRef(new Set<string>());
  // Cantidad con la que se vio cada línea, para aplicar solo la diferencia cuando el ticket la cambia.
  const seenQuantity = useRef(new Map<string, number>());
  // Réplica reactiva de seenLines: indica cuándo las cards ya están montadas.
  const [processed, setProcessed] = useState<Set<string>>(new Set());
  useEffect(() => {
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
  }, [sorter.lines]);

  busyRef.current = sorter.saving;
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
        storeId,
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
      () => {
        savedIds.forEach((id) => draft.remove(id));
        setAccepted(new Set());
        const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
        const saved = names.length === 1 ? ti('stock.savedOne', { name: shown }) : ti('stock.savedMany', { names: shown });
        // Si aún queda algo por ordenar, el aviso se da aquí mismo.
        if (sorter.remaining() > 0) {
          setToast({ id: Date.now(), text: saved });
          return;
        }
        leaving.current = true;
        router.navigate({ pathname: '/inventory', params: { saved, savedAt: String(Date.now()) } });
      },
    );
  };

  const onSave = () => (withoutDate.length > 0 ? setWarning(true) : save());

  // Hasta que las cards de lo asociado no están montadas (tardan más) se sigue mostrando el skeleton.
  const cardsReady = sorter.lines.every((l) => l.productId === null || processed.has(l.id));
  const ready = !sorter.loading && store !== undefined && locations !== undefined && cardsReady;
  const total = sorter.lines.length;

  return (
    <Screen>
      <View className="gap-1 px-6 pb-3 pt-6">
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1 gap-0.5">
            <Text className="text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {t('sortTitle')}
            </Text>
            {store && !sorter.loading ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {store.name} · {t('sortCount', { count: total })}
              </Text>
            ) : (
              <Skeleton className="h-4 w-32 rounded-md" />
            )}
          </View>
          <Pressable onPress={() => router.back()} hitSlop={8} disabled={sorter.saving}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        pointerEvents={sorter.saving ? 'none' : 'auto'}
        style={{ opacity: sorter.saving ? 0.6 : 1 }}
        contentContainerStyle={{ gap: 24, paddingHorizontal: 24, paddingBottom: 48, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled">
        {!ready ? (
          <View className="gap-3">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </View>
        ) : reader.progress ? (
          <Text className="py-6 text-center text-base text-neutral-500 dark:text-neutral-400">
            {reader.progress.stage === 'pairing'
              ? tt('ticketPairing')
              : reader.progress.total > 1
                ? tt('ticketReadingProgress', { current: reader.progress.current, total: reader.progress.total })
                : tt('ticketReading')}
          </Text>
        ) : reader.review ? (
          <TicketReview
            items={reader.review.items}
            notOnTicket={reader.review.notOnTicket}
            storeId={storeId}
            lines={sorter.lines.map((l) => ({ id: l.id, name: l.name }))}
            applying={sorter.applyTicket.isPending}
            failed={sorter.applyTicket.isError}
            onApply={applyTicket}
            onCancel={() => {
              reader.reset();
              setPhotos([]);
            }}
          />
        ) : total === 0 ? (
          <View className="gap-4 py-2">
            <View className="gap-1">
              <Text className="text-base font-medium text-black dark:text-white">{t('sortEmptyTitle')}</Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('sortEmptyText')}</Text>
            </View>
            {/* Sin nada por ordenar no hay con qué emparejar el ticket: el botón no se puede pulsar. */}
            <ActionButton label={tt('ticketUpload')} onPress={() => setTicketMenu(true)} disabled />
            {ticketError ? <Text className="text-sm text-red-600">{ticketError}</Text> : null}
          </View>
        ) : (
          <>
            <TicketCard onPress={() => setTicketMenu(true)} error={ticketError} />
            <Text className="text-2xl font-bold text-black dark:text-white">{t('sortManual')}</Text>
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
          </>
        )}
      </ScrollView>

      <Toast key={toast?.id} message={toast?.text ?? null} onHide={() => setToast(null)} />

      <Sheet visible={ticketMenu} title={tt('ticketUpload')} onClose={() => setTicketMenu(false)}>
        <View className="gap-4">
          <View className="gap-2">
            <Text className="text-sm text-neutral-600 dark:text-neutral-300">{tt('ticketPhotosIntro')}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{tt('ticketPhotosTip')}</Text>
          </View>

          {photos.length > 0 ? (
            <View className="gap-2">
              {photos.map((photo, index) => (
                <View
                  key={photo.key}
                  className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                  <Text className="text-base text-black dark:text-white">{tt('ticketPhoto', { n: index + 1 })}</Text>
                  <Pressable
                    onPress={() => setPhotos((all) => all.filter((p) => p.key !== photo.key))}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={tt('ticketPhotoRemove')}>
                    <X size={20} color={icons.muted} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          {photos.length < MAX_TICKET_PHOTOS ? (
            <View className="gap-2">
              <Pressable
                onPress={() => addPhoto('camera')}
                className="items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800">
                <Text className="text-base font-medium text-black dark:text-white">{tt('ticketCamera')}</Text>
              </Pressable>
              <Pressable
                onPress={() => addPhoto('gallery')}
                className="items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800">
                <Text className="text-base font-medium text-black dark:text-white">{tt('ticketGallery')}</Text>
              </Pressable>
            </View>
          ) : (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">
              {tt('ticketMaxPhotos', { count: MAX_TICKET_PHOTOS })}
            </Text>
          )}

          {photos.length > 0 ? (
            <ActionButton label={tt('ticketReadPhotos', { count: photos.length })} onPress={readPhotos} />
          ) : null}
        </View>
      </Sheet>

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
        storeId={storeId}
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
