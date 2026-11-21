import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';

// Lista de la compra de una cesta: lo apuntado, el catálogo para sugerir y las acciones.
export function useShoppingList(storeId: string) {
  const queryClient = useQueryClient();
  const listKey = trpc.list.get.queryKey({ storeId });

  const list = useQuery(trpc.list.get.queryOptions({ storeId }));
  const catalog = useQuery(trpc.product.list.queryOptions({ storeId }));

  // Tras cambiar la lista hay que refrescar también los contadores de las pestañas.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: listKey }),
      queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() }),
    ]);

  const add = useMutation(trpc.list.add.mutationOptions({ onSuccess: refresh }));
  const addExisting = useMutation(trpc.list.addExisting.mutationOptions({ onSuccess: refresh }));
  const setQuantity = useMutation(trpc.list.setQuantity.mutationOptions({ onSuccess: refresh }));
  const remove = useMutation(trpc.list.remove.mutationOptions({ onSuccess: refresh }));
  const finish = useMutation(trpc.list.finish.mutationOptions({ onSuccess: refresh }));

  // Tachar se toca muchas veces seguidas mientras compras: se pinta al momento
  // y se deshace solo si el servidor falla.
  const setInCart = useMutation(
    trpc.list.setInCart.mutationOptions({
      onMutate: async ({ id, inCart }) => {
        await queryClient.cancelQueries({ queryKey: listKey });
        const previous = queryClient.getQueryData(listKey);
        queryClient.setQueryData(listKey, (old: typeof list.data) =>
          old?.map((item) => (item.id === id ? { ...item, inCart } : item)),
        );
        return { previous };
      },
      onError: (_error, _input, context) => {
        if (context?.previous) queryClient.setQueryData(listKey, context.previous);
      },
      onSettled: refresh,
    }),
  );

  const items = list.data;
  const pending = items?.filter((item) => !item.inCart) ?? [];
  const inCart = items?.filter((item) => item.inCart) ?? [];

  // Para sugerir al escribir: moldes de la cesta que no están ya apuntados.
  const onListIds = new Set(items?.map((item) => item.productId));
  const suggestable = (catalog.data ?? []).filter((p) => !onListIds.has(p.id));

  return {
    items,
    pending,
    inCart,
    suggestable,
    loading: list.isPending,
    addNames: (names: string[]) => add.mutate({ storeId, names }),
    addExisting: (productId: string) => addExisting.mutate({ productId }),
    adding: add.isPending || addExisting.isPending,
    setQuantity: (id: string, quantity: number) => setQuantity.mutate({ id, quantity }),
    remove: (id: string) => remove.mutate({ id }),
    toggleInCart: (id: string, inCart: boolean) => setInCart.mutate({ id, inCart }),
    finish: () => finish.mutate({ storeId }),
    finishing: finish.isPending,
    finishFailed: finish.error !== null,
  };
}
