import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useStockDraft, type DraftProduct } from '@/features/stock/use-stock-draft';
import { isoToInput } from '@/lib/date-input';

import { clearSortDraft, flushSortDraft, loadSortDraft, saveSortDraft } from './sort-draft-store';
import type { useSortPurchase } from './use-sort-purchase';

type Sorter = ReturnType<typeof useSortPurchase>;

const toggleIn = (set: Set<string>, id: string) => {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
};

// El "Ajustar a mano" de una compra: las cards que salen de lo comprado, cuáles has aceptado y cuáles
// tienes plegadas. Todo se guarda solo en el móvil (salir o cerrar la app no lo pierde) y se mantiene al
// día con lo que queda por ordenar. `finished`: la compra se cerró o ya no existe, y se olvida el borrador.
export function useSortDraft(purchaseId: string, sorter: Sorter, finished: boolean) {
  // Lo que se llevaba ajustado a mano de esta compra (si se salió antes), para seguir igual.
  const [stored] = useState(() => loadSortDraft(purchaseId));
  const draft = useStockDraft(stored?.cards);
  // Solo se guarda lo que has aceptado: dar luz verde a cada card.
  const [accepted, setAccepted] = useState<Set<string>>(() => new Set(stored?.accepted ?? []));
  // Cards plegadas: también se recuerdan al salir y volver.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(stored?.collapsed ?? []));

  // Las líneas con producto pasan a ser cards de stock, una sola vez cada una.
  const seenLines = useRef(new Set<string>(Object.keys(stored?.seen ?? {})));
  // Cantidad con la que se vio cada línea, para aplicar solo la diferencia cuando el ticket la cambia:
  // así lo que hayas ajustado a mano (fechas, tandas, ubicación) se conserva.
  const seenQuantity = useRef(new Map<string, number>(Object.entries(stored?.seen ?? {})));
  // Réplica reactiva de seenLines: indica cuándo las cards ya están montadas.
  const [processed, setProcessed] = useState<Set<string>>(() => new Set(Object.keys(stored?.seen ?? {})));

  useEffect(() => {
    if (!sorter.loaded) return;
    // Lo que ya no está por ordenar (se guardó o se quitó, aquí o en otro móvil) sale del borrador.
    const present = new Set(sorter.lines.map((l) => l.id));
    for (const id of [...seenLines.current]) {
      if (!present.has(id)) {
        seenLines.current.delete(id);
        seenQuantity.current.delete(id);
      }
    }
    const productsLeft = new Set(sorter.lines.flatMap((l) => (l.productId ? [l.productId] : [])));
    for (const card of draft.cards) if (!productsLeft.has(card.product.id)) draft.remove(card.product.id);

    for (const line of sorter.lines) {
      if (line.productId === null || !seenLines.current.has(line.id)) continue;
      const before = seenQuantity.current.get(line.id);
      if (before !== undefined && before !== line.quantity) {
        draft.shiftQuantity(line.productId, line.quantity - before);
      }
      seenQuantity.current.set(line.id, line.quantity);
    }

    const fresh = sorter.lines.filter((l) => l.productId !== null && !seenLines.current.has(l.id));
    if (fresh.length === 0) return;

    const grouped = new Map<string, { product: DraftProduct; lots: { quantity: number; date: string | null }[] }>();
    for (const line of fresh) {
      seenLines.current.add(line.id);
      seenQuantity.current.set(line.id, line.quantity);
      const productId = line.productId as string;
      const lot = { quantity: line.quantity, date: line.expiresOn ? isoToInput(line.expiresOn) : null };

      const nonFood = (line.category ?? 'food') !== 'food';

      // Si ya hay card de ese producto, la línea nueva se suma como otra tanda (o, si no caduca, a su cantidad).
      if (draft.cards.some((c) => c.product.id === productId)) {
        if (nonFood) draft.addQuantity(productId, lot.quantity);
        else draft.addLotWith(productId, lot.quantity, lot.date ?? '');
        continue;
      }
      const group = grouped.get(productId);
      if (group) {
        const first = group.lots[0];
        if (nonFood && first) group.lots[0] = { ...first, quantity: first.quantity + lot.quantity };
        else group.lots.push(lot);
      } else {
        grouped.set(productId, {
          product: {
            id: productId,
            name: line.name,
            emoji: line.emoji,
            storeName: line.storeName,
            category: line.category ?? 'food',
            defaultLocationId: line.defaultLocationId,
            shelfLifeDays: line.shelfLifeDays,
            openedShelfLifeDays: line.openedShelfLifeDays,
          },
          lots: [lot],
        });
      }
    }
    for (const { product, lots } of grouped.values()) draft.add(product, lots);
    setProcessed(new Set(seenLines.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorter.lines, sorter.loaded]);

  // Todo lo que tocas a mano se guarda solo en el móvil: salir o cerrar la app no lo pierde.
  useEffect(() => {
    if (!sorter.loaded) return;
    saveSortDraft(purchaseId, {
      cards: draft.cards,
      accepted: [...accepted],
      seen: Object.fromEntries(seenQuantity.current),
      // Solo las de cards que siguen ahí.
      collapsed: [...collapsed].filter((id) => draft.cards.some((c) => c.product.id === id)),
    });
  }, [draft.cards, accepted, collapsed, sorter.lines, sorter.loaded, purchaseId]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushSortDraft(purchaseId);
    });
    return () => {
      sub.remove();
      flushSortDraft(purchaseId);
    };
  }, [purchaseId]);

  // Solo se olvida el borrador si la compra se cerró o ya no existe (un fallo de red no cuenta).
  useEffect(() => {
    if (finished) clearSortDraft(purchaseId);
  }, [finished, purchaseId]);

  return {
    draft,
    accepted,
    toggleAccepted: (productId: string) => setAccepted((all) => toggleIn(all, productId)),
    clearAccepted: () => setAccepted(new Set()),
    collapsed,
    toggleCollapsed: (productId: string) => setCollapsed((all) => toggleIn(all, productId)),
    // Hasta que las cards de lo asociado no están montadas (tardan más) se sigue mostrando el skeleton.
    cardsReady: sorter.lines.every((l) => l.productId === null || processed.has(l.id)),
  };
}
