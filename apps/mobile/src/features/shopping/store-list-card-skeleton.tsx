import { View } from 'react-native';

import { Skeleton } from '@/components/skeleton';

// Una sección de "Listas de la compra" mientras carga: el nombre y la tarjeta.
export function StoreListCardSkeleton() {
  return (
    <View className="gap-3">
      <Skeleton className="h-6 w-40 rounded-lg" />
      <Skeleton className="h-36 rounded-xl" />
    </View>
  );
}
