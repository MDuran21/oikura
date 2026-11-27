import * as SecureStore from 'expo-secure-store';
import { Languages } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { LANGUAGE_KEY } from '@/i18n';
import { useIconColors } from '@/lib/use-icon-colors';

const LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'English' },
] as const;

// Idioma de la app. Se guarda en el móvil y manda sobre el idioma del sistema.
export function LanguagePicker() {
  const { t, i18n } = useTranslation('settings');
  const icons = useIconColors();

  const change = (code: string) => {
    i18n.changeLanguage(code);
    SecureStore.setItem(LANGUAGE_KEY, code);
  };

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <Languages size={20} color={icons.strong} />
        <Text className="text-base font-medium text-black dark:text-white">{t('language')}</Text>
      </View>
      <View className="flex-row gap-2">
        {LANGUAGES.map(({ code, label }) => (
          <Chip key={code} size="md" label={label} selected={i18n.language === code} onPress={() => change(code)} />
        ))}
      </View>
    </View>
  );
}
