import { useQuery } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';

import { useTicketRun } from './ticket-runner';

// En qué punto está el ticket de una compra, tal y como lo tiene que enseñar la app:
// - none: no tiene ticket (o se descartó).
// - working: se está leyendo una foto o emparejando (aquí o en otro sitio): solo hay que esperar.
// - failed: algo falló (se puede reintentar, seguir con lo leído o descartar).
// - partial: se cortó a medias (se cerró la app) y faltan fotos por mandar.
// - unpaired: todo leído, falta emparejarlo (se pide solo).
// - review: listo para revisar.
// - applied: ya aplicado a la compra.
export type TicketPhase = 'none' | 'working' | 'failed' | 'partial' | 'unpaired' | 'review' | 'applied';

export function useTicket(purchaseId: string) {
  const query = useQuery({
    ...trpc.ticket.get.queryOptions({ purchaseId }),
    // Mientras otro proceso trabaja con él (otro móvil, o una petición de antes de cerrar la app),
    // se pregunta cada poco para ver cuándo termina.
    refetchInterval: (q) => (q.state.data?.status === 'reading' && q.state.data.job ? 2500 : false),
  });
  const ticket = query.data ?? null;
  const run = useTicketRun(ticket?.id);

  const phase: TicketPhase = (() => {
    if (!ticket) return 'none';
    if (ticket.status === 'applied') return 'applied';
    if (ticket.status === 'review') return 'review';
    if (run.running || ticket.job) return 'working';
    if (ticket.error || run.error) return 'failed';
    if (ticket.photosRead < ticket.photosTotal) return 'partial';
    return 'unpaired';
  })();

  // Qué se está haciendo ahora mismo: leer la foto N de M, o emparejar.
  const pairing =
    ticket?.job?.kind === 'pair' || (phase === 'working' && ticket !== null && ticket.photosRead === ticket.photosTotal);

  return {
    ticket,
    loading: query.isPending,
    failedToLoad: query.isError,
    refetch: () => void query.refetch(),
    phase,
    pairing,
    // El error a enseñar: el que guardó el servidor o, si no llegó a él, el de esta pasada.
    errorCode: ticket?.error?.code ?? run.error,
    pendingPhotos: run.pendingPhotos,
  };
}

// Clave de traducción para cada código de error del ticket.
export function ticketErrorKey(code: string | null) {
  switch (code) {
    case null:
      return null;
    case 'AI_NOT_CONFIGURED':
      return 'ticketNotConfigured';
    case 'TICKET_READ_FAILED':
      return 'ticketReadError';
    case 'TICKET_EMPTY':
      return 'ticketEmpty';
    case 'TICKET_PAIR_FAILED':
      return 'ticketPairError';
    case 'TICKET_STALE':
      return 'ticketStale';
    case 'TICKET_ALREADY_APPLIED':
      return 'ticketAlreadyApplied';
    case 'TICKET_WRONG_STATE':
      return 'ticketChanged';
    case 'PURCHASE_CLOSED':
      return 'purchaseClosedError';
    default:
      return 'ticketError';
  }
}
