import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { InfoHint } from '@/components/info-hint';
import { TextField } from '@/components/text-field';
import { trpc } from '@/lib/trpc';

const SUGGESTIONS = ['Mercadona', 'Eroski', 'Carrefour', 'Lidl', 'Dia'];

export default function CreateStore() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [name, setName] = useState('');

  const create = useMutation(
    trpc.store.create.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() });
        if (next === '/ticket') router.replace('/ticket');
        else router.back();
      },
    }),
  );

  const errorText = create.error
    ? create.error.message === 'STORE_ALREADY_EXISTS'
      ? t('storeExists')
      : t('createError')
    : null;

  return (
    <View className="flex-1 gap-6 bg-white p-6 dark:bg-neutral-900">
      <View className="gap-2">
        <Text className="text-2xl font-bold text-black dark:text-white">{t('createTitle')}</Text>
        <Text className="text-base text-neutral-600 dark:text-neutral-300">{t('createIntro')}</Text>
      </View>

      <InfoHint label={t('howItWorks')} text={t('howItWorksText')} defaultOpen />

      <TextField
        label={t('nameLabel')}
        placeholder={t('namePlaceholder')}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        maxLength={40}
      />

      <View className="flex-row flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <Pressable
            key={s}
            onPress={() => setName(s)}
            className="rounded-full bg-neutral-100 px-3 py-1.5 dark:bg-neutral-800">
            <Text className="text-sm text-neutral-700 dark:text-neutral-300">{s}</Text>
          </Pressable>
        ))}
      </View>

      {errorText ? <Text className="text-sm text-red-600">{errorText}</Text> : null}

      <ActionButton
        label={t('create')}
        onPress={() => create.mutate({ name })}
        disabled={name.trim().length === 0}
        loading={create.isPending}
      />
    </View>
  );
}
