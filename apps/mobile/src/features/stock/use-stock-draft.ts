import { useRef, useState } from 'react';

import { dateInDays } from '@/lib/expiry';
import { dateToInput } from '@/lib/date-input';

export type DraftProduct = {
  id: string;
  name: string;
  emoji: string | null;
  storeName: string;
  category: 'food' | 'non_food';
  defaultLocationId: string | null;
  shelfLifeDays: number | null;
  openedShelfLifeDays: number | null;
};

// Una tanda de unidades con su propia caducidad, escrita como dd/mm/aa (vacío = sin fecha).
export type Lot = { key: number; quantity: number; date: string };
export type DraftCard = { product: DraftProduct; locationId: string | null; lots: Lot[] };

const MAX_QUANTITY = 100;

// Lo que vas a meter en casa antes de guardarlo: una card por producto elegido, que
// empieza con lo que el producto ya sabe (su ubicación habitual y su duración).
// `initial`: cards que ya había (un borrador guardado) para seguir donde se dejó.
export function useStockDraft(initial?: DraftCard[]) {
  const [cards, setCards] = useState<DraftCard[]>(() => initial ?? []);
  const nextKey = useRef(Math.max(-1, ...(initial ?? []).flatMap((c) => c.lots.map((l) => l.key))) + 1);

  const newLot = (quantity: number, date: string): Lot => ({ key: nextKey.current++, quantity, date });

  const update = (productId: string, change: (card: DraftCard) => DraftCard) =>
    setCards((all) => all.map((c) => (c.product.id === productId ? change(c) : c)));

  const updateLot = (productId: string, key: number, change: (lot: Lot) => Lot) =>
    update(productId, (c) => ({ ...c, lots: c.lots.map((l) => (l.key === key ? change(l) : l)) }));

  return {
    cards,
    // `initialLots`: tandas ya conocidas (viene de una compra). Con fecha null sale la que calcula el producto.
    add: (product: DraftProduct, initialLots?: { quantity: number; date: string | null }[]) =>
      setCards((all) =>
        all.some((c) => c.product.id === product.id)
          ? all
          : [
              ...all,
              {
                product,
                locationId: product.defaultLocationId,
                // Si el producto trae "dura N días", la fecha sale ya calculada desde hoy.
                lots: (initialLots && initialLots.length > 0 ? initialLots : [{ quantity: 1, date: null }]).map((l) =>
                  newLot(
                    Math.min(MAX_QUANTITY, Math.max(1, l.quantity)),
                    l.date ??
                      (product.category === 'food' && product.shelfLifeDays
                        ? dateToInput(dateInDays(product.shelfLifeDays).date)
                        : ''),
                  ),
                ),
              },
            ],
      ),
    remove: (productId: string) => setCards((all) => all.filter((c) => c.product.id !== productId)),
    setLocation: (productId: string, locationId: string) => update(productId, (c) => ({ ...c, locationId })),
    setQuantity: (productId: string, key: number, quantity: number) =>
      updateLot(productId, key, (l) => ({ ...l, quantity: Math.min(MAX_QUANTITY, Math.max(1, quantity)) })),
    setDate: (productId: string, key: number, date: string) => updateLot(productId, key, (l) => ({ ...l, date })),
    // Otra fecha: si ya hay varias unidades, una se separa para ella; si no, se suma una más.
    addLot: (productId: string) =>
      update(productId, (c) => {
        const donor = c.lots.find((l) => l.quantity > 1);
        const lots = donor
          ? c.lots.map((l) => (l.key === donor.key ? { ...l, quantity: l.quantity - 1 } : l))
          : c.lots;
        return { ...c, lots: [...lots, newLot(1, '')] };
      }),
    addLotWith: (productId: string, quantity: number, date: string) =>
      update(productId, (c) => ({ ...c, lots: [...c.lots, newLot(Math.min(MAX_QUANTITY, quantity), date)] })),
    // Lo no comestible no caduca: las unidades de más se suman a la única fila en vez de crear otra tanda.
    addQuantity: (productId: string, quantity: number) =>
      update(productId, (c) => {
        const [first, ...rest] = c.lots;
        if (!first) return c;
        return { ...c, lots: [{ ...first, quantity: Math.min(MAX_QUANTITY, first.quantity + quantity) }, ...rest] };
      }),
    // El ticket cambia la cantidad de una línea: se aplica solo la diferencia, sin tocar fechas ni tandas
    // que el usuario haya ajustado. Suma a la última tanda o resta de las que tengan más de una unidad.
    shiftQuantity: (productId: string, delta: number) =>
      update(productId, (c) => {
        if (delta > 0) {
          const last = c.lots[c.lots.length - 1];
          if (!last) return c;
          return {
            ...c,
            lots: c.lots.map((l) =>
              l.key === last.key ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + delta) } : l,
            ),
          };
        }
        let toRemove = -delta;
        const lots = [...c.lots]
          .reverse()
          .map((l) => {
            const take = Math.min(toRemove, l.quantity - 1);
            toRemove -= take;
            return { ...l, quantity: l.quantity - take };
          })
          .reverse();
        return { ...c, lots };
      }),
    removeLot: (productId: string, key: number) =>
      update(productId, (c) => (c.lots.length > 1 ? { ...c, lots: c.lots.filter((l) => l.key !== key) } : c)),
  };
}

export type StockDraft = ReturnType<typeof useStockDraft>;
