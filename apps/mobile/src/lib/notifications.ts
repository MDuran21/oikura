import * as Notifications from 'expo-notifications';

let configured = false;

// Que el aviso también se vea con la app abierta.
export function configureNotifications() {
  if (configured) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  configured = true;
}

// Muestra un aviso en este dispositivo. De momento es local: avisar de verdad a otras personas
// del hogar necesitará notificaciones push desde el servidor (después del MVP).
export async function notifyNow(title: string, body: string): Promise<'sent' | 'denied'> {
  configureNotifications();
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return 'denied';

  await Notifications.setNotificationChannelAsync('default', {
    name: 'Avisos',
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 1,
      channelId: 'default',
    },
  });
  return 'sent';
}
