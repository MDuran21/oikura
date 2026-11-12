import { useState } from 'react';
import { Button } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export default function NotificationsTest() {
  const [log, setLog] = useState('');

  const programar = async (segundos: number) => {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) {
      setLog('Permiso denegado');
      return;
    }
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Caducidades',
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Oikura', body: 'Prueba: la leche caduca mañana' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: segundos,
        channelId: 'default',
      },
    });
    setLog(`Programada para dentro de ${segundos} s`);
  };

  return (
    <ThemedView style={{ flex: 1, padding: 24, gap: 12, justifyContent: 'center' }}>
      <Button title="Notificar en 10 s" onPress={() => programar(10)} />
      <ThemedText>{log}</ThemedText>
    </ThemedView>
  );
}