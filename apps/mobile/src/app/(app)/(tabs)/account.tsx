import { Bell, CircleHelp, Languages } from 'lucide-react-native';
import { Linking, Pressable, Switch, Text, View, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { authClient } from '@/lib/auth-client';
import { LANGUAGE_KEY } from '@/i18n';
import { askNotificationPermission, refreshDailyDigest } from '@/features/notifications/daily-digest';
import { setDailyDigest, useDailyDigest } from '@/lib/digest-preference';
import { setShowHelp, useShowHelp } from '@/lib/help-preference';
import { useIconColors } from '@/lib/use-icon-colors';

const LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'English' },
] as const;

export default function Settings() {
  const { t, i18n } = useTranslation('settings');
  const { data: session } = authClient.useSession();
  const showHelp = useShowHelp();
  const dailyDigest = useDailyDigest();
  // Sin permiso para avisar: 'denied' se puede volver a pedir; 'blocked' solo desde los ajustes del móvil.
  const [digestProblem, setDigestProblem] = useState<'denied' | 'blocked' | null>(null);
  const toggleDigest = async (value: boolean) => {
    setDigestProblem(null);
    if (!value) {
      setDailyDigest(false);
      void refreshDailyDigest();
      return;
    }
    const permission = await askNotificationPermission();
    if (permission !== 'granted') {
      setDigestProblem(permission);
      return;
    }
    setDailyDigest(true);
    void refreshDailyDigest();
  };
  const icons = useIconColors();
  const dark = useColorScheme() === 'dark';
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  const changeLanguage = (code: string) => {
    i18n.changeLanguage(code);
    SecureStore.setItem(LANGUAGE_KEY, code);
  };

  return (
    <Screen withBottomInset={false}>
      <View className="flex-1 gap-6 p-6">
        <Text className="text-2xl font-bold text-black dark:text-white">{t('title')}</Text>

        <View className="gap-2">
          <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
            {t('sectionAccount')}
          </Text>
          <View className="gap-4 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <View className="gap-0.5">
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('name')}</Text>
              <Text numberOfLines={1} className="text-base font-medium text-black dark:text-white">
                {session?.user.name}
              </Text>
            </View>
            <View className="gap-0.5">
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('email')}</Text>
              <Text numberOfLines={1} className="text-base font-medium text-black dark:text-white">
                {session?.user.email}
              </Text>
            </View>
          </View>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
            {t('sectionPreferences')}
          </Text>
          <View className="gap-5 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <View className="gap-3">
              <View className="flex-row items-center gap-3">
                <Languages size={20} color={icons.strong} />
                <Text className="text-base font-medium text-black dark:text-white">{t('language')}</Text>
              </View>
              <View className="flex-row gap-2">
                {LANGUAGES.map(({ code, label }) => (
                  <Chip
                    key={code}
                    size="md"
                    label={label}
                    selected={i18n.language === code}
                    onPress={() => changeLanguage(code)}
                  />
                ))}
              </View>
            </View>

            <View className="h-px bg-neutral-200 dark:bg-neutral-700" />

            <View className="flex-row items-center gap-3">
              <CircleHelp size={20} color={icons.strong} />
              <View className="flex-1 gap-0.5">
                <Text className="text-base font-medium text-black dark:text-white">{t('showHelp')}</Text>
                <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('showHelpHint')}</Text>
              </View>
              <Switch
                value={showHelp}
                onValueChange={setShowHelp}
                trackColor={{ false: dark ? '#525252' : '#d4d4d4', true: '#16a34a' }}
                thumbColor="#ffffff"
                ios_backgroundColor={dark ? '#525252' : '#d4d4d4'}
              />
            </View>

            <View className="h-px bg-neutral-200 dark:bg-neutral-700" />

            <View className="flex-row items-center gap-3">
              <Bell size={20} color={icons.strong} />
              <View className="flex-1 gap-0.5">
                <Text className="text-base font-medium text-black dark:text-white">{t('dailyDigest')}</Text>
                <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('dailyDigestHint')}</Text>
              </View>
              <Switch
                value={dailyDigest}
                onValueChange={(value) => void toggleDigest(value)}
                trackColor={{ false: dark ? '#525252' : '#d4d4d4', true: '#16a34a' }}
                thumbColor="#ffffff"
                ios_backgroundColor={dark ? '#525252' : '#d4d4d4'}
              />
            </View>
            {digestProblem ? (
              <View className="gap-1">
                <Text className="text-sm text-red-600">
                  {digestProblem === 'blocked' ? t('dailyDigestBlocked') : t('dailyDigestDenied')}
                </Text>
                {digestProblem === 'blocked' ? (
                  <Pressable onPress={() => void Linking.openSettings()} hitSlop={8} accessibilityRole="button">
                    <Text className="text-sm font-semibold text-black underline dark:text-white">
                      {t('dailyDigestOpenSettings')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>

        <Button label={t('signOut')} onPress={() => setConfirmingSignOut(true)} />

        <ConfirmDialog
          visible={confirmingSignOut}
          title={t('signOutTitle')}
          message={t('signOutMessage')}
          confirmLabel={t('signOut')}
          cancelLabel={t('cancel')}
          onConfirm={() => {
            setConfirmingSignOut(false);
            authClient.signOut();
          }}
          onCancel={() => setConfirmingSignOut(false)}
        />
      </View>
    </Screen>
  );
}
