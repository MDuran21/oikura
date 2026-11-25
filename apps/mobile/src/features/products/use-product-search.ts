import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { trpc } from '@/lib/trpc';
import { useDebounced } from '@/lib/use-debounced';

// Lo que tarda en pedir desde que dejas de escribir.
const DEBOUNCE_MS = 250;

type Options = {
  storeId?: string;
  excludeOnList?: boolean;
  // Los que ya están en la lista salen al final (marcados), en vez de quitarlos.
  onListLast?: boolean;
  excludeIds?: string[];
  suggestedFirst?: boolean;
  category?: 'food' | 'non_food';
  hasShelfLife?: boolean;
  hasOpenedShelfLife?: boolean;
  // Resultados por página. En un desplegable basta con pocos; en una lista con scroll, más.
  pageSize?: number;
  // Por debajo de estas letras no se busca (0 = con el campo vacío lista todo, paginado).
  minLength?: number;
  // Para no pedir nada mientras, por ejemplo, el sheet está cerrado.
  enabled?: boolean;
};

// Buscador de productos contra el servidor: espera a que dejes de escribir, pide solo una página,
// mantiene los resultados anteriores mientras llegan los nuevos (sin parpadeos) y trae más al
// llegar al final con `loadMore`.
export function useProductSearch(text: string, options: Options = {}) {
  const {
    pageSize = 20,
    minLength = 0,
    enabled = true,
    storeId,
    excludeOnList,
    onListLast,
    suggestedFirst,
    category,
    hasShelfLife,
    hasOpenedShelfLife,
  } = options;
  const typed = text.trim();
  const query = useDebounced(typed, DEBOUNCE_MS);
  // Ordenadas para que la misma exclusión no cree otra entrada en la caché.
  const excludeIds = useMemo(() => [...(options.excludeIds ?? [])].sort(), [options.excludeIds]);

  // Se busca solo con lo escrito ya asentado y con letras suficientes.
  const active = enabled && typed.length >= minLength && query.length >= minLength;

  const search = useInfiniteQuery(
    trpc.product.search.infiniteQueryOptions(
      {
        query,
        storeId,
        excludeOnList,
        onListLast,
        suggestedFirst,
        category,
        hasShelfLife,
        hasOpenedShelfLife,
        excludeIds: excludeIds.length > 0 ? excludeIds : undefined,
        limit: pageSize,
      },
      {
        enabled: active,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
        placeholderData: keepPreviousData,
      },
    ),
  );

  // Las páginas pueden solaparse si algo cambia entre una y otra: sin repetidos.
  const items = useMemo(() => {
    if (!active || !search.data) return [];
    const seen = new Set<string>();
    return search.data.pages
      .flatMap((page) => page.items)
      .filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
  }, [active, search.data]);

  const settling = typed !== query;

  return {
    items,
    active,
    // Primera carga, sin nada que enseñar todavía.
    loading: active && search.isPending,
    // Hay resultados en pantalla pero se está pidiendo lo nuevo (o aún escribes).
    refreshing: (active || typed.length >= minLength) && (settling || (search.isFetching && !search.isFetchingNextPage)),
    // Solo se dice "nada" cuando la respuesta es de lo escrito ahora mismo.
    empty:
      active && !settling && search.isSuccess && !search.isPlaceholderData && !search.isFetching && items.length === 0,
    failed: active && search.isError && !search.isFetching,
    retry: () => void search.refetch(),
    hasMore: search.hasNextPage,
    loadingMore: search.isFetchingNextPage,
    loadMore: () => {
      if (search.hasNextPage && !search.isFetchingNextPage) void search.fetchNextPage();
    },
  };
}
