import { useState } from 'react';

import { resumeTicket, type TicketPhoto } from './ticket-runner';
import { ticketErrorKey } from './use-ticket';

// Continuar un ticket cortado a medias con las fotos que faltaban.
export function useTicketResume(ticketId: string | undefined, purchaseId: string) {
  const [open, setOpen] = useState(false);
  const [resuming, setResuming] = useState(false);
  // Clave de traducción del error, o null.
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const resume = async (photos: TicketPhoto[]) => {
    if (!ticketId) return;
    setResuming(true);
    setErrorKey(null);
    try {
      await resumeTicket(ticketId, purchaseId, photos);
      setOpen(false);
    } catch (error) {
      setErrorKey(ticketErrorKey(error instanceof Error ? error.message : null) ?? 'ticketError');
    } finally {
      setResuming(false);
    }
  };

  return {
    open,
    show: () => {
      setErrorKey(null);
      setOpen(true);
    },
    hide: () => setOpen(false),
    resuming,
    errorKey,
    resume,
  };
}
