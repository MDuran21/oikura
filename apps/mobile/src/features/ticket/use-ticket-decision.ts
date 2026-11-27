import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type { Resolution } from '@/features/shopping/ticket-review';
import { trpc } from '@/lib/trpc';
import { useLeaveGuard } from '@/lib/use-leave-guard';

import { forgetTicket, setPurchaseNotice } from './ticket-runner';
import { ticketErrorKey } from './use-ticket';

type Options = {
  ticketId: string | undefined;
  purchaseId: string;
  // Lo decidido va entero en la petición: lo que quedaba por guardar de la revisión ya no hace falta.
  onBeforeApply: () => void;
  // Algo de la compra cambió mientras revisabas: hay que volver a cargar la revisión.
  onStale: () => void;
  // Aplicado o descartado: se vuelve a ordenar la compra.
  onDone: () => void;
};

// Aplicar o descartar el ticket. Mientras se hace no se puede salir: es corto y así no queda nada a medias.
export function useTicketDecision({ ticketId, purchaseId, onBeforeApply, onStale, onDone }: Options) {
  const { t } = useTranslation('shopping');
  const queryClient = useQueryClient();
  const apply = useMutation(trpc.ticket.applyToPurchase.mutationOptions());
  const discard = useMutation(trpc.ticket.discard.mutationOptions());
  const guard = useLeaveGuard(false, apply.isPending || discard.isPending);

  const refreshAll = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.ticket.get.queryKey({ purchaseId }) }),
      queryClient.invalidateQueries({ queryKey: trpc.list.toSort.queryKey({ purchaseId }) }),
      queryClient.invalidateQueries({ queryKey: trpc.purchase.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.store.pathKey() }),
    ]);
  };

  const finish = (notice: string | null) => {
    if (ticketId) forgetTicket(ticketId);
    if (notice) setPurchaseNotice(purchaseId, notice);
    refreshAll();
    guard.allowLeaving();
    onDone();
  };

  return {
    apply: (resolutions: Resolution[]) => {
      if (!ticketId) return;
      onBeforeApply();
      apply.mutate(
        {
          ticketId,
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
            if (error.message === 'TICKET_STALE') {
              onStale();
              refreshAll();
            }
          },
        },
      );
    },
    discard: () => {
      if (!ticketId) return;
      discard.mutate({ ticketId }, { onSuccess: () => finish(null) });
    },
    resetDiscard: () => discard.reset(),
    // Con éxito sigue "ocupado" hasta que la pantalla se va: así no se toca dos veces.
    applying: apply.isPending || apply.isSuccess,
    discarding: discard.isPending || discard.isSuccess,
    busy: apply.isPending || discard.isPending,
    applyErrorKey: apply.error ? (ticketErrorKey(apply.error.message) ?? 'ticketApplyError') : null,
    discardFailed: discard.isError,
  };
}
