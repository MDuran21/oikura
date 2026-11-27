import { useState } from 'react';
import { PackageCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Button, Pressable, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { usePendingSort } from '@/features/notifications/use-pending-sort';
import { useIconColors } from '@/lib/use-icon-colors';
import { useRouter } from '@/lib/router';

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
  const { t } = useTranslation('home');
  const router = useRouter();
  const icons = useIconColors();
  const pendingSort = usePendingSort();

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
    <ThemedView style={{ flex: 1, padding: 24, gap: 12 }}>
      {pendingSort > 0 ? (
        <Pressable
          onPress={() => router.push('/shopping')}
          className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3.5 dark:bg-neutral-800">
          <PackageCheck size={20} color={icons.muted} />
          <View className="flex-1 gap-0.5">
            <Text className="text-base font-medium text-black dark:text-white">{t('pendingSortTitle')}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('pendingSortText')}</Text>
          </View>
          <View className="h-2 w-2 rounded-full bg-red-500" />
        </Pressable>
      ) : null}

      <Button title="Notificar en 10 s" onPress={() => programar(10)} />
      <ThemedText>{log}</ThemedText>
    </ThemedView>
  );
}