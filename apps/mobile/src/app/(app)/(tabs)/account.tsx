import { Pressable, Switch, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { authClient } from '@/lib/auth-client';
import { LANGUAGE_KEY } from '@/i18n';
import { setShowHelp, useShowHelp } from '@/lib/help-preference';

const LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'English' },
] as const;

export default function Settings() {
  const { t, i18n } = useTranslation('settings');
  const { data: session } = authClient.useSession();
  const showHelp = useShowHelp();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  const changeLanguage = (code: string) => {
    i18n.changeLanguage(code);
    SecureStore.setItem(LANGUAGE_KEY, code);
  };

  return (
    <Screen withBottomInset={false}>
      <View className="flex-1 gap-6 p-6">
        <Text className="text-2xl font-bold text-black dark:text-white">{t('title')}</Text>

        <View className="gap-4 rounded-xl border border-neutral-200 p-4 dark:border-neutral-700">
          <View className="gap-1">
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('name')}</Text>
            <Text numberOfLines={1} className="text-base text-black dark:text-white">
              {session?.user.name}
            </Text>
          </View>
          <View className="gap-1">
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('email')}</Text>
            <Text className="text-base text-black dark:text-white">{session?.user.email}</Text>
          </View>
        </View>

        <View className="gap-2">
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('language')}</Text>
          <View className="flex-row rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800">
            {LANGUAGES.map(({ code, label }) => {
              const selected = i18n.language === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => changeLanguage(code)}
                  className={`flex-1 items-center rounded-lg py-2 ${selected ? 'bg-white dark:bg-neutral-600' : ''}`}>
                  <Text className="text-base text-black dark:text-white">{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="flex-row items-center justify-between gap-4 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
          <View className="flex-1 gap-1">
            <Text className="text-base text-black dark:text-white">{t('showHelp')}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('showHelpHint')}</Text>
          </View>
          <Switch value={showHelp} onValueChange={setShowHelp} />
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
