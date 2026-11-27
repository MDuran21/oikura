import { Stack } from 'expo-router';

import { useDigestSchedule } from '@/features/notifications/use-digest-schedule';

export default function AppLayout() {
  useDigestSchedule();

  // Todas las pantallas llevan su propia cabecera; solo crear cesta se abre como panel desde abajo.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="create-store" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="create-product" />
      <Stack.Screen name="add-stock" />
      <Stack.Screen name="stock/[id]" />
      <Stack.Screen name="store/[id]" />
      <Stack.Screen name="product/[id]" />
      <Stack.Screen name="list/[storeId]" />
      <Stack.Screen name="sort/[purchaseId]" />
      <Stack.Screen name="ticket/[purchaseId]" />
    </Stack>
  );
}
