import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';

export default function Home() {
  const { t } = useTranslation('common');
  return (
    <View className="flex-1 items-center justify-center bg-blue-500">
      <Text className="text-3xl font-bold text-white">{t('appName')}</Text>
    </View>
  );
}