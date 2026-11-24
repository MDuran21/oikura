import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { EMPTY_FILTERS, countActiveFilters, toggle, type Filters, type SortKey } from '@/lib/inventory-view';
import { trpc } from '@/lib/trpc';
import { useDebounced } from '@/lib/use-debounced';

import { toStockEntry } from './use-stock-entries';

export type ActiveFilter = { group: keyof Filters; value: string };

const PAGE_SIZE = 30;
const DEBOUNCE_MS = 250;

const pad = (n: number) => String(n).padStart(2, '0');
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Búsqueda, orden y filtros del inventario, resueltos en el servidor y página a página.
// Al escribir espera a que pares; al cambiar algo deja lo anterior en pantalla hasta que llega lo nuevo.
// `initialExpiry === 'soon'` abre la vista ya filtrada por lo que caduca pronto (el "Ver todos" de Inicio).
export function useInventoryView(initialExpiry?: string) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('expiry');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  useEffect(() => {
    if (initialExpiry === 'soon') setFilters({ ...EMPTY_FILTERS, expiry: ['soon'] });
  }, [initialExpiry]);

  const typed = query.trim();
  const settledQuery = useDebounced(typed, DEBOUNCE_MS);

  const search = useInfiniteQuery(
    trpc.stock.search.infiniteQueryOptions(
      { query: settledQuery, sort, ...filters, today: localToday(), limit: PAGE_SIZE },
      {
        getNextPageParam: (last) => last.nextCursor ?? undefined,
        placeholderData: keepPreviousData,
      },
    ),
  );

  // Sin repetidos por si alguna fila se movió entre páginas.
  const items = useMemo(() => {
    if (!search.data) return undefined;
    const seen = new Set<string>();
    return search.data.pages
      .flatMap((page) => page.items)
      .filter((row) => (seen.has(row.id) ? false : (seen.add(row.id), true)))
      .map(toStockEntry);
  }, [search.data]);

  const activeFilters: ActiveFilter[] = (Object.keys(filters) as (keyof Filters)[]).flatMap((group) =>
    (filters[group] as string[]).map((value) => ({ group, value })),
  );

  function toggleFilter(group: keyof Filters, value: string) {
    setFilters((f) => ({ ...f, [group]: toggle(f[group] as string[], value) }) as Filters);
  }

  const activeCount = countActiveFilters(filters);

  return {
    // undefined solo en la primera carga.
    items,
    loading: search.isPending,
    // Hay resultados en pantalla pero se está pidiendo lo nuevo (o aún escribes).
    refreshing: typed !== settledQuery || (search.isFetching && !search.isFetchingNextPage && !search.isPending),
    // Sin nada que buscar ni filtrar: la casa está vacía de verdad.
    unfiltered: settledQuery === '' && activeCount === 0,
    failed: search.isError && !search.isFetching,
    retry: () => void search.refetch(),
    loadMore: () => {
      if (search.hasNextPage && !search.isFetchingNextPage) void search.fetchNextPage();
    },
    loadingMore: search.isFetchingNextPage,
    query,
    setQuery,
    sort,
    setSort,
    filters,
    activeFilters,
    activeCount,
    toggleFilter,
    clearFilters: () => setFilters(EMPTY_FILTERS),
  };
}
