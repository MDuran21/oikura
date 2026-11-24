import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { InventoryEntry } from '@/lib/inventory-view';
import { trpc } from '@/lib/trpc';

// `needsDate`: es comida y todavía no tiene fecha de caducidad.
export type StockEntry = InventoryEntry & {
  id: string;
  needsDate: boolean;
  category: 'food' | 'non_food';
  openedShelfLifeDays: number | null;
};

// 'AAAA-MM-DD' como fecha local (new Date('AAAA-MM-DD') la leería en UTC y podría saltar de día).
const parseDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

type StockRow = {
  id: string;
  name: string;
  emoji: string | null;
  category: 'food' | 'non_food';
  openedShelfLifeDays: number | null;
  quantity: number;
  state: string;
  frozenAt: Date | string | null;
  expiresOn: string | null;
  createdAt: Date | string;
  locationName: string | null;
  storeName: string;
};

// Una fila del servidor (stock.list o stock.search) en la forma que usa la vista.
export function toStockEntry(row: StockRow): StockEntry {
  return {
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    category: row.category,
    openedShelfLifeDays: row.openedShelfLifeDays,
    needsDate: row.category === 'food' && row.expiresOn === null,
    quantity: row.quantity,
    locationName: row.locationName ?? '',
    storeName: row.storeName,
    status: row.state === 'draft' ? 'draft' : row.state === 'opened' ? 'opened' : 'active',
    expiresAt: row.expiresOn ? parseDay(row.expiresOn) : null,
    frozenAt: row.frozenAt ? new Date(row.frozenAt) : null,
    addedAt: new Date(row.createdAt),
  };
}

// Todo lo que hay en casa, para Inicio y avisos (el inventario usa la búsqueda paginada).
export function useStockEntries() {
  const { data } = useQuery(trpc.stock.list.queryOptions());
  return useMemo<StockEntry[] | undefined>(() => data?.map(toStockEntry), [data]);
}
