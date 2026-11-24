import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { trpc } from '@/lib/trpc';
import { useDebounced } from '@/lib/use-debounced';

const PAGE_SIZE = 20;
const DEBOUNCE_MS = 250;

// Cestas buscadas en el servidor por letras del nombre, de página en página.
export function useStoreSearch(text: string) {
  const typed = text.trim();
  const query = useDebounced(typed, DEBOUNCE_MS);

  const search = useInfiniteQuery(
    trpc.store.search.infiniteQueryOptions(
      { query, limit: PAGE_SIZE },
      {
        getNextPageParam: (last) => last.nextCursor ?? undefined,
        placeholderData: keepPreviousData,
      },
    ),
  );

  const items = useMemo(() => {
    if (!search.data) return [];
    const seen = new Set<string>();
    return search.data.pages
      .flatMap((page) => page.items)
      .filter((row) => (seen.has(row.id) ? false : (seen.add(row.id), true)));
  }, [search.data]);

  return {
    items,
    // Primera carga, o buscando: la lista se sustituye por skeletons.
    loading: search.isPending || typed !== query || (search.isFetching && !search.isFetchingNextPage),
    // Sin buscar nada y sin cestas: no hay ninguna creada.
    noStores: query === '' && search.isSuccess && items.length === 0,
    failed: search.isError && !search.isFetching,
    retry: () => void search.refetch(),
    loadingMore: search.isFetchingNextPage,
    loadMore: () => {
      if (search.hasNextPage && !search.isFetchingNextPage) void search.fetchNextPage();
    },
  };
}
