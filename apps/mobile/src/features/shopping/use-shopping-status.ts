import { useQuery } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';

// Qué cestas están comprando ahora y cuáles tienen compra sin ordenar (comprada, sin pasar al inventario).
export function useShoppingStatus() {
  const { data: stores } = useQuery(trpc.store.list.queryOptions());

  const shopping = (stores ?? []).filter((store) => store.shopping);
  const toSort = (stores ?? []).filter((store) => store.drafts > 0);

  return { shopping, toSort };
}
