import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { Toast } from '@/components/toast';
import { AssociateSheet } from '@/features/shopping/associate-sheet';
import { CreateProductSheet } from '@/features/shopping/create-product-sheet';
import { PurchaseHeader } from '@/features/shopping/purchase-header';
import { PurchaseUnavailable } from '@/features/shopping/purchase-unavailable';
import { SortDoneStep } from '@/features/shopping/sort-done-step';
import { SortManualSection } from '@/features/shopping/sort-manual-section';
import { TicketCard } from '@/features/shopping/ticket-card';
import { useSortDraft } from '@/features/shopping/use-sort-draft';
import { useSortPurchase } from '@/features/shopping/use-sort-purchase';
import { foodWithoutDate, shortNames, stockProblem } from '@/features/stock/stock-checks';
import { TicketPhotosSheet } from '@/features/ticket/ticket-photos-sheet';
import { takePurchaseNotice } from '@/features/ticket/ticket-runner';
import { useTicket } from '@/features/ticket/use-ticket';
import { useTicketStart } from '@/features/ticket/use-ticket-start';
import { parseDateInput } from '@/lib/date-input';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

// Fotos como máximo al empezar un ticket.
const MAX_TICKET_PHOTOS = 4;

type Target = { id: string; name: string };

// Ordenar una compra: cada línea acaba en el inventario con su ubicación y su caducidad, y se puede
// comprobar todo con el ticket. Lo que dejes sin resolver sigue pendiente para otro momento. Cuando
// ya no queda nada, la compra se cierra (sola si su ticket está aplicado; si no, a mano).
export default function SortPurchase() {
  const { t } = useTranslation('shopping');
  const { t: ti } = useTranslation('inventory');
  const router = useRouter();
  // El tipo por defecto de la navegación no conoce 'beforeRemove', que sí existe en tiempo de ejecución.
  const navigation = useNavigation() as unknown as {
    addListener: (type: 'beforeRemove', listener: (e: { preventDefault: () => void }) => void) => () => void;
  };
  const { purchaseId } = useLocalSearchParams<{ purchaseId: string }>();

  const purchase = useQuery(trpc.purchase.get.queryOptions({ id: purchaseId }));
  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const sorter = useSortPurchase(purchaseId);
  const ticket = useTicket(purchaseId);
  const ticketStart = useTicketStart(purchaseId);

  const info = purchase.data;
  const gone = purchase.isError;
  const closed = info?.closedAt != null;
  const notFound = purchase.error?.message === 'PURCHASE_NOT_FOUND';
  const manual = useSortDraft(purchaseId, sorter, closed || notFound);
  const { draft } = manual;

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
  busyRef.current = sorter.saving || sorter.closing;

  // Guardar lo aceptado.
  const toSave = draft.cards.filter((c) => manual.accepted.has(c.product.id));
  const blocking = stockProblem(toSave);
  const problem = blocking ? ti(`stock.${blocking.key}`, { name: blocking.name }) : null;
  const canSave = toSave.length > 0 && problem === null;
  const withoutDate = foodWithoutDate(toSave);
  const missing = shortNames(withoutDate);
  const namesWithoutDate = missing.shown + (missing.more > 0 ? ` ${ti('stock.andMore', { n: missing.more })}` : '');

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
        manual.clearAccepted();
        const shown = shortNames(names);
        const text = shown.shown + (shown.more > 0 ? '…' : '');
        const saved = names.length === 1 ? ti('stock.savedOne', { name: text }) : ti('stock.savedMany', { names: text });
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

  // Cerrar siempre se confirma (no tiene vuelta atrás). Con un ticket a medias se avisa además de que
  // se descartará.
  const ticketInProgress = ticket.phase !== 'none' && ticket.phase !== 'applied';
  const close = () =>
    sorter.close(() => {
      setConfirmClose(false);
      leaving.current = true;
      router.back();
    });

  const ready =
    gone ||
    closed ||
    (!sorter.loading && info !== undefined && locations !== undefined && manual.cardsReady && !ticket.loading);
  const total = sorter.lines.length;
  const ticketCard = (closing: boolean) => (
    <TicketCard
      phase={ticket.phase}
      progress={{
        current: Math.min((ticket.ticket?.photosRead ?? 0) + 1, ticket.ticket?.photosTotal ?? 1),
        total: ticket.ticket?.photosTotal ?? 1,
        pairing: ticket.pairing,
      }}
      closing={closing}
      onUpload={ticketStart.openPhotos}
      onOpen={ticketStart.openTicket}
      opening={ticketStart.opening}
    />
  );

  return (
    <Screen>
      <PurchaseHeader
        title={t('sortTitle')}
        info={info}
        gone={gone}
        extra={
          info && !closed && !sorter.loading ? (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
              {t('sortCount', { count: total })}
            </Text>
          ) : null
        }
        onBack={() => router.back()}
        backDisabled={sorter.saving || sorter.closing}
      />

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
          <PurchaseUnavailable gone={gone} onBack={() => router.back()} />
        ) : total === 0 ? (
          <SortDoneStep
            ticketInProgress={ticketInProgress}
            ticketCard={ticketCard(true)}
            closing={sorter.closing}
            closeFailed={sorter.closeFailed && !confirmClose}
            onClose={() => {
              sorter.resetClose();
              setConfirmClose(true);
            }}
          />
        ) : (
          <>
            {ticketCard(false)}
            <SortManualSection
              locked={ticketInProgress}
              draft={draft}
              locations={locations}
              lines={sorter.lines}
              loose={sorter.loose}
              accepted={manual.accepted}
              onToggleAccepted={manual.toggleAccepted}
              collapsed={manual.collapsed}
              onToggleCollapsed={manual.toggleCollapsed}
              onRemoveCard={(productId) => {
                sorter.lines
                  .filter((l) => l.productId === productId)
                  .forEach((l) => sorter.ignore(l.id, () => undefined));
                draft.remove(productId);
              }}
              onCreate={(line) => {
                sorter.resetCreate();
                setCreating({ id: line.id, name: line.name });
              }}
              onAssociate={(line) => setAssociating({ id: line.id, name: line.name })}
              onIgnore={(line) => setIgnoring({ id: line.id, name: line.name })}
              acceptedCount={toSave.length}
              problem={problem}
              canSave={canSave}
              saving={sorter.saving}
              saveFailed={sorter.saveFailed}
              onSave={onSave}
            />
          </>
        )}
      </ScrollView>

      <Toast key={toast?.id} message={toast?.text ?? null} onHide={() => setToast(null)} />

      <TicketPhotosSheet
        visible={ticketStart.photosOpen}
        onClose={ticketStart.closePhotos}
        maxPhotos={MAX_TICKET_PHOTOS}
        intro={t('ticketPhotosIntro')}
        submitting={ticketStart.starting}
        error={ticketStart.errorKey ? t(ticketStart.errorKey) : null}
        onSubmit={ticketStart.readPhotos}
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
