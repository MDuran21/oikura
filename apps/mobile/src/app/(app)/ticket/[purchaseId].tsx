import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { PurchaseHeader } from '@/features/shopping/purchase-header';
import { TicketReview } from '@/features/shopping/ticket-review';
import { TicketPending } from '@/features/ticket/ticket-pending';
import { TicketPhotosSheet } from '@/features/ticket/ticket-photos-sheet';
import { TicketReviewSkeleton } from '@/features/ticket/ticket-review-skeleton';
import { pairTicket, retryTicket } from '@/features/ticket/ticket-runner';
import { TicketWorking } from '@/features/ticket/ticket-working';
import { useReviewDraft } from '@/features/ticket/use-review-draft';
import { ticketErrorKey, useTicket } from '@/features/ticket/use-ticket';
import { useTicketDecision } from '@/features/ticket/use-ticket-decision';
import { useTicketResume } from '@/features/ticket/use-ticket-resume';
import { trpc } from '@/lib/trpc';
import { useAfterTransition } from '@/lib/use-after-transition';
import { useRouter } from '@/lib/router';

// Fotos como máximo en un ticket (contando las ya leídas).
const MAX_TICKET_PHOTOS = 6;

// El ticket de una compra: cómo va su lectura y, cuando está listo, su revisión. Solo se llega aquí si
// la compra tiene un ticket vivo; si no lo tiene (se aplicó o descartó, aquí o en otro móvil), se vuelve
// a ordenar la compra. Se puede salir en cualquier momento: todo queda guardado en el servidor.
export default function TicketScreen() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const { purchaseId } = useLocalSearchParams<{ purchaseId: string }>();

  const purchase = useQuery(trpc.purchase.get.queryOptions({ id: purchaseId }));
  const lines = useQuery(trpc.list.toSort.queryOptions({ purchaseId }));
  const state = useTicket(purchaseId);
  const ticket = state.ticket;
  // La revisión (muchas cards) se pinta al terminar de entrar en la pantalla.
  const entered = useAfterTransition();

  const backToSort = () => router.dismissTo({ pathname: '/sort/[purchaseId]', params: { purchaseId } });

  // Lo que ya se ha resuelto aquí (aplicar o descartar) no debe confundirse con "otro lo quitó".
  const done = useRef(false);
  // Sin ticket vivo (o con la compra cerrada) no hay nada que hacer aquí.
  const nothingHere =
    !state.loading &&
    (state.failedToLoad || ticket === null || ticket.status === 'applied' || purchase.data?.closedAt != null);
  useEffect(() => {
    if (nothingHere && !done.current) {
      done.current = true;
      backToSort();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nothingHere]);

  // Todo leído pero sin emparejar (p. ej. se cerró la app justo antes): se empareja solo, una vez.
  const autoPaired = useRef(false);
  useEffect(() => {
    if (state.phase === 'unpaired' && ticket && !autoPaired.current) {
      autoPaired.current = true;
      pairTicket(ticket.id, purchaseId);
    }
  }, [state.phase, ticket, purchaseId]);

  const draft = useReviewDraft(ticket);
  const decision = useTicketDecision({
    ticketId: ticket?.id,
    purchaseId,
    onBeforeApply: draft.dropPending,
    onStale: draft.reload,
    onDone: () => {
      done.current = true;
      backToSort();
    },
  });
  const resume = useTicketResume(ticket?.id, purchaseId);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const askDiscard = () => {
    decision.resetDiscard();
    setConfirmDiscard(true);
  };

  const ready = !state.loading && ticket !== null && !nothingHere;
  const errorKey = ticketErrorKey(state.errorCode);
  const missingPhotos = ticket ? ticket.photosRead < ticket.photosTotal || state.errorCode === 'TICKET_EMPTY' : false;

  return (
    <Screen>
      <PurchaseHeader
        title={t('ticketTitle')}
        info={purchase.data}
        onBack={() => router.back()}
        backDisabled={decision.busy}
      />

      <ScrollView
        contentContainerStyle={{ gap: 24, paddingHorizontal: 24, paddingBottom: 48, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled">
        {!ready || !ticket ? (
          <View className="gap-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </View>
        ) : state.phase === 'review' ? (
          entered && draft.review && ticket.items && lines.data ? (
            <TicketReview
              items={ticket.items}
              review={draft.review}
              onReviewChange={draft.change}
              storeId={ticket.storeId}
              lines={lines.data.map((l) => ({ id: l.id, productId: l.productId, name: l.name, quantity: l.quantity }))}
              applying={decision.applying}
              errorText={decision.applyErrorKey ? t(decision.applyErrorKey) : null}
              onApply={decision.apply}
              onDiscard={askDiscard}
            />
          ) : (
            <TicketReviewSkeleton />
          )
        ) : state.phase === 'working' || state.phase === 'unpaired' ? (
          <TicketWorking photosRead={ticket.photosRead} photosTotal={ticket.photosTotal} pairing={state.pairing} />
        ) : (
          <TicketPending
            message={
              state.phase === 'failed' && errorKey
                ? t(errorKey)
                : t('ticketPartial', { read: ticket.photosRead, total: ticket.photosTotal })
            }
            canRetry={state.phase === 'failed' && (state.pendingPhotos > 0 || !missingPhotos)}
            canAddMissing={missingPhotos && state.pendingPhotos === 0}
            canContinue={ticket.linesRead > 0 && missingPhotos}
            onRetry={() => retryTicket(ticket.id, purchaseId)}
            onAddMissing={resume.show}
            onContinue={() => pairTicket(ticket.id, purchaseId)}
            onDiscard={askDiscard}
          />
        )}
      </ScrollView>

      <TicketPhotosSheet
        visible={resume.open}
        onClose={resume.hide}
        maxPhotos={Math.max(1, MAX_TICKET_PHOTOS - (ticket?.photosRead ?? 0))}
        intro={t('ticketResumeIntro', { read: ticket?.photosRead ?? 0 })}
        submitting={resume.resuming}
        error={resume.errorKey ? t(resume.errorKey) : null}
        onSubmit={resume.resume}
      />

      <ConfirmDialog
        visible={confirmDiscard}
        tone="danger"
        title={t('ticketDiscardTitle')}
        message={t('ticketDiscardMessage')}
        confirmLabel={t('ticketDiscardConfirm')}
        cancelLabel={t('cancel')}
        loading={decision.discarding}
        errorText={decision.discardFailed ? t('ticketError') : null}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={decision.discard}
      />
    </Screen>
  );
}
