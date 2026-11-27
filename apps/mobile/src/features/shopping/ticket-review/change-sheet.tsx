import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { QuantityStepper } from '@/components/quantity-stepper';
import { Sheet } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { useProductSearch } from '@/features/products/use-product-search';
import { normalizeText } from '@/lib/text';

import type { Choice, Line, Option, TicketItem } from './types';

type Props = {
  // La línea del ticket que se está cambiando (null = cerrado).
  item: TicketItem | null;
  // Si ahora mismo se descarta: entonces no lleva cantidad.
  ignored: boolean;
  quantity: number;
  onQuantity: (quantity: number) => void;
  storeId: string;
  lines: Line[];
  onPick: (choice: Choice) => void;
  onClose: () => void;
};

// "Cambiar" una línea del ticket: a otra línea de la compra, a otro producto de la cesta (buscando en el
// servidor), a un producto nuevo o descartarla. También se ajusta su cantidad.
export function ChangeSheet({ item, ignored, quantity, onQuantity, storeId, lines, onPick, onClose }: Props) {
  const { t } = useTranslation('shopping');
  const [text, setText] = useState('');
  useEffect(() => setText(''), [item?.index]);

  const query = normalizeText(text);
  // Lo que ya está en la compra con producto sale solo como línea: si saliera también como producto
  // del catálogo aparecería dos veces.
  const onPurchase = lines.flatMap((l) => (l.productId ? [l.productId] : []));
  const products = useProductSearch(text, { storeId, enabled: item !== null, excludeIds: onPurchase });
  const shown: Option[] = [
    ...lines
      .filter((l) => query.length === 0 || normalizeText(l.name).includes(query))
      .map((l) => ({ kind: 'line' as const, id: l.id, name: l.name })),
    ...products.items.map((p) => ({ kind: 'product' as const, id: p.id, name: p.name })),
  ];

  return (
    <Sheet visible={item !== null} title={item?.rawName ?? ''} onClose={onClose}>
      <View className="gap-3">
        {item && !ignored ? (
          <View className="flex-row items-center justify-between gap-3">
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('ticketQuantity')}</Text>
            <QuantityStepper value={quantity} onChange={onQuantity} />
          </View>
        ) : null}
        <View className="justify-center">
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('associateSearch')}
            placeholderTextColor="#9ca3af"
            autoCorrect={false}
            className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
          />
          {products.refreshing && !products.loading ? (
            <ActivityIndicator size="small" style={{ position: 'absolute', right: 12 }} />
          ) : null}
        </View>
        <FlatList
          data={shown}
          keyExtractor={(o) => `${o.kind}-${o.id}`}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 280 }}
          contentContainerStyle={{ gap: 8 }}
          onEndReached={products.loadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            products.empty && shown.length === 0 ? (
              <Text className="py-2 text-base text-neutral-500 dark:text-neutral-400">{t('associateNone')}</Text>
            ) : undefined
          }
          ListFooterComponent={
            products.loading ? (
              <View className="gap-2">
                <Skeleton className="h-12 rounded-xl" />
                <Skeleton className="h-12 rounded-xl" />
                <Skeleton className="h-12 rounded-xl" />
              </View>
            ) : products.loadingMore ? (
              <ActivityIndicator className="py-2" />
            ) : products.failed ? (
              <Pressable onPress={products.retry} className="py-2">
                <Text className="text-sm text-red-600">{t('searchError')}</Text>
              </Pressable>
            ) : undefined
          }
          renderItem={({ item: o }) => (
            <Pressable
              onPress={() => onPick(o)}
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
          <Pressable
            onPress={() => onPick({ kind: 'new' })}
            className="flex-1 items-center rounded-xl bg-sky-100 py-3 dark:bg-sky-950">
            <Text className="text-base font-medium text-sky-700 dark:text-sky-300">{t('ticketNew')}</Text>
          </Pressable>
          <Pressable
            onPress={() => onPick({ kind: 'ignore' })}
            accessibilityRole="button"
            className="flex-1 items-center rounded-xl border border-red-500 py-3 dark:border-red-400">
            <Text className="text-base font-medium text-red-600 dark:text-red-400">{t('ticketIgnore')}</Text>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
}
