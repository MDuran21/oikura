import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Sheet } from '@/components/sheet';
import { useProductSearch } from '@/features/products/use-product-search';
import { normalizeText } from '@/lib/text';

export type TicketTarget = { kind: 'line' | 'product'; id: string; name: string } | null;
export type TicketItem = {
  index: number;
  rawName: string;
  quantity: number;
  confidence: 'certain' | 'high' | 'low' | 'none';
  target: TicketTarget;
};
export type Choice = { kind: 'line' | 'product'; id: string; name: string } | { kind: 'new' } | { kind: 'ignore' };

type Option = { kind: 'line' | 'product'; id: string; name: string };

// La foto se manda directa a la API: no se guarda en ningún sitio. Se puede recortar (tanto la de la cámara
// como la de la galería) para quedarse solo con el ticket, que además se lee mejor. La calidad es alta para
// que se distingan las letras; la API admite hasta ~6 MB, así que se comprueba el tamaño al final.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  quality: 0.7,
  base64: true,
};
const MAX_BASE64_LENGTH = 5_500_000;

export async function pickTicket(
  from: 'camera' | 'gallery',
): Promise<{ imageBase64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' } | 'denied' | 'big' | null> {
  if (from === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
  }
  const result =
    from === 'camera'
      ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset?.base64) return null;
  if (asset.base64.length > MAX_BASE64_LENGTH) return 'big';
  const mimeType = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
  return { imageBase64: asset.base64, mimeType };
}

const labelOf = (choice: Choice, t: (k: string) => string) =>
  choice.kind === 'new' ? t('ticketNew') : choice.kind === 'ignore' ? t('ticketIgnore') : choice.name;

type Props = {
  items: TicketItem[];
  notOnTicket: { id: string; name: string }[];
  storeId: string;
  // Lo comprado sin ordenar: son pocas líneas y se filtran aquí mismo.
  lines: { id: string; name: string }[];
  applying: boolean;
  failed: boolean;
  onApply: (resolutions: { rawName: string; quantity: number; choice: Choice }[]) => void;
  onCancel: () => void;
};

