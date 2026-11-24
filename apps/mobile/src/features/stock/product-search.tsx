import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { normalizeText } from '@/lib/text';

import type { DraftProduct } from './use-stock-draft';

const MAX_RESULTS = 6;

type Props = {
  // undefined mientras cargan los productos.
  products: DraftProduct[] | undefined;
  // Los que ya están en la lista no se vuelven a proponer.
  excludedIds: string[];
  onPick: (product: DraftProduct) => void;
};

// Buscador entre tus productos. Los resultados se despliegan justo debajo, por encima del resto
// de la pantalla; al elegir uno, el buscador se vacía para poder añadir otro.
export function ProductSearch({ products, excludedIds, onPick }: Props) {
  const { t } = useTranslation('inventory');
  const [text, setText] = useState('');

  const query = normalizeText(text);
  const results =
    query.length === 0 || !products
      ? []
      : products
          .filter((p) => !excludedIds.includes(p.id) && normalizeText(p.name).includes(query))
          .slice(0, MAX_RESULTS);

  return (
    <View style={{ zIndex: 20 }}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t('stock.searchPlaceholder')}
        placeholderTextColor="#9ca3af"
        autoCorrect={false}
        className="rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
      />

      {query.length > 0 ? (
        <View
          style={{ position: 'absolute', top: 52, left: 0, right: 0, elevation: 8 }}
          className="overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900">
          {results.length === 0 ? (
            <Text className="px-4 py-3 text-base text-neutral-500 dark:text-neutral-400">{t('stock.noMatches')}</Text>
          ) : (
            results.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => {
                  onPick(p);
                  setText('');
                }}
                className="flex-row items-center gap-3 px-4 py-3">
                {p.emoji ? <Text className="text-lg">{p.emoji}</Text> : null}
                <Text numberOfLines={1} className="flex-1 text-base text-black dark:text-white">
                  {p.name}
                </Text>
                <Text numberOfLines={1} className="text-xs text-neutral-400 dark:text-neutral-500">
                  {p.storeName}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
