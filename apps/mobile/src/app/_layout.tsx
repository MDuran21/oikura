import '@/i18n';
import '@/global.css';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Text, View, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/button';
import { authClient } from '@/lib/auth-client';
import { queryClient } from '@/lib/query-client';
import { trpc } from '@/lib/trpc';
import { cancelDailyDigest } from '@/features/notifications/daily-digest';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { t } = useTranslation('common');
  const { data: session, isPending } = authClient.useSession();
  const isSignedIn = !!session;

  // Solo bloqueamos el primer arranque; si la sesión se vuelve a comprobar
  // más tarde, la navegación no debe desmontarse.
  const [sessionReady, setSessionReady] = useState(false);
  useEffect(() => {
    if (!isPending) setSessionReady(true);
  }, [isPending]);

  const household = useQuery(
    trpc.household.getCurrent.queryOptions(undefined, { enabled: isSignedIn }),
  );

  // Sin sesión no debe quedar nada del usuario anterior en la caché.
  useEffect(() => {
    if (sessionReady && !isSignedIn) {
      queryClient.clear();
      // Ni avisos programados con el inventario de la cuenta anterior.
      void cancelDailyDigest();
    }
  }, [sessionReady, isSignedIn]);

  const isLoading = !sessionReady || (isSignedIn && household.isPending);

  useEffect(() => {
    if (!isLoading) SplashScreen.hideAsync();
  }, [isLoading]);

  if (isLoading) return null;

  if (isSignedIn && household.isError && !household.data) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white p-6 dark:bg-neutral-900">
        <Text className="text-center text-base text-black dark:text-white">{t('loadError')}</Text>
        <Button label={t('retry')} onPress={() => household.refetch()} />
      </View>
    );
  }

  const hasHousehold = !!household.data;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={isSignedIn && !hasHousehold}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected
        guard={isSignedIn && hasHousehold}
        redirectTo={isSignedIn ? '/create-household' : '/sign-in'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <RootNavigator />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
