import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { DiscardChangesDialog } from '@/components/discard-changes-dialog';
import { Screen } from '@/components/screen';
import { Toast } from '@/components/toast';
import { VoiceCapture } from '@/components/voice-capture';
import { CategoryPicker } from '@/features/products/category-picker';
import { DurationFields } from '@/features/products/duration-fields';
import { LocationPicker } from '@/features/products/location-picker';
import { ProductNameField } from '@/features/products/product-name-field';
import { useCreateProduct } from '@/features/products/use-create-product';
import { handOverCreated } from '@/features/stock/created-for-stock';
import { useProductForm } from '@/features/products/use-product-form';
import { trpc, trpcClient } from '@/lib/trpc';
import { useIconColors } from '@/lib/use-icon-colors';
import { useLeaveGuard } from '@/lib/use-leave-guard';
import { useVoiceCapture } from '@/lib/use-voice-capture';
import { useRouter } from '@/lib/router';

export default function CreateProduct() {
  const { t, i18n } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const icons = useIconColors();
  // `name`: nombre ya escrito (viene de buscar). `forStock`: se abrió desde "Añadir al inventario", y lo
  // creado vuelve allí como card.
  const { storeId, name: initialName, forStock } = useLocalSearchParams<{
    storeId: string;
    name?: string;
    forStock?: string;
  }>();

  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const { data: store } = useQuery(trpc.store.get.queryOptions({ id: storeId }));

  const form = useProductForm();
  useEffect(() => {
    if (initialName) form.setName(initialName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const creation = useCreateProduct();
  const [closing, setClosing] = useState(true);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  const voice = useVoiceCapture({
    lang: i18n.language === 'en' ? 'en-US' : 'es-ES',
    onText: async (text) => form.applyVoice(await trpcClient.product.parseVoice.mutate({ text })),
  });

  // Ocupado (dictando, procesando o guardando): todo el formulario y "Volver" quedan bloqueados.
  const busy = voice.phase !== 'idle' || creation.isPending;
  const guard = useLeaveGuard(form.dirty, busy);
  const canSave = form.isComplete && !busy;

  function save(close: boolean) {
    const payload = form.toPayload();
    if (!payload) return;
    Keyboard.dismiss();
    setClosing(close);
    creation.createProduct({ ...payload, storeId }, (created) => {
      if (forStock) {
        handOverCreated({
          id: created.id,
          name: created.name,
          emoji: payload.emoji ?? null,
          storeName: store?.name ?? '',
          category: payload.category,
          defaultLocationId: payload.defaultLocationId,
          shelfLifeDays: payload.shelfLifeDays ?? null,
          openedShelfLifeDays: payload.openedShelfLifeDays ?? null,
        });
      }
      if (close) {
        guard.allowLeaving();
        router.back();
        return;
      }
      form.reset();
      setToast({ id: Date.now(), text: t('productCreatedIn', { name: payload.name, store: store?.name ?? '' }) });
    });
  }

  return (
    <Screen>
      <KeyboardAvoidingView className="flex-1" behavior="padding" keyboardVerticalOffset={0}>
        <ScrollView
          contentContainerStyle={{ gap: 24, padding: 24, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center justify-between">
            <Text className="text-2xl font-bold text-black dark:text-white">{t('createProductTitle')}</Text>
            <Pressable onPress={() => router.back()} hitSlop={8} disabled={busy} className={busy ? 'opacity-40' : ''}>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
            </Pressable>
          </View>

          <VoiceCapture
            phase={voice.phase}
            transcript={voice.transcript}
            error={voice.error}
            onToggle={voice.toggle}
            disabled={creation.isPending}
          />

          <View collapsable={false} pointerEvents={busy ? 'none' : 'auto'} className={`gap-6 ${busy ? 'opacity-40' : ''}`}>
            <ProductNameField
              name={form.name}
              onNameChange={form.setName}
              emoji={form.emoji}
              onEmojiChange={form.setEmoji}
            />
            <CategoryPicker value={form.category} onChange={form.chooseCategory} />
            <LocationPicker locations={locations} value={form.locationId} onChange={form.setLocationId} />
            <DurationFields
              category={form.category}
              shelfLife={form.shelfLife}
              onShelfLifeChange={form.setShelfLife}
              openedLife={form.openedLife}
              onOpenedLifeChange={form.setOpenedLife}
            />

            {creation.errorKey ? <Text className="text-sm text-red-600">{t(creation.errorKey)}</Text> : null}

            <View className="gap-3">
              <ActionButton
                label={t('save')}
                onPress={() => save(true)}
                disabled={!canSave}
                loading={creation.isPending && closing}
              />
              <Pressable
                onPress={() => save(false)}
                disabled={!canSave}
                className={`items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800 ${canSave ? '' : 'opacity-50'}`}>
                {creation.isPending && !closing ? (
                  <ActivityIndicator color={icons.strong} />
                ) : (
                  <Text className="text-base font-medium text-black dark:text-white">{t('saveAndAnother')}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Toast key={toast?.id} message={toast?.text ?? null} onHide={() => setToast(null)} />
      <DiscardChangesDialog visible={guard.confirming} onStay={guard.stay} onLeave={guard.leave} />
    </Screen>
  );
}
