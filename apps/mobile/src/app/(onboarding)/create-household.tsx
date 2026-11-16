import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';

export default function CreateHousehold() {
  const { t } = useTranslation('household');
  const [name, setName] = useState('');

  return (
    <Screen>
      <View className="flex-1 justify-center gap-4 p-6">
        <View className="gap-1">
          <Text className="text-3xl font-bold text-black dark:text-white">{t('createTitle')}</Text>
          <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('createSubtitle')}</Text>
        </View>
        <TextField
          label={t('nameLabel')}
          placeholder={t('namePlaceholder')}
          value={name}
          onChangeText={setName}
          maxLength={60}
          autoCapitalize="sentences"
        />
        <Button label={t('create')} disabled={name.trim().length === 0} />
      </View>
    </Screen>
  );
}
