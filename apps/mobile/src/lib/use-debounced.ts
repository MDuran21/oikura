import { useEffect, useState } from 'react';

// Devuelve el valor cuando lleva `ms` sin cambiar. Sirve para no pedir nada mientras se escribe.
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
