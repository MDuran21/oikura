import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { trpc } from '@/lib/trpc';

export type StoreRef = { id: string; name: string; products: number };
type Mode = 'menu' | 'rename' | 'delete' | null;

// Acciones sobre una cesta que se abren con una pulsación larga: menú, renombrar y eliminar.
export function useStoreActions() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<StoreRef | null>(null);
  const [mode, setMode] = useState<Mode>(null);

  const close = () => setMode(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() });

  const rename = useMutation(
    trpc.store.rename.mutationOptions({
      onSuccess: async () => {
        await refresh();
        close();
      },
    }),
  );
  const remove = useMutation(
    trpc.store.delete.mutationOptions({
      onSuccess: async () => {
        await refresh();
        close();
      },
    }),
  );

  return {
    selected,
    mode,
    close,
    openMenu(store: StoreRef) {
      setSelected(store);
      setMode('menu');
    },
    startRename() {
      rename.reset();
      setMode('rename');
    },
    startDelete() {
      remove.reset();
      setMode('delete');
    },
    submitRename: (name: string) => selected && rename.mutate({ id: selected.id, name }),
    submitDelete: () => selected && remove.mutate({ id: selected.id }),
    renaming: rename.isPending,
    deleting: remove.isPending,
    // Claves de traducción del error, o null si no lo hay. Nunca se enseña el mensaje del servidor.
    renameErrorKey: rename.error
      ? rename.error.message === 'STORE_ALREADY_EXISTS'
        ? ('storeExists' as const)
        : ('renameError' as const)
      : null,
    deleteErrorKey: remove.error ? ('deleteError' as const) : null,
  };
}
