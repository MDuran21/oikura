import { useQuery } from '@tanstack/react-query';

import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

// Devuelve la función que abre el flujo del ticket. Sin cestas no se puede
// subir un ticket: antes se pasa por crear la primera.
export function useTicketEntry() {
  const router = useRouter();
  const { data: stores } = useQuery(trpc.store.list.queryOptions());

  return () => {
    if (stores?.length === 0) {
      router.push({ pathname: '/create-store', params: { next: '/ticket' } });
    } else {
      router.push('/ticket');
    }
  };
}
