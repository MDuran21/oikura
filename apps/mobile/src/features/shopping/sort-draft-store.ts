import * as SecureStore from 'expo-secure-store';

import type { DraftCard } from '@/features/stock/use-stock-draft';

// Lo que llevas ajustado a mano al ordenar una compra (cards, cuáles has aceptado y con qué cantidad se
// vio cada línea). Se guarda solo en el móvil, por compra, para que salir de la pantalla o cerrar la app
// no lo pierda. En memoria para volver al instante, y en disco (con un poco de espera) para sobrevivir
// a cerrar la app.
export type SortDraft = {
  cards: DraftCard[];
  accepted: string[];
  seen: Record<string, number>;
  // Cards plegadas (por producto).
  collapsed?: string[];
};

const WRITE_DELAY_MS = 400;
const memory = new Map<string, SortDraft>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const keyOf = (purchaseId: string) => `sortdraft_${purchaseId}`;

export function loadSortDraft(purchaseId: string): SortDraft | null {
  const cached = memory.get(purchaseId);
  if (cached) return cached;
  try {
    const raw = SecureStore.getItem(keyOf(purchaseId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SortDraft;
    if (!Array.isArray(parsed.cards) || !Array.isArray(parsed.accepted) || typeof parsed.seen !== 'object') return null;
    memory.set(purchaseId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function write(purchaseId: string) {
  timers.delete(purchaseId);
  const draft = memory.get(purchaseId);
  const key = keyOf(purchaseId);
  if (!draft || draft.cards.length === 0) {
    void SecureStore.deleteItemAsync(key).catch(() => undefined);
    return;
  }
  void SecureStore.setItemAsync(key, JSON.stringify(draft)).catch(() => undefined);
}

export function saveSortDraft(purchaseId: string, draft: SortDraft) {
  memory.set(purchaseId, draft);
  const pending = timers.get(purchaseId);
  if (pending) clearTimeout(pending);
  timers.set(
    purchaseId,
    setTimeout(() => write(purchaseId), WRITE_DELAY_MS),
  );
}

// Escribe ya lo pendiente (al salir de la pantalla o al mandar la app a segundo plano).
export function flushSortDraft(purchaseId: string) {
  const pending = timers.get(purchaseId);
  if (!pending) return;
  clearTimeout(pending);
  write(purchaseId);
}

// La compra se cerró o ya no existe: su borrador no sirve.
export function clearSortDraft(purchaseId: string) {
  const pending = timers.get(purchaseId);
  if (pending) clearTimeout(pending);
  timers.delete(purchaseId);
  memory.delete(purchaseId);
  void SecureStore.deleteItemAsync(keyOf(purchaseId)).catch(() => undefined);
}
