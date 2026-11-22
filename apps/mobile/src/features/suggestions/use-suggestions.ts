import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { trpc } from '@/lib/trpc';
import type { SwipeDirection } from '@/components/swipe-deck';

// Sugerencias de compra: productos que se te han acabado. Al decidir una, la carta desaparece
// al momento (sin esperar al servidor) y detrás queda la siguiente.
export function useSuggestions() {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery(trpc.suggestion.list.queryOptions());
  const [decided, setDecided] = useState<string[]>([]);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.suggestion.list.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() }),
    ]);

  const addToList = useMutation(trpc.list.addExisting.mutationOptions({ onSuccess: refresh }));
  const dismiss = useMutation(trpc.suggestion.dismiss.mutationOptions({ onSuccess: refresh }));

  const items = (data ?? []).filter((item) => !decided.includes(item.id));

  return {
    items,
    loading: isPending,
    decide: (direction: SwipeDirection) => {
      const top = items[0];
      if (!top) return;
      setDecided((all) => [...all, top.id]);
      if (direction === 'left') addToList.mutate({ productId: top.id });
      else dismiss.mutate({ productId: top.id });
    },
  };
}
