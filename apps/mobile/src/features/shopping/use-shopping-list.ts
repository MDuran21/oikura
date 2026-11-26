import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { trpc } from '@/lib/trpc';

// Lista de la compra de una cesta: lo apuntado, el catálogo para sugerir y las acciones.
export function useShoppingList(storeId: string) {
  const queryClient = useQueryClient();
  // Mientras haya cambios en curso hechos desde esta pantalla, sus recargas no son "algo de fuera".
  const mutating = useIsMutating();
  const listKey = trpc.list.get.queryKey({ storeId });

  const list = useQuery(trpc.list.get.queryOptions({ storeId }));
  const suggestionList = useQuery(trpc.suggestion.list.queryOptions({ storeId }));
  // Al decidir una sugerencia desaparece al momento, sin esperar al servidor.
  const [decided, setDecided] = useState<string[]>([]);

  // Tras cambiar la lista hay que refrescar también los contadores de las pestañas.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: listKey }),
      queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.store.get.queryKey({ id: storeId }) }),
      queryClient.invalidateQueries({ queryKey: trpc.suggestion.list.queryKey() }),
      // Terminar la compra crea una compra nueva por ordenar.
      queryClient.invalidateQueries({ queryKey: trpc.purchase.pathKey() }),
      // Lo apuntado deja de salir en el buscador.
      queryClient.invalidateQueries({ queryKey: trpc.product.search.pathKey() }),
    ]);

  const add = useMutation(trpc.list.add.mutationOptions({ onSuccess: refresh }));
  const addExisting = useMutation(trpc.list.addExisting.mutationOptions({ onSuccess: refresh }));
  const dismiss = useMutation(trpc.suggestion.dismiss.mutationOptions({ onSuccess: refresh }));

  // Cambiar la cantidad se toca muchas veces seguidas: se pinta al momento.
  const setQuantity = useMutation(
    trpc.list.setQuantity.mutationOptions({
      onMutate: async ({ id, quantity }) => {
        await queryClient.cancelQueries({ queryKey: listKey });
        const previous = queryClient.getQueryData(listKey);
        queryClient.setQueryData(listKey, (old: typeof list.data) =>
          old?.map((item) => (item.id === id ? { ...item, quantity } : item)),
        );
        return { previous };
      },
      onError: (_error, _input, context) => {
        if (context?.previous) queryClient.setQueryData(listKey, context.previous);
      },
      onSettled: refresh,
    }),
  );
  const remove = useMutation(trpc.list.remove.mutationOptions({ onSuccess: refresh }));
  // Líneas que se están quitando ahora mismo, para que se vea que algo está pasando.
  const [removing, setRemoving] = useState<string[]>([]);
  // Al terminar se navega a ordenar: no se espera a la recarga, para no repintar la lista mientras se va.
  const finish = useMutation(trpc.list.finish.mutationOptions({ onSuccess: () => void refresh() }));
  const startShopping = useMutation(trpc.list.startShopping.mutationOptions({ onSuccess: refresh }));
  const cancelShopping = useMutation(trpc.list.cancelShopping.mutationOptions({ onSuccess: refresh }));
  const setExpiry = useMutation(trpc.list.setExpiry.mutationOptions({ onSuccess: refresh }));

  // Tachar se toca muchas veces seguidas mientras compras: se pinta al momento
  // y se deshace solo si el servidor falla.
  const setInCart = useMutation(
    trpc.list.setInCart.mutationOptions({
      onMutate: async ({ id, inCart }) => {
        await queryClient.cancelQueries({ queryKey: listKey });
        const previous = queryClient.getQueryData(listKey);
        queryClient.setQueryData(listKey, (old: typeof list.data) =>
          old?.map((item) => (item.id === id ? { ...item, inCart, ...(inCart ? {} : { expiresOn: null }) } : item)),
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
  // Asociadas a un molde (vienen de sugerencias o de uno ya creado) y sueltas (solo texto).
  const associated = items?.filter((item) => item.productId !== null) ?? [];
  const loose = items?.filter((item) => item.productId === null) ?? [];
  const suggestions = (suggestionList.data ?? []).filter((s) => !decided.includes(s.id));
  // Hay algún cambio en curso: ni empezar, ni terminar, ni cancelar la compra hasta que acabe.
  const busy = [add, addExisting, dismiss, setQuantity, remove, setInCart, setExpiry, finish, startShopping, cancelShopping].some(
    (m) => m.isPending,
  );

  // Para sugerir al escribir: moldes de la cesta que no están ya apuntados.

  return {
    items,
    pending,
    inCart,
    associated,
    loose,
    suggestions,
    suggestionsLoading: suggestionList.isPending || (suggestionList.isFetching && mutating === 0),
    acceptSuggestion: (productId: string, quantity: number) => {
      setDecided((all) => [...all, productId]);
      addExisting.mutate({ productId, quantity });
    },
    dismissSuggestion: (productId: string) => {
      setDecided((all) => [...all, productId]);
      dismiss.mutate({ productId });
    },
    loading: list.isPending || (list.isFetching && mutating === 0),
    addNames: (names: string[]) => add.mutate({ storeId, names }),
    addExisting: (productId: string) => {
      setDecided((all) => [...all, productId]);
      addExisting.mutate({ productId });
    },
    busy,
    adding: add.isPending || addExisting.isPending,
    // Cuántas líneas de texto se están apuntando ahora mismo (para enseñar su esqueleto en la lista).
    addingText: add.isPending ? (add.variables?.names.length ?? 1) : 0,
    // Un producto ya creado que se está apuntando ahora mismo (también al aceptar una sugerencia).
    addingProduct: addExisting.isPending ? 1 : 0,
    setQuantity: (id: string, quantity: number) => setQuantity.mutate({ id, quantity }),
    removing,
    remove: (id: string) => {
      setRemoving((all) => [...all, id]);
      remove.mutate(
        { id },
        { onSettled: () => setRemoving((all) => all.filter((x) => x !== id)) },
      );
    },
    toggleInCart: (id: string, inCart: boolean) => setInCart.mutate({ id, inCart }),
    startShopping: (onDone?: () => void) => startShopping.mutate({ storeId }, { onSuccess: onDone }),
    starting: startShopping.isPending,
    startFailed: startShopping.isError,
    startErrorCode: startShopping.error?.message ?? null,
    cancelShopping: (onDone?: () => void) => cancelShopping.mutate({ storeId }, { onSuccess: onDone }),
    cancelling: cancelShopping.isPending,
    cancelFailed: cancelShopping.isError,
    resetCancel: () => cancelShopping.reset(),
    setExpiry: (id: string, expiresOn: string | null) => setExpiry.mutate({ id, expiresOn }),
    // Al terminar se crea la compra con lo cogido; `onDone` recibe su id para ir a ordenarla.
    finish: (onDone?: (purchaseId: string) => void) =>
      finish.mutate({ storeId }, { onSuccess: (result) => onDone?.(result.purchaseId) }),
    resetFinish: () => finish.reset(),
    finishing: finish.isPending,
    finishFailed: finish.error !== null,
    finishErrorCode: finish.error?.message ?? null,
  };
}
