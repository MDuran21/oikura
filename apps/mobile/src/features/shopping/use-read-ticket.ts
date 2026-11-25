import { useState } from 'react';

import { trpcClient } from '@/lib/trpc';

export type TicketPhoto = {
  key: string;
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
};

export type ReadLine = { name: string; quantity: number };
type ErrorKey = 'ticketNotConfigured' | 'ticketReadError' | 'ticketError';

// Lee un ticket que puede venir en varias fotos, de arriba abajo. Las fotos se leen de una en una
// (así cada petición es pequeña) y cada una recibe todo lo leído hasta ese momento.
export function useReadTicket(storeId: string) {
  const [lines, setLines] = useState<ReadLine[] | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);

  // Devuelve la clave del error si algo falla, o null si todo fue bien.
  async function read(photos: TicketPhoto[]): Promise<ErrorKey | null> {
    if (progress || photos.length === 0) return null;
    const all: ReadLine[] = [];
    try {
      for (let i = 0; i < photos.length; i += 1) {
        setProgress({ current: i + 1, total: photos.length });
        const photo = photos[i] as TicketPhoto;
        const result = await trpcClient.ticket.read.mutate({
          storeId,
          imageBase64: photo.imageBase64,
          mimeType: photo.mimeType,
          previousLines: all.map((line) => line.name),
        });
        all.push(...result.lines);
      }
      setLines(all);
      return null;
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      return message === 'AI_NOT_CONFIGURED'
        ? 'ticketNotConfigured'
        : message === 'TICKET_READ_FAILED'
          ? 'ticketReadError'
          : 'ticketError';
    } finally {
      setProgress(null);
    }
  }

  return { lines, progress, read, reset: () => setLines(null) };
}
