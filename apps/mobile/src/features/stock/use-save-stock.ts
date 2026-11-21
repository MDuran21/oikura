import { useMutation, useQueryClient } from '@tanstack/react-query';

import { parseDateInput } from '@/lib/date-input';
import { trpc } from '@/lib/trpc';

import type { DraftCard } from './use-stock-draft';

// Guarda todas las cards como stock. Cada tanda de unidades es una fila con su caducidad.
export function useSaveStock(onSaved: () => void) {
  const queryClient = useQueryClient();

  const mutation = useMutation(
    trpc.stock.create.mutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: trpc.stock.list.queryKey() }),
          // Puede haber cambiado la ubicación habitual de algún producto.
          queryClient.invalidateQueries({ queryKey: trpc.product.list.queryKey() }),
        ]);
        onSaved();
      },
    }),
  );

  return {
    saving: mutation.isPending,
    failed: mutation.isError,
    save: (cards: DraftCard[]) =>
      mutation.mutate({
        items: cards.flatMap((card) =>
          card.lots.map((lot) => ({
            productId: card.product.id,
            // La pantalla no deja guardar mientras falte alguna ubicación.
            locationId: card.locationId as string,
            quantity: lot.quantity,
            expiresOn:
              card.product.category === 'food' ? parseDateInput(lot.date)?.iso : undefined,
          })),
        ),
      }),
  };
}
