import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { trpc } from '@/lib/trpc';

export default function CreateProduct() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const [name, setName] = useState('');
  const [pickedLocationId, setPickedLocationId] = useState<string | null>(null);

  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  // Hasta que el usuario elija, se propone la primera ubicación.
  const locationId = pickedLocationId ?? locations?.[0]?.id ?? null;

  const create = useMutation(
    trpc.product.create.mutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: trpc.product.list.queryKey() }),
          queryClient.invalidateQueries({ queryKey: trpc.store.get.queryKey() }),
          queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() }),
        ]);
        router.back();
      },
    }),
  );

  const errorText = create.error
    ? create.error.message === 'PRODUCT_ALREADY_EXISTS'
      ? t('productExists')
      : t('createProductError')
    : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 24, padding: 24 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-bold text-black dark:text-white">{t('createProductTitle')}</Text>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>

        <TextField
          label={t('productNameLabel')}
          placeholder={t('productNamePlaceholder')}
          value={name}
          onChangeText={setName}
          autoCapitalize="sentences"
          maxLength={80}
        />

        <View className="gap-2">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('locationLabel')}</Text>
          <View className="flex-row flex-wrap gap-2">
            {(locations ?? []).map((l) => {
              const selected = l.id === locationId;
              return (
                <Pressable
                  key={l.id}
                  onPress={() => setPickedLocationId(l.id)}
                  className={`rounded-full px-4 py-2 ${selected ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                  <Text
                    className={`text-sm ${selected ? 'font-semibold text-white dark:text-neutral-900' : 'text-neutral-700 dark:text-neutral-300'}`}>
                    {l.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {errorText ? <Text className="text-sm text-red-600">{errorText}</Text> : null}

        <ActionButton
          label={t('createProduct')}
          onPress={() => locationId && create.mutate({ name, storeId, defaultLocationId: locationId })}
          disabled={name.trim().length === 0 || !locationId}
          loading={create.isPending}
        />
      </ScrollView>
    </Screen>
  );
}
