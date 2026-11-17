import { useState } from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { trpc } from '@/lib/trpc';

export default function CreateHousehold() {
  const { t } = useTranslation('household');
  const queryClient = useQueryClient();
  const [name, setName] = useState('');

  const create = useMutation(
    trpc.household.create.mutationOptions({
      // Al rellenar getCurrent, el layout raíz deja pasar a la app.
      onSuccess: (created) => {
        queryClient.setQueryData(trpc.household.getCurrent.queryKey(), created);
      },
    }),
  );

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
        {create.isError ? <Text className="text-sm text-red-600">{t('createError')}</Text> : null}
        <Button
          label={t('create')}
          onPress={() => create.mutate({ name })}
          loading={create.isPending}
          disabled={name.trim().length === 0}
        />
      </View>
    </Screen>
  );
}
