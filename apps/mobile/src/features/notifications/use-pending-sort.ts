import { useQuery } from '@tanstack/react-query';

import { useStockEntries } from '@/features/inventory/use-stock-entries';
import { trpc } from '@/lib/trpc';

// Cuánto queda por guardar bien tras una compra: compras abiertas (por ordenar o por cerrar) y stock en borrador.
export function usePendingSort() {
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  const entries = useStockEntries();

  const fromLists = stores?.reduce((n, s) => n + s.purchases, 0) ?? 0;
  const fromStock = entries?.filter((e) => e.status === 'draft').length ?? 0;

  return fromLists + fromStock;
}
