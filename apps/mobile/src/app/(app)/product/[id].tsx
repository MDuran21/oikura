import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DiscardChangesDialog } from '@/components/discard-changes-dialog';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { DurationFields } from '@/features/products/duration-fields';
import { LocationPicker } from '@/features/products/location-picker';
import { ProductNameField } from '@/features/products/product-name-field';
import { useProductDetail } from '@/features/products/use-product-detail';
import { trpc } from '@/lib/trpc';
import { useLeaveGuard } from '@/lib/use-leave-guard';
import { useRouter } from '@/lib/router';

// Texto de un campo de días → días válidos, o null si está vacío.
function toDays(value: string): number | null {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export default function ProductDetail() {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { product, loading, failed, retry, update, remove, updateErrorKey } = useProductDetail(id);
  const { data: locations } = useQuery(trpc.location.list.queryOptions());

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [shelfLife, setShelfLife] = useState('');
  const [openedLife, setOpenedLife] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // El formulario se rellena una sola vez con lo que llega; después manda lo que el usuario escribe.
  useEffect(() => {
    if (!product || loaded) return;
    setName(product.name);
    setEmoji(product.emoji);
    setLocationId(product.defaultLocationId);
    setShelfLife(product.shelfLifeDays ? String(product.shelfLifeDays) : '');
    setOpenedLife(product.openedShelfLifeDays ? String(product.openedShelfLifeDays) : '');
    setLoaded(true);
  }, [product, loaded]);

  const busy = update.isPending || remove.isPending;
  const dirty =
    !!product &&
    loaded &&
    (name.trim() !== product.name ||
      emoji !== product.emoji ||
      locationId !== product.defaultLocationId ||
      toDays(shelfLife) !== product.shelfLifeDays ||
      toDays(openedLife) !== product.openedShelfLifeDays);
  const guard = useLeaveGuard(dirty, busy);
  const canSave = dirty && name.trim().length > 0 && !!locationId && !busy;

  function save() {
    if (!product || !locationId) return;
    update.mutate(
      {
        id: product.id,
        name: name.trim(),
        defaultLocationId: locationId,
        emoji,
        shelfLifeDays: toDays(shelfLife),
        openedShelfLifeDays: toDays(openedLife),
      },
      {
        onSuccess: () => {
          guard.allowLeaving();
          router.back();
        },
      },
    );
  }

  function confirmDelete() {
    if (!product) return;
    remove.mutate(
      { id: product.id },
      {
        onSuccess: () => {
          guard.allowLeaving();
          setDeleting(false);
          router.back();
        },
      },
    );
  }

  const stockCount = product?.stockCount ?? 0;
  const deleteMessage =
    stockCount > 0
      ? t('deleteProductWithStock', { name: product?.name ?? '', count: stockCount })
      : t('deleteProductNoStock', { name: product?.name ?? '' });

  return (
    <Screen>
      <KeyboardAvoidingView className="flex-1" behavior="padding" keyboardVerticalOffset={0}>
        <ScrollView contentContainerStyle={{ gap: 24, padding: 24, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <View className="flex-row items-center justify-between">
            <Text className="text-2xl font-bold text-black dark:text-white">{t('editProductTitle')}</Text>
            <Pressable onPress={() => router.back()} hitSlop={8} disabled={busy} className={busy ? 'opacity-40' : ''}>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
            </Pressable>
          </View>

          {failed ? (
            <Pressable onPress={retry}>
              <Text className="text-base text-red-600">{t('productLoadError')}</Text>
            </Pressable>
          ) : loading || !loaded || !product ? (
            <View collapsable={false} className="gap-6">
              <Skeleton className="h-12 rounded-lg" />
              <Skeleton className="h-14 rounded-lg" />
              <Skeleton className="h-9 rounded-full" />
              <Skeleton className="h-28 rounded-lg" />
            </View>
          ) : (
            <View collapsable={false} pointerEvents={busy ? 'none' : 'auto'} className={`gap-6 ${busy ? 'opacity-40' : ''}`}>
              <Text numberOfLines={1} className="text-base text-neutral-500 dark:text-neutral-400">
                {t('productInStore', { store: product.storeName })}
              </Text>

              <ProductNameField name={name} onNameChange={setName} emoji={emoji} onEmojiChange={setEmoji} />

              <View className="gap-1">
                <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('edibleLabel')}</Text>
                <Text className="text-base text-black dark:text-white">
                  {product.category === 'food' ? t('edibleYes') : t('edibleNo')}
                </Text>
                <Text className="text-xs text-neutral-400 dark:text-neutral-500">{t('categoryFixed')}</Text>
              </View>

              <LocationPicker locations={locations} value={locationId} onChange={setLocationId} />

              <DurationFields
                category={product.category}
                shelfLife={shelfLife}
                onShelfLifeChange={setShelfLife}
                openedLife={openedLife}
                onOpenedLifeChange={setOpenedLife}
              />

              {updateErrorKey ? <Text className="text-sm text-red-600">{t(updateErrorKey)}</Text> : null}

              <ActionButton label={t('saveChanges')} onPress={save} disabled={!canSave} loading={update.isPending} />

              <Pressable
                onPress={() => setDeleting(true)}
                disabled={busy}
                className="items-center rounded-xl bg-red-50 py-3 dark:bg-red-950">
                <Text className="text-base font-medium text-red-600">{t('deleteProduct')}</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={deleting}
        title={t('deleteProductTitle')}
        message={deleteMessage}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        loading={remove.isPending}
        errorText={remove.isError ? t('deleteProductError') : null}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(false)}
      />
      <DiscardChangesDialog visible={guard.confirming} onStay={guard.stay} onLeave={guard.leave} />
    </Screen>
  );
}
