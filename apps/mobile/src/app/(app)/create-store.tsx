import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { HelpButton } from '@/components/help-button';
import { TextField } from '@/components/text-field';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

const SUGGESTIONS = ['Mercadona', 'Eroski', 'Carrefour', 'Lidl', 'Dia'];

export default function CreateStore() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [name, setName] = useState('');

  const create = useMutation(
    trpc.store.create.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: trpc.store.pathKey() });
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

  // Se presenta como panel que sube desde abajo (modal transparente): tocar fuera lo cierra.
  return (
    <View className="flex-1 justify-end">
      <Pressable style={StyleSheet.absoluteFill} className="bg-black/40" onPress={() => router.back()} />
      <KeyboardAvoidingView behavior="padding">
        <View
          className="gap-5 rounded-t-2xl bg-white p-6 dark:bg-neutral-900"
          style={{ paddingBottom: insets.bottom + 24 }}>
          <View className="gap-2">
            <View className="flex-row items-center gap-3">
              <Text className="text-xl font-bold text-black dark:text-white">{t('newStore')}</Text>
              <HelpButton label={t('howItWorks')} paragraphs={[t('howItWorksText')]} />
            </View>
            <Text className="text-base text-neutral-600 dark:text-neutral-300">{t('createIntro')}</Text>
          </View>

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
      </KeyboardAvoidingView>
    </View>
  );
}
