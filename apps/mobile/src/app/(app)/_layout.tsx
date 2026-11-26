import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function AppLayout() {
  const { t } = useTranslation();

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="voice" options={{ title: t('nav.screens.voice') }} />
      <Stack.Screen name="notifications" options={{ title: t('nav.screens.notifications') }} />
      <Stack.Screen
        name="create-store"
        options={{ headerShown: false, presentation: 'transparentModal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="create-product" options={{ headerShown: false }} />
      <Stack.Screen name="add-stock" options={{ headerShown: false }} />
      <Stack.Screen name="stock/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="store/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="product/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="list/[storeId]" options={{ headerShown: false }} />
      <Stack.Screen name="sort/[purchaseId]" options={{ headerShown: false }} />
      <Stack.Screen name="ticket/[purchaseId]" options={{ headerShown: false }} />
    </Stack>
  );
}
