import { useState } from 'react';

import type { TicketItem } from '@/features/shopping/ticket-review';
import { trpcClient } from '@/lib/trpc';

export type TicketPhoto = {
  key: string;
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
};

export type TicketReviewData = { items: TicketItem[]; notOnTicket: { id: string; name: string }[] };

type ErrorKey = 'ticketNotConfigured' | 'ticketReadError' | 'ticketNothingToSort' | 'ticketError';

// Etapa en curso: leyendo la foto `current` de `total`, o emparejando todo lo leído con la compra.
type Progress = { stage: 'reading'; current: number; total: number } | { stage: 'pairing' };

// Lee un ticket que puede venir en varias fotos, de arriba abajo, y lo empareja con lo comprado.
// Las fotos se leen de una en una (así cada petición es pequeña) y cada una recibe todo lo leído
// hasta ese momento. Con todas las líneas juntas se pide el emparejado, que es lo que se revisa.
export function useReadTicket(storeId: string) {
  const [review, setReview] = useState<TicketReviewData | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  // Devuelve la clave del error si algo falla, o null si todo fue bien.
  async function read(photos: TicketPhoto[]): Promise<ErrorKey | null> {
    if (progress || photos.length === 0) return null;
    const lines: { name: string; quantity: number }[] = [];
    try {
      for (let i = 0; i < photos.length; i += 1) {
        setProgress({ stage: 'reading', current: i + 1, total: photos.length });
        const photo = photos[i] as TicketPhoto;
        const result = await trpcClient.ticket.read.mutate({
          storeId,
          imageBase64: photo.imageBase64,
          mimeType: photo.mimeType,
          previousLines: lines.map((line) => line.name),
        });
        lines.push(...result.lines);
      }
      if (lines.length === 0) return 'ticketReadError';

      setProgress({ stage: 'pairing' });
      setReview(await trpcClient.ticket.reconcile.mutate({ storeId, lines }));
      return null;
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      return message === 'AI_NOT_CONFIGURED'
        ? 'ticketNotConfigured'
        : message === 'TICKET_READ_FAILED'
          ? 'ticketReadError'
          : message === 'NOTHING_TO_SORT'
            ? 'ticketNothingToSort'
            : 'ticketError';
    } finally {
      setProgress(null);
    }
  }

  return { review, progress, read, reset: () => setReview(null) };
}
