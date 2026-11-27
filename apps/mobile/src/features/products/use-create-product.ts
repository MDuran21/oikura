import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryClient as sharedClient } from '@/lib/query-client';
import { trpc, trpcClient } from '@/lib/trpc';

type NewProduct = {
  name: string;
  storeId: string;
  defaultLocationId: string;
  category: 'food' | 'non_food';
  emoji?: string;
  shelfLifeDays?: number;
  openedShelfLifeDays?: number;
};

// Crea un producto en una cesta y refresca las listas afectadas.
// Si no trae emoji, se lo pide a la IA en segundo plano: crear no espera a esa respuesta.
export function useCreateProduct() {
  const queryClient = useQueryClient();

  const mutation = useMutation(
    trpc.product.create.mutationOptions({
      // No se espera a que termine: la pantalla se cierra en cuanto el servidor responde, sin quedarse
      // repintando (y reordenando la lista de debajo) mientras se vuelve a pedir todo.
      onSuccess: () => {
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: trpc.product.pathKey() }),
          queryClient.invalidateQueries({ queryKey: trpc.store.get.queryKey() }),
          queryClient.invalidateQueries({ queryKey: trpc.store.pathKey() }),
        ]);
      },
    }),
  );

  function createProduct(input: NewProduct, onCreated: (created: { id: string; name: string }) => void) {
    mutation.mutate(input, {
      onSuccess: (created) => {
        if (!input.emoji) {
          trpcClient.product.fillEmoji
            .mutate({ id: created.id })
            .then(() => sharedClient.invalidateQueries({ queryKey: trpc.product.pathKey() }))
            .catch(() => {});
        }
        onCreated(created);
      },
    });
  }

  return {
    createProduct,
    isPending: mutation.isPending,
    // Clave de traducción del error, o null si no lo hay.
    errorKey: mutation.error
      ? mutation.error.message === 'PRODUCT_ALREADY_EXISTS'
        ? ('productExists' as const)
        : ('createProductError' as const)
      : null,
  };
}
