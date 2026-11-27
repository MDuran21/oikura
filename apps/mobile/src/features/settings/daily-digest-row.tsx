import { Bell } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Text, View } from 'react-native';

import { askNotificationPermission, refreshDailyDigest } from '@/features/notifications/daily-digest';
import { setDailyDigest, useDailyDigest } from '@/lib/digest-preference';

import { SwitchRow } from './switch-row';

// El aviso diario de las 9:00. Al activarlo se pide el permiso de notificaciones; si no se da, se dice
// por qué y, si el sistema ya no deja volver a preguntar, se ofrece abrir sus ajustes.
export function DailyDigestRow() {
  const { t } = useTranslation('settings');
  const enabled = useDailyDigest();
  // 'denied' se puede volver a pedir; 'blocked' solo desde los ajustes del móvil.
  const [problem, setProblem] = useState<'denied' | 'blocked' | null>(null);

  const toggle = async (value: boolean) => {
    setProblem(null);
    if (!value) {
      setDailyDigest(false);
      void refreshDailyDigest();
      return;
    }
    const permission = await askNotificationPermission();
    if (permission !== 'granted') {
      setProblem(permission);
      return;
    }
    setDailyDigest(true);
    void refreshDailyDigest();
  };

  return (
    <SwitchRow
      icon={Bell}
      title={t('dailyDigest')}
      hint={t('dailyDigestHint')}
      value={enabled}
      onChange={(value) => void toggle(value)}>
      {problem ? (
        <View className="gap-1">
          <Text className="text-sm text-red-600">
            {problem === 'blocked' ? t('dailyDigestBlocked') : t('dailyDigestDenied')}
          </Text>
          {problem === 'blocked' ? (
            <Pressable onPress={() => void Linking.openSettings()} hitSlop={8} accessibilityRole="button">
              <Text className="text-sm font-semibold text-black underline dark:text-white">
                {t('dailyDigestOpenSettings')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </SwitchRow>
  );
}
