import * as Notifications from 'expo-notifications';
import { Stack, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { DIGEST_KIND, refreshDailyDigest } from '@/features/notifications/daily-digest';
import { configureNotifications } from '@/lib/notifications';

// Aviso diario: se rehace al entrar, al volver a la app y al dejarla (con lo que hayas cambiado).
// Tocarlo lleva a lo que caduca pronto.
function useDailyDigest() {
  useEffect(() => {
    configureNotifications();
    // Sin pedir permisos aquí: eso se hace al activarlo en Ajustes.
    void refreshDailyDigest();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' || state === 'background') void refreshDailyDigest();
    });
    return () => sub.remove();
  }, []);

  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response) return;
    const id = response.notification.request.identifier + String(response.notification.date);
    if (handled.current === id) return;
    handled.current = id;
    if (response.notification.request.content.data?.kind === DIGEST_KIND) {
      router.push({ pathname: '/inventory', params: { expiry: 'soon' } });
    }
  }, [response]);
}

export default function AppLayout() {
  const { t } = useTranslation();
  useDailyDigest();

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="voice" options={{ title: t('nav.screens.voice') }} />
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
