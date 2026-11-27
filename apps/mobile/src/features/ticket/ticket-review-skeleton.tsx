import { View } from 'react-native';

import { Skeleton } from '@/components/skeleton';

// Hueco de la revisión mientras se monta: el bloque de reconocidos, dos líneas por revisar y el botón.
export function TicketReviewSkeleton() {
  return (
    <View className="gap-5">
      <Skeleton className="h-12 rounded-xl" />
      <View className="gap-3">
        <Skeleton className="h-4 w-28 rounded-md" />
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
      </View>
      <Skeleton className="h-12 rounded-xl" />
    </View>
  );
}
