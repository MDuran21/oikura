import { useMutation, useQuery } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { trpc } from '@/lib/trpc';

type LineStatus = 'matched' | 'suggested' | 'new';

const STATUS_STYLES: Record<LineStatus, { box: string; text: string }> = {
  matched: { box: 'bg-green-100 dark:bg-green-950', text: 'text-green-700 dark:text-green-300' },
  suggested: { box: 'bg-amber-100 dark:bg-amber-950', text: 'text-amber-700 dark:text-amber-300' },
  new: { box: 'bg-sky-100 dark:bg-sky-950', text: 'text-sky-700 dark:text-sky-300' },
};

// La foto se reduce con la calidad del selector y se manda directa a la API: no se guarda en ningún sitio.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  quality: 0.7,
  base64: true,
};

export default function Ticket() {
  const { t } = useTranslation('ticket');
  const insets = useSafeAreaInsets();
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  const [pickedStoreId, setPickedStoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Con una sola cesta no hay nada que elegir; con varias, empieza en la primera.
  const storeId = pickedStoreId ?? stores?.[0]?.id ?? null;

  const process = useMutation(
    trpc.ticket.process.mutationOptions({
      onError: (e) =>
        setError(
          e.message === 'AI_NOT_CONFIGURED'
            ? t('notConfigured')
            : e.message === 'TICKET_READ_FAILED'
              ? t('readError')
              : t('genericError'),
        ),
    }),
  );

  const run = async (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || !storeId) return;
    const asset = result.assets[0];
    if (!asset?.base64) {
      setError(t('genericError'));
      return;
    }
    setError(null);
    const mimeType =
      asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
    process.mutate({ storeId, imageBase64: asset.base64, mimeType });
  };

  const fromCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError(t('cameraDenied'));
      return;
    }
    await run(await ImagePicker.launchCameraAsync(PICKER_OPTIONS));
  };

  const fromGallery = async () => {
    await run(await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS));
  };

  const lines = process.data?.lines;

  return (
    <View className="flex-1 bg-white dark:bg-neutral-900">
      <ScrollView contentContainerStyle={{ gap: 20, padding: 24, paddingBottom: insets.bottom + 24 }}>
        {process.isPending ? (
          <View className="items-center gap-3 py-12">
            <ActivityIndicator />
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('reading')}</Text>
          </View>
        ) : lines ? (
          <>
            <Text className="text-xl font-bold text-black dark:text-white">
              {lines.length > 0 ? t('found', { n: lines.length }) : t('none')}
            </Text>

            <View className="gap-3">
              {lines.map((line, index) => {
                const styles = STATUS_STYLES[line.status];
                return (
                  <View key={`${line.rawName}-${index}`} className="gap-2 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
                    <View className="flex-row items-start justify-between gap-3">
                      <Text numberOfLines={2} className="flex-1 text-base font-medium text-black dark:text-white">
                        {line.quantity > 1 ? `${line.quantity} × ` : ''}
                        {line.rawName}
                      </Text>
                      <View className={`rounded-full px-2.5 py-1 ${styles.box}`}>
                        <Text className={`text-xs font-medium ${styles.text}`}>{t(line.status)}</Text>
                      </View>
                    </View>

                    {line.status === 'matched' && line.product ? (
                      <Text numberOfLines={1} className="text-sm text-neutral-600 dark:text-neutral-300">
                        {line.product.name}
                      </Text>
                    ) : null}
                    {line.status === 'suggested' ? (
                      <View className="gap-1">
                        <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('maybe')}</Text>
                        {line.candidates.map((c) => (
                          <Text key={c.id} numberOfLines={1} className="text-sm text-neutral-700 dark:text-neutral-200">
                            · {c.name}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                    {line.status === 'new' ? (
                      <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('willCreate')}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <ActionButton label={t('again')} onPress={() => {
              setError(null);
              process.reset();
            }} />
          </>
        ) : (
          <>
            {stores && stores.length > 1 ? (
              <View className="gap-2">
                <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('storeLabel')}</Text>
                <View className="flex-row flex-wrap gap-2">
                  {stores.map((s) => {
                    const selected = s.id === storeId;
                    return (
                      <Pressable
                        key={s.id}
                        onPress={() => setPickedStoreId(s.id)}
                        className={`rounded-full px-4 py-2 ${selected ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                        <Text
                          numberOfLines={1}
                          className={`text-sm ${selected ? 'font-semibold text-white dark:text-neutral-900' : 'text-neutral-700 dark:text-neutral-300'}`}>
                          {s.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <Text className="text-base text-neutral-600 dark:text-neutral-300">{t('tip')}</Text>

            <View className="gap-3">
              <ActionButton label={t('camera')} onPress={fromCamera} disabled={!storeId} />
              <ActionButton label={t('gallery')} onPress={fromGallery} disabled={!storeId} />
            </View>
          </>
        )}

        {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      </ScrollView>
    </View>
  );
}
