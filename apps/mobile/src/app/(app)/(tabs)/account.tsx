import { CircleHelp } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { DailyDigestRow } from '@/features/settings/daily-digest-row';
import { LanguagePicker } from '@/features/settings/language-picker';
import { SettingsBlock, SettingsDivider } from '@/features/settings/settings-block';
import { SwitchRow } from '@/features/settings/switch-row';
import { authClient } from '@/lib/auth-client';
import { setShowHelp, useShowHelp } from '@/lib/help-preference';

// Configuración: la cuenta, las preferencias de este móvil y cerrar sesión.
export default function Settings() {
  const { t } = useTranslation('settings');
  const { data: session } = authClient.useSession();
  const showHelp = useShowHelp();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  return (
    <Screen withBottomInset={false}>
      <View className="flex-1 gap-6 p-6">
        <Text className="text-2xl font-bold text-black dark:text-white">{t('title')}</Text>

        <SettingsBlock title={t('sectionAccount')}>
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
        </SettingsBlock>

        <SettingsBlock title={t('sectionPreferences')}>
          <LanguagePicker />
          <SettingsDivider />
          <SwitchRow
            icon={CircleHelp}
            title={t('showHelp')}
            hint={t('showHelpHint')}
            value={showHelp}
            onChange={setShowHelp}
          />
          <SettingsDivider />
          <DailyDigestRow />
        </SettingsBlock>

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
