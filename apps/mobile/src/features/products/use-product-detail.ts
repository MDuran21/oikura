import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';

// Datos completos de un producto (se piden al abrir su pantalla, no con la lista) y sus acciones.
export function useProductDetail(id: string) {
  const queryClient = useQueryClient();
  const detail = useQuery(trpc.product.get.queryOptions({ id }));

  // Lo que cambia un producto toca la lista de la cesta, el inventario y lo apuntado en las listas.
  // No se espera a que termine: la pantalla se cierra en cuanto el servidor responde, sin quedarse
  // repintando (y reordenando la lista de debajo) mientras se vuelve a pedir todo.
  const refresh = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.product.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.store.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.stock.pathKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.list.pathKey() }),
    ]);
  };

  const update = useMutation(trpc.product.update.mutationOptions({ onSuccess: refresh }));
  const remove = useMutation(trpc.product.delete.mutationOptions({ onSuccess: refresh }));

  return {
    product: detail.data,
    loading: detail.isPending,
    failed: detail.isError,
    retry: () => void detail.refetch(),
    update,
    remove,
    // Clave de traducción del error al guardar, o null.
    updateErrorKey: update.error
      ? update.error.message === 'PRODUCT_ALREADY_EXISTS'
        ? ('productExists' as const)
        : ('updateProductError' as const)
      : null,
  };
}
