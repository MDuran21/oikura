import { useEffect, useMemo, useState } from 'react';

import {
  EMPTY_FILTERS,
  applyInventoryView,
  countActiveFilters,
  toggle,
  type Filters,
  type InventoryEntry,
  type SortKey,
} from '@/lib/inventory-view';

export type ActiveFilter = { group: keyof Filters; value: string };

// Búsqueda, orden y filtros sobre la lista de productos en casa.
// `initialExpiry === 'soon'` abre la vista ya filtrada por lo que caduca pronto (el "Ver todos" de Inicio).
export function useInventoryView<T extends InventoryEntry>(entries: T[], initialExpiry?: string) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('expiry');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  useEffect(() => {
    if (initialExpiry === 'soon') setFilters({ ...EMPTY_FILTERS, expiry: ['soon'] });
  }, [initialExpiry]);

  const items = useMemo(() => applyInventoryView(entries, { query, filters, sort }), [entries, query, filters, sort]);

  const activeFilters: ActiveFilter[] = (Object.keys(filters) as (keyof Filters)[]).flatMap((group) =>
    (filters[group] as string[]).map((value) => ({ group, value })),
  );

  function toggleFilter(group: keyof Filters, value: string) {
    setFilters((f) => ({ ...f, [group]: toggle(f[group] as string[], value) }) as Filters);
  }

  return {
    items,
    query,
    setQuery,
    sort,
    setSort,
    filters,
    activeFilters,
    activeCount: countActiveFilters(filters),
    toggleFilter,
    clearFilters: () => setFilters(EMPTY_FILTERS),
  };
}
