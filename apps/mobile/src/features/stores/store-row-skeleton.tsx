import { View } from 'react-native';

import { Skeleton } from '@/components/skeleton';

// Filas de cestas mientras carga la lista (misma altura que una fila real).
export function StoreRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <View className="gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-[68px] rounded-xl" />
      ))}
    </View>
  );
}
