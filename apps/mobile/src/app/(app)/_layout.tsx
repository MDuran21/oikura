import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function AppLayout() {
  const { t } = useTranslation();

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="voice" options={{ title: t('nav.screens.voice') }} />
      <Stack.Screen name="ticket" options={{ title: t('nav.screens.ticket') }} />
      <Stack.Screen name="notifications" options={{ title: t('nav.screens.notifications') }} />
      <Stack.Screen name="create-store" options={{ title: t('nav.screens.createStore') }} />
      <Stack.Screen name="store/[id]" options={{ title: t('nav.screens.store') }} />
    </Stack>
  );
}