// Revisión del ticket: lo seguro va plegado y solo hay que mirar lo dudoso.
export function TicketReview({ items, notOnTicket, storeId, lines, applying, failed, onApply, onCancel }: Props) {
  const { t } = useTranslation('shopping');
  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [confirmed, setConfirmed] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState<TicketItem | null>(null);
  const [text, setText] = useState('');

  useEffect(() => setText(''), [changing?.index]);

  const choiceOf = (item: TicketItem): Choice =>
    choices[item.index] ?? (item.target ?? { kind: 'new' as const });

  const sure = items.filter((i) => i.confidence === 'certain' || i.confidence === 'high');
  const doubtful = items.filter((i) => i.confidence === 'low');
  const fresh = items.filter((i) => i.confidence === 'none');
  const attention = [...doubtful, ...fresh];

  // Hasta que no se confirma una propuesta dudosa, no se puede aplicar.
  const pending = doubtful.some((i) => !confirmed.has(i.index) && !choices[i.index]);

  const apply = () =>
    onApply(items.map((i) => ({ rawName: i.rawName, quantity: i.quantity, choice: choiceOf(i) })));

  const query = normalizeText(text);
  const products = useProductSearch(text, { storeId, enabled: changing !== null });
  const shown: Option[] = [
    ...lines
      .filter((l) => query.length === 0 || normalizeText(l.name).includes(query))
      .map((l) => ({ kind: 'line' as const, id: l.id, name: l.name })),
    ...products.items.map((p) => ({ kind: 'product' as const, id: p.id, name: p.name })),
  ];

  const pick = (choice: Choice) => {
    if (changing) setChoices((c) => ({ ...c, [changing.index]: choice }));
    setChanging(null);
  };

  const row = (item: TicketItem, needsConfirm: boolean) => {
    const choice = choiceOf(item);
    const done = !needsConfirm || confirmed.has(item.index) || choices[item.index] !== undefined;
    return (
      <View key={item.index} className="gap-2 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
        <Text numberOfLines={2} className="text-base font-medium text-black dark:text-white">
          {item.quantity > 1 ? `${item.quantity} × ` : ''}
          {item.rawName}
        </Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">→ {labelOf(choice, t)}</Text>
        <View className="flex-row gap-4">
          {needsConfirm && !done ? (
            <Pressable onPress={() => setConfirmed((s) => new Set(s).add(item.index))} hitSlop={8}>
              <Text className="text-sm font-semibold text-green-600">{t('ticketConfirm')}</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => setChanging(item)} hitSlop={8}>
            <Text className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{t('ticketChange')}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View className="gap-5">
      <Text className="text-xl font-bold text-black dark:text-white">{t('ticketReviewTitle')}</Text>

      {sure.length > 0 ? (
        <View className="gap-2">
          <Pressable
            onPress={() => setOpen((v) => !v)}
            className="rounded-xl bg-green-100 px-4 py-3 dark:bg-green-950">
            <Text className="text-base font-medium text-green-700 dark:text-green-300">
              {t('ticketRecognized', { count: sure.length })}
            </Text>
          </Pressable>
          {open
            ? sure.map((i) => (
                <Pressable
                  key={i.index}
                  onPress={() => setChanging(i)}
                  className="rounded-lg px-2 py-1.5">
                  <Text numberOfLines={1} className="text-sm text-neutral-600 dark:text-neutral-300">
                    {i.quantity > 1 ? `${i.quantity} × ` : ''}
                    {i.rawName} → {labelOf(choiceOf(i), t)}
                  </Text>
                </Pressable>
              ))
            : null}
        </View>
      ) : null}

      {attention.length > 0 ? (
        <View className="gap-3">
          <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
            {t('ticketNeedsReview', { count: attention.length })}
          </Text>
          {doubtful.map((i) => row(i, true))}
          {fresh.map((i) => row(i, false))}
        </View>
      ) : null}

      {notOnTicket.length > 0 ? (
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {t('ticketNotOnTicket', { names: notOnTicket.map((l) => l.name).join(', ') })}
        </Text>
      ) : null}

      {failed ? <Text className="text-sm text-red-600">{t('ticketApplyError')}</Text> : null}
      <ActionButton label={t('ticketApply')} onPress={apply} disabled={pending} loading={applying} />
      <Pressable onPress={onCancel} hitSlop={8} className="items-center">
        <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('cancel')}</Text>
      </Pressable>

      <Sheet visible={changing !== null} title={changing?.rawName ?? ''} onClose={() => setChanging(null)}>
        <View className="gap-3">
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('associateSearch')}
            placeholderTextColor="#9ca3af"
            autoCorrect={false}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
          />
          <FlatList
            data={shown}
            keyExtractor={(o) => `${o.kind}-${o.id}`}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 280 }}
            contentContainerStyle={{ gap: 8 }}
            onEndReached={products.loadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={
              products.loading || products.loadingMore || products.refreshing ? (
                <ActivityIndicator className="py-2" />
              ) : products.failed ? (
                <Pressable onPress={products.retry} className="py-2">
                  <Text className="text-sm text-red-600">{t('searchError')}</Text>
                </Pressable>
              ) : undefined
            }
            renderItem={({ item: o }) => (
              <Pressable
                onPress={() => pick(o)}
                className="flex-row items-center gap-2 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                <Text numberOfLines={1} className="flex-1 text-base text-black dark:text-white">
                  {o.name}
                </Text>
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                  {o.kind === 'line' ? t('ticketLineTag') : t('ticketProductTag')}
                </Text>
              </Pressable>
            )}
          />
          <View className="flex-row gap-3">
            <Pressable onPress={() => pick({ kind: 'new' })} className="flex-1 items-center rounded-xl bg-sky-100 py-3 dark:bg-sky-950">
              <Text className="text-base font-medium text-sky-700 dark:text-sky-300">{t('ticketNew')}</Text>
            </Pressable>
            <Pressable onPress={() => pick({ kind: 'ignore' })} className="flex-1 items-center rounded-xl bg-neutral-200 py-3 dark:bg-neutral-700">
              <Text className="text-base font-medium text-neutral-700 dark:text-neutral-200">{t('ticketIgnore')}</Text>
            </Pressable>
          </View>
        </View>
      </Sheet>
    </View>
  );
}
