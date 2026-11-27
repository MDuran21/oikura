import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useRouter } from '@/lib/router';

import { startTicket, type TicketPhoto } from './ticket-runner';
import { ticketErrorKey } from './use-ticket';

// Subir el ticket de una compra: se eligen las fotos, se crea en el servidor y se pasa a su página,
// donde se ve cómo se lee. A partir de ahí sigue solo aunque salgas.
export function useTicketStart(purchaseId: string) {
  const router = useRouter();
  const [photosOpen, setPhotosOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  // Clave de traducción del error al empezar, o null.
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  const openTicket = () => {
    setOpening(true);
    router.push({ pathname: '/ticket/[purchaseId]', params: { purchaseId } });
  };
  // Al volver de la pantalla del ticket el botón vuelve a estar listo.
  useFocusEffect(
    useCallback(() => {
      setOpening(false);
    }, []),
  );

  const readPhotos = async (photos: TicketPhoto[]) => {
    setStarting(true);
    setErrorKey(null);
    try {
      await startTicket(purchaseId, photos);
      setPhotosOpen(false);
      openTicket();
    } catch (error) {
      setErrorKey(ticketErrorKey(error instanceof Error ? error.message : null) ?? 'ticketError');
    } finally {
      setStarting(false);
    }
  };

  return {
    photosOpen,
    openPhotos: () => {
      setErrorKey(null);
      setPhotosOpen(true);
    },
    closePhotos: () => setPhotosOpen(false),
    starting,
    errorKey,
    opening,
    openTicket,
    readPhotos,
  };
}
