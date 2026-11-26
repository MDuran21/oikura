import { useSyncExternalStore } from 'react';

import { queryClient } from '@/lib/query-client';
import { trpc, trpcClient } from '@/lib/trpc';

// Motor del ticket. Vive fuera de las pantallas: mientras la app esté abierta, las fotos se siguen
// mandando aunque salgas de la página del ticket o de ordenar. Cada paso lo guarda el servidor, así
// que lo que haga falta saber (por dónde va, qué se leyó) siempre se pide al servidor, no a este motor.
// Aquí solo se guarda lo que el servidor no tiene: las fotos que faltan por mandar (en memoria; si se
// cierra la app se pierden y habrá que volver a hacerlas).

export type TicketPhoto = {
  key: string;
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
};

type Run = {
  purchaseId: string;
  // Fotos aún por mandar, por su número dentro del ticket.
  photos: Map<number, TicketPhoto>;
  running: boolean;
  // Error de la última pasada que el servidor puede no conocer (p. ej. sin conexión).
  error: string | null;
};

const runs = new Map<string, Run>();
const listeners = new Set<() => void>();
let snapshot = 0;

function emit() {
  snapshot += 1;
  listeners.forEach((listener) => listener());
}

function refresh(purchaseId: string) {
  void queryClient.invalidateQueries({ queryKey: trpc.ticket.get.queryKey({ purchaseId }) });
  void queryClient.invalidateQueries({ queryKey: trpc.purchase.pathKey() });
}

const codeOf = (error: unknown) => (error instanceof Error ? error.message : 'TICKET_ERROR');

function runOf(ticketId: string, purchaseId: string): Run {
  let run = runs.get(ticketId);
  if (!run) {
    run = { purchaseId, photos: new Map(), running: false, error: null };
    runs.set(ticketId, run);
  }
  return run;
}

// Manda las fotos que falten, en orden, y luego pide el emparejado. Si algo falla se para: las fotos
// que quedan siguen en memoria para reintentar.
async function drive(ticketId: string) {
  const run = runs.get(ticketId);
  if (!run || run.running) return;
  run.running = true;
  run.error = null;
  emit();
  try {
    for (const index of [...run.photos.keys()].sort((a, b) => a - b)) {
      const photo = run.photos.get(index) as TicketPhoto;
      await trpcClient.ticket.readPhoto.mutate({
        ticketId,
        index,
        imageBase64: photo.imageBase64,
        mimeType: photo.mimeType,
      });
      run.photos.delete(index);
      emit();
      refresh(run.purchaseId);
    }
    await trpcClient.ticket.pair.mutate({ ticketId });
  } catch (error) {
    const code = codeOf(error);
    // Otra petición (de otro móvil, o una anterior que sigue viva) está con él: no es un error,
    // la pantalla ve en el servidor que se está trabajando y espera.
    run.error = code === 'TICKET_BUSY' ? null : code;
  } finally {
    run.running = false;
    emit();
    refresh(run.purchaseId);
  }
}

// Empieza el ticket de una compra con sus fotos. Si ya había uno (otro móvil lo empezó antes), se usa
// ese y estas fotos no se mandan: la pantalla enseña cómo va el que ya existe.
export async function startTicket(purchaseId: string, photos: TicketPhoto[]): Promise<string> {
  const started = await trpcClient.ticket.start.mutate({ purchaseId, photos: photos.length });
  refresh(purchaseId);
  if (started.created) {
    const run = runOf(started.id, purchaseId);
    photos.forEach((photo, index) => run.photos.set(index, photo));
    void drive(started.id);
  }
  return started.id;
}

// Continúa un ticket cortado a medias con fotos nuevas para lo que faltaba.
export async function resumeTicket(ticketId: string, purchaseId: string, photos: TicketPhoto[]) {
  const run = runOf(ticketId, purchaseId);
  run.error = null;
  const { firstIndex } = await trpcClient.ticket.resume.mutate({ ticketId, photos: photos.length });
  run.photos.clear();
  photos.forEach((photo, index) => run.photos.set(firstIndex + index, photo));
  void drive(ticketId);
}

// Vuelve a intentarlo con lo que haya: las fotos que quedaron en memoria, o solo el emparejado.
export function retryTicket(ticketId: string, purchaseId: string) {
  runOf(ticketId, purchaseId);
  void drive(ticketId);
}

// Empareja con lo ya leído, olvidando las fotos que faltaran.
export function pairTicket(ticketId: string, purchaseId: string) {
  runOf(ticketId, purchaseId).photos.clear();
  void drive(ticketId);
}

// El ticket se aplicó o se descartó: nada más que mandar.
export function forgetTicket(ticketId: string) {
  if (runs.delete(ticketId)) emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Cómo va el motor con un ticket: si está mandando algo, cuántas fotos le quedan en memoria y el
// último error que el servidor podría no tener.
export function useTicketRun(ticketId: string | undefined) {
  useSyncExternalStore(subscribe, () => snapshot);
  const run = ticketId ? runs.get(ticketId) : undefined;
  return {
    running: run?.running ?? false,
    pendingPhotos: run?.photos.size ?? 0,
    error: run?.error ?? null,
  };
}

// Aviso para la pantalla de ordenar de una compra (p. ej. "Ticket aplicado: …"), que lo enseña al volver.
const notices = new Map<string, string>();
export const setPurchaseNotice = (purchaseId: string, text: string) => notices.set(purchaseId, text);
export function takePurchaseNotice(purchaseId: string) {
  const text = notices.get(purchaseId) ?? null;
  notices.delete(purchaseId);
  return text;
}
