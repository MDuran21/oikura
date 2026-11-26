import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';

// Lo que queda por ordenar de una compra, y las acciones para ordenarlo y cerrarla.
export function useSortPurchase(purchaseId: string) {
  const queryClient = useQueryClient();
  const toSortKey = trpc.list.toSort.queryKey({ purchaseId });

  const query = useQuery(trpc.list.toSort.queryOptions({ purchaseId }));

  // No se espera a que terminen: tras guardar se puede navegar fuera, y no conviene que la lista de
  // debajo se repinte mientras la pantalla se cierra.
  const refresh = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: toSortKey }),
      queryClient.invalidateQueries({ queryKey: trpc.purchase.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.ticket.get.queryKey({ purchaseId }) }),
      // También el contador de compras abiertas de la cesta (puede dejar de estar al máximo).
      queryClient.invalidateQueries({ queryKey: trpc.store.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.stock.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.product.pathKey() }),
    ]);
  };

  const associate = useMutation(trpc.list.associate.mutationOptions({ onSuccess: refresh }));
  const createProduct = useMutation(trpc.list.createProductFromLine.mutationOptions({ onSuccess: refresh }));
  const ignore = useMutation(trpc.list.ignore.mutationOptions({ onSuccess: refresh }));
  const sort = useMutation(trpc.list.sort.mutationOptions({ onSuccess: refresh }));
  const close = useMutation(trpc.purchase.close.mutationOptions({ onSuccess: refresh }));
  const fillEmoji = useMutation(trpc.product.fillEmoji.mutationOptions({ onSuccess: refresh }));

  const lines = query.data ?? [];

  return {
    loading: query.isPending,
    // Ya se sabe qué hay por ordenar (si falla la carga, no hay que dar por hecho que no queda nada).
    loaded: query.data !== undefined,
    lines,
    loose: lines.filter((l) => l.productId === null),
    // Cuántas líneas quedan ahora mismo por ordenar (lee la caché ya refrescada).
    remaining: () => queryClient.getQueryData(toSortKey)?.length ?? 0,
    associate: (id: string, productId: string, onDone: () => void) =>
      associate.mutate({ id, productId }, { onSuccess: onDone }),
    associating: associate.isPending,
    associateFailed: associate.isError,
    createProduct: (
      input: {
        id: string;
        name: string;
        category: 'food' | 'non_food';
        locationId: string;
        shelfLifeDays?: number;
        openedShelfLifeDays?: number;
      },
      onDone: () => void,
    ) =>
      createProduct.mutate(input, {
        onSuccess: (created) => {
          // El emoji lo propone la IA después, para que crear no espere.
          fillEmoji.mutate({ id: created.id });
          onDone();
        },
      }),
    creating: createProduct.isPending,
    createError: createProduct.error?.message ?? null,
    resetCreate: () => createProduct.reset(),
    ignore: (id: string, onDone: () => void) => ignore.mutate({ id }, { onSuccess: onDone }),
    ignoring: ignore.isPending,
    save: (input: Parameters<typeof sort.mutate>[0], onDone: (result: { closed: boolean }) => void) =>
      sort.mutate(input, { onSuccess: onDone }),
    saving: sort.isPending,
    saveFailed: sort.isError,
    close: (onDone: () => void) => close.mutate({ id: purchaseId }, { onSuccess: onDone }),
    closing: close.isPending,
    closeFailed: close.isError,
    resetClose: () => close.reset(),
  };
}
