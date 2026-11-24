import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';

// Lo comprado y sin ordenar de una cesta, y las acciones para ordenarlo.
export function useSortPurchase(storeId: string) {
  const queryClient = useQueryClient();
  const toSortKey = trpc.list.toSort.queryKey({ storeId });

  const query = useQuery(trpc.list.toSort.queryOptions({ storeId }));
  const products = useQuery(trpc.product.list.queryOptions({ storeId }));

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: toSortKey }),
      queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.stock.list.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.product.list.queryKey() }),
    ]);

  const associate = useMutation(trpc.list.associate.mutationOptions({ onSuccess: refresh }));
  const createProduct = useMutation(trpc.list.createProductFromLine.mutationOptions({ onSuccess: refresh }));
  const ignore = useMutation(trpc.list.ignore.mutationOptions({ onSuccess: refresh }));
  const sort = useMutation(trpc.list.sort.mutationOptions({ onSuccess: refresh }));
  const reconcile = useMutation(trpc.ticket.reconcile.mutationOptions());
  const applyTicket = useMutation(trpc.ticket.applyReceipt.mutationOptions({ onSuccess: refresh }));
  const fillEmoji = useMutation(trpc.product.fillEmoji.mutationOptions({ onSuccess: refresh }));

  const lines = query.data ?? [];

  return {
    reconcile,
    applyTicket,
    loading: query.isPending,
    lines,
    loose: lines.filter((l) => l.productId === null),
    storeProducts: products.data,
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
    save: (input: Parameters<typeof sort.mutate>[0], onDone: () => void) =>
      sort.mutate(input, { onSuccess: onDone }),
    saving: sort.isPending,
    saveFailed: sort.isError,
  };
}
