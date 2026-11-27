import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { configureNotifications } from '@/lib/notifications';

import { DIGEST_KIND, refreshDailyDigest } from './daily-digest';

// Aviso diario: se rehace al entrar, al volver a la app y al dejarla (con lo que hayas cambiado).
// Tocarlo lleva a lo que caduca pronto.
export function useDigestSchedule() {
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
