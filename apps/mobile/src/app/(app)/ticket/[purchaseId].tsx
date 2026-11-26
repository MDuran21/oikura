import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { purchaseDate } from '@/features/shopping/purchase-label';
import { TicketReview, type ReviewState, type Resolution } from '@/features/shopping/ticket-review';
import { TicketPhotosSheet } from '@/features/ticket/ticket-photos-sheet';
import {
  forgetTicket,
  pairTicket,
  resumeTicket,
  retryTicket,
  setPurchaseNotice,
  type TicketPhoto,
} from '@/features/ticket/ticket-runner';
import { ticketErrorKey, useTicket } from '@/features/ticket/use-ticket';
import { trpc, trpcClient } from '@/lib/trpc';
import { useLeaveGuard } from '@/lib/use-leave-guard';
import { useRouter } from '@/lib/router';

// Fotos como máximo en un ticket (contando las ya leídas).
const MAX_TICKET_PHOTOS = 6;
// Lo que vas decidiendo en la revisión se guarda en el servidor al poco de dejar de tocar.
const SAVE_DELAY_MS = 700;

// El ticket de una compra: cómo va su lectura y, cuando está listo, su revisión. Solo se llega aquí si
// la compra tiene un ticket vivo; si no lo tiene (se aplicó o descartó, aquí o en otro móvil), se vuelve
// a ordenar la compra. Se puede salir en cualquier momento: todo queda guardado en el servidor.
export default function TicketScreen() {
  const { t, i18n } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { purchaseId } = useLocalSearchParams<{ purchaseId: string }>();

  const purchase = useQuery(trpc.purchase.get.queryOptions({ id: purchaseId }));
  const lines = useQuery(trpc.list.toSort.queryOptions({ purchaseId }));
  const state = useTicket(purchaseId);
  const ticket = state.ticket;

  // La revisión (muchas cards) se pinta cuando termina la animación de entrada: así la pantalla entra
  // al momento con skeletons y no se queda la anterior congelada mientras se monta todo.
  const navigation = useNavigation();
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const show = () => setEntered(true);
    const fallback = setTimeout(show, 450);
    const off = navigation.addListener('transitionEnd' as never, show);
    return () => {
      clearTimeout(fallback);
      off();
    };
  }, [navigation]);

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

  // La revisión se lleva aquí y se guarda sola. Se carga del servidor una vez, al entrar en revisión.
  const [reviewState, setReview] = useState<ReviewState | null>(null);
  const loadedFor = useRef<string | null>(null);
  // Se enseña la del servidor desde el primer fotograma (sin esperar al efecto que la copia).
  const review = reviewState ?? (ticket?.status === 'review' ? ((ticket.review as ReviewState | null) ?? null) : null);
  useEffect(() => {
    if (ticket?.status === 'review' && ticket.review && loadedFor.current !== ticket.id) {
      loadedFor.current = ticket.id;
      setReview(ticket.review as ReviewState);
    }
  }, [ticket]);

  const pendingSave = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<{ ticketId: string; review: ReviewState } | null>(null);
  const flush = () => {
    if (pendingSave.current) clearTimeout(pendingSave.current);
    pendingSave.current = null;
    // Directo con el cliente: también tiene que salir si la pantalla ya se está cerrando.
    if (latest.current) trpcClient.ticket.saveReview.mutate(latest.current).catch(() => undefined);
    latest.current = null;
  };
  const changeReview = (next: ReviewState) => {
    if (!ticket) return;
    setReview(next);
    latest.current = { ticketId: ticket.id, review: next };
    if (pendingSave.current) clearTimeout(pendingSave.current);
    pendingSave.current = setTimeout(flush, SAVE_DELAY_MS);
  };
  // Al salir de la pantalla se guarda lo que quedara pendiente.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), []);

  const refreshAll = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.ticket.get.queryKey({ purchaseId }) }),
      queryClient.invalidateQueries({ queryKey: trpc.list.toSort.queryKey({ purchaseId }) }),
      queryClient.invalidateQueries({ queryKey: trpc.purchase.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.store.pathKey() }),
    ]);
  };

  const apply = useMutation(trpc.ticket.applyToPurchase.mutationOptions());
  const discard = useMutation(trpc.ticket.discard.mutationOptions());
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Mientras se aplica o se descarta no se puede salir: es corto y así no queda nada a medias.
  const guard = useLeaveGuard(false, apply.isPending || discard.isPending);

  const finish = (notice: string | null) => {
    if (ticket) forgetTicket(ticket.id);
    if (notice) setPurchaseNotice(purchaseId, notice);
    done.current = true;
    refreshAll();
    guard.allowLeaving();
    backToSort();
  };

  const onApply = (resolutions: Resolution[]) => {
    if (!ticket) return;
    // Lo decidido va entero en la petición: no hace falta esperar al guardado de la revisión.
    if (pendingSave.current) clearTimeout(pendingSave.current);
    pendingSave.current = null;
    latest.current = null;
    apply.mutate(
      {
        ticketId: ticket.id,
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
        onSuccess: (result) => {
          const parts = [
            ...(result.adjusted > 0 ? [t('ticketAdjusted', { count: result.adjusted })] : []),
            ...(result.added > 0 ? [t('ticketAdded', { count: result.added })] : []),
          ];
          finish(parts.length > 0 ? `${t('ticketApplied')}: ${parts.join(', ')}` : t('ticketApplied'));
        },
        onError: (error) => {
          // Algo de la compra cambió mientras revisabas: se recarga y se vuelve a revisar con lo de ahora.
          if (error.message === 'TICKET_STALE') {
            loadedFor.current = null;
            refreshAll();
          }
        },
      },
    );
  };

  const onDiscard = () => {
    if (!ticket) return;
    discard.mutate({ ticketId: ticket.id }, { onSuccess: () => finish(null) });
  };

  // Continuar un ticket cortado a medias con las fotos que faltaban.
  const [photosOpen, setPhotosOpen] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const resume = async (photos: TicketPhoto[]) => {
    if (!ticket) return;
    setResuming(true);
    setResumeError(null);
    try {
      await resumeTicket(ticket.id, purchaseId, photos);
      setPhotosOpen(false);
    } catch (error) {
      setResumeError(t(ticketErrorKey(error instanceof Error ? error.message : null) ?? 'ticketError'));
    } finally {
      setResuming(false);
    }
  };

  const info = purchase.data;
  const ready = !state.loading && ticket !== null && !nothingHere;
  const errorKey = ticketErrorKey(state.errorCode);
  const applyErrorKey = apply.error ? (ticketErrorKey(apply.error.message) ?? 'ticketApplyError') : null;
  const canContinue = (ticket?.linesRead ?? 0) > 0;
  const missingPhotos = ticket ? ticket.photosRead < ticket.photosTotal || state.errorCode === 'TICKET_EMPTY' : false;
  const maxMore = Math.max(1, MAX_TICKET_PHOTOS - (ticket?.photosRead ?? 0));

  const reading = () => {
    if (!ticket) return null;
    const current = Math.min(ticket.photosRead + 1, ticket.photosTotal);
    return state.pairing
      ? t('ticketPairing')
      : ticket.photosTotal > 1
        ? t('ticketReadingProgress', { current, total: ticket.photosTotal })
        : t('ticketReading');
  };

  return (
    <Screen>
      <View className="gap-1 px-6 pb-3 pt-6">
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1 gap-0.5">
            <Text className="text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {t('ticketTitle')}
            </Text>
            {info ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {info.storeName} · {purchaseDate(info.finishedAt, i18n.language)}
              </Text>
            ) : (
              <Skeleton className="h-4 w-40 rounded-md" />
            )}
          </View>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            disabled={apply.isPending || discard.isPending}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ gap: 24, paddingHorizontal: 24, paddingBottom: 48, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled">
        {!ready ? (
          <View className="gap-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </View>
        ) : state.phase === 'review' ? (
          entered && review && ticket?.items && lines.data ? (
            <TicketReview
              items={ticket.items}
              review={review}
              onReviewChange={changeReview}
              storeId={ticket.storeId}
              lines={lines.data.map((l) => ({ id: l.id, productId: l.productId, name: l.name, quantity: l.quantity }))}
              // Aplicado con éxito sigue girando hasta que la pantalla se va: así no se toca dos veces.
              applying={apply.isPending || apply.isSuccess}
              errorText={applyErrorKey ? t(applyErrorKey) : null}
              onApply={onApply}
              onDiscard={() => {
                discard.reset();
                setConfirmDiscard(true);
              }}
            />
          ) : (
            <View className="gap-5">
              <Skeleton className="h-12 rounded-xl" />
              <View className="gap-3">
                <Skeleton className="h-4 w-28 rounded-md" />
                <Skeleton className="h-36 rounded-xl" />
                <Skeleton className="h-36 rounded-xl" />
              </View>
              <Skeleton className="h-12 rounded-xl" />
            </View>
          )
        ) : state.phase === 'working' || state.phase === 'unpaired' ? (
          <View className="items-center gap-4 py-8">
            <ActivityIndicator size="large" />
            <Text className="text-center text-base font-medium text-black dark:text-white">{reading()}</Text>
            <Text className="text-center text-sm text-neutral-500 dark:text-neutral-400">{t('ticketLeaveHint')}</Text>
          </View>
        ) : (
          // Fallado o cortado a medias: qué pasó y cómo seguir.
          <View className="gap-4 py-2">
            <View className="gap-1">
              <Text className="text-base font-medium text-black dark:text-white">{t('ticketCardPendingTitle')}</Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">
                {state.phase === 'failed' && errorKey
                  ? t(errorKey)
                  : t('ticketPartial', { read: ticket?.photosRead ?? 0, total: ticket?.photosTotal ?? 0 })}
              </Text>
            </View>
            {state.phase === 'failed' && (state.pendingPhotos > 0 || !missingPhotos) ? (
              <ActionButton label={t('ticketRetry')} onPress={() => ticket && retryTicket(ticket.id, purchaseId)} />
            ) : null}
            {missingPhotos && state.pendingPhotos === 0 ? (
              <ActionButton
                label={t('ticketAddMissing')}
                onPress={() => {
                  setResumeError(null);
                  setPhotosOpen(true);
                }}
              />
            ) : null}
            {canContinue && missingPhotos ? (
              <Pressable
                onPress={() => ticket && pairTicket(ticket.id, purchaseId)}
                accessibilityRole="button"
                className="items-center rounded-xl border border-neutral-300 py-3 dark:border-neutral-700">
                <Text className="text-base font-medium text-black dark:text-white">{t('ticketContinueRead')}</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => {
                discard.reset();
                setConfirmDiscard(true);
              }}
              hitSlop={8}
              className="items-center">
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('ticketDiscard')}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <TicketPhotosSheet
        visible={photosOpen}
        onClose={() => setPhotosOpen(false)}
        maxPhotos={maxMore}
        intro={t('ticketResumeIntro', { read: ticket?.photosRead ?? 0 })}
        submitting={resuming}
        error={resumeError}
        onSubmit={resume}
      />

      <ConfirmDialog
        visible={confirmDiscard}
        tone="danger"
        title={t('ticketDiscardTitle')}
        message={t('ticketDiscardMessage')}
        confirmLabel={t('ticketDiscardConfirm')}
        cancelLabel={t('cancel')}
        loading={discard.isPending || discard.isSuccess}
        errorText={discard.isError ? t('ticketError') : null}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={onDiscard}
      />
    </Screen>
  );
}
