import { useCallback, useState } from 'react';

// Líneas cuya fecha de caducidad está mal escrita: mientras haya alguna no se puede terminar la compra.
export function useBadDates() {
  const [bad, setBad] = useState<Set<string>>(new Set());
  const mark = useCallback((id: string, isBad: boolean) => {
    setBad((prev) => {
      if (prev.has(id) === isBad) return prev;
      const next = new Set(prev);
      if (isBad) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  return { count: bad.size, mark };
}
