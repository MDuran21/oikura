import { useEffect, useRef, useState } from 'react';

import type { ReviewState } from '@/features/shopping/ticket-review';
import { trpcClient } from '@/lib/trpc';

// Lo que vas decidiendo en la revisión se guarda en el servidor al poco de dejar de tocar.
const SAVE_DELAY_MS = 700;

type Ticket = { id: string; status: string; review: unknown } | null;

// La revisión de un ticket mientras la haces: se carga del servidor una vez al entrar en revisión y se
// guarda sola (con un poco de espera, y lo pendiente al salir de la pantalla).
export function useReviewDraft(ticket: Ticket) {
  const [local, setLocal] = useState<ReviewState | null>(null);
  const loadedFor = useRef<string | null>(null);
  // Se enseña la del servidor desde el primer fotograma (sin esperar al efecto que la copia).
  const review = local ?? (ticket?.status === 'review' ? ((ticket.review as ReviewState | null) ?? null) : null);
  useEffect(() => {
    if (ticket?.status === 'review' && ticket.review && loadedFor.current !== ticket.id) {
      loadedFor.current = ticket.id;
      setLocal(ticket.review as ReviewState);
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
  // Al salir de la pantalla se guarda lo que quedara pendiente.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), []);

  return {
    review,
    change: (next: ReviewState) => {
      if (!ticket) return;
      setLocal(next);
      latest.current = { ticketId: ticket.id, review: next };
      if (pendingSave.current) clearTimeout(pendingSave.current);
      pendingSave.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    // Lo decidido va entero al aplicar: lo que quedaba por guardar ya no hace falta.
    dropPending: () => {
      if (pendingSave.current) clearTimeout(pendingSave.current);
      pendingSave.current = null;
      latest.current = null;
    },
    // Volver a cargar la del servidor (p. ej. si algo cambió mientras revisabas).
    reload: () => {
      loadedFor.current = null;
    },
  };
}
