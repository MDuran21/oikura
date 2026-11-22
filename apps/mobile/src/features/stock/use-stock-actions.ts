import { useMutation, useQueryClient } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';

// Acciones sobre una tanda de stock. Al terminar se refresca el inventario y las sugerencias,
// porque consumir lo último de un producto hace que empiece a sugerirse.
export function useStockActions(onDone: () => void) {
  const queryClient = useQueryClient();

  const options = {
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: trpc.stock.list.queryKey() }),
        queryClient.invalidateQueries({ queryKey: trpc.suggestion.list.queryKey() }),
      ]);
      onDone();
    },
  };

  const consume = useMutation(trpc.stock.consume.mutationOptions(options));
  const discard = useMutation(trpc.stock.discard.mutationOptions(options));
  const open = useMutation(trpc.stock.open.mutationOptions(options));
  const freeze = useMutation(trpc.stock.freeze.mutationOptions(options));
  const thaw = useMutation(trpc.stock.thaw.mutationOptions(options));
  const close = useMutation(trpc.stock.close.mutationOptions(options));

  const all = [consume, discard, open, freeze, thaw, close];

  return {
    consume: (id: string, quantity: number) => consume.mutate({ id, quantity }),
    discard: (id: string) => discard.mutate({ id }),
    open: (id: string, quantity: number, expiresOn?: string) => open.mutate({ id, quantity, expiresOn }),
    freeze: (id: string, quantity: number) => freeze.mutate({ id, quantity }),
    thaw: (id: string, quantity: number) => thaw.mutate({ id, quantity }),
    close: (id: string) => close.mutate({ id }),
    busy: all.some((m) => m.isPending),
    failed: all.some((m) => m.isError),
    reset: () => all.forEach((m) => m.reset()),
  };
}
