import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { useProductSearch } from '@/features/products/use-product-search';
import { useIconColors } from '@/lib/use-icon-colors';

import type { DraftProduct } from './use-stock-draft';

const MAX_RESULTS = 6;

type Props = {
  // Los que ya están en la lista no se vuelven a proponer.
  excludedIds: string[];
  onPick: (product: DraftProduct) => void;
  // No está lo que buscas: crearlo con lo escrito.
  onCreate: (name: string) => void;
};

// Buscador entre tus productos (de todas las cestas), contra el servidor. Los resultados se despliegan
// justo debajo, por encima del resto de la pantalla; al elegir uno, el buscador se vacía.
export function ProductSearch({ excludedIds, onPick, onCreate }: Props) {
  const { t } = useTranslation('inventory');
  const icons = useIconColors();
  const [text, setText] = useState('');
  const search = useProductSearch(text, { excludeIds: excludedIds, pageSize: MAX_RESULTS, minLength: 1 });
  const open = text.trim().length > 0;

  return (
    <View style={{ zIndex: 20 }}>
      <View className="justify-center">
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('stock.searchPlaceholder')}
          placeholderTextColor="#9ca3af"
          autoCorrect={false}
          className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
        />
        {open && search.refreshing ? <ActivityIndicator size="small" style={{ position: 'absolute', right: 12 }} /> : null}
      </View>

      {open ? (
        <View
          style={{ position: 'absolute', top: 52, left: 0, right: 0, elevation: 8 }}
          className="overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900">
          {search.failed ? (
            <Pressable onPress={search.retry} className="px-4 py-3">
              <Text className="text-base text-red-600">{t('stock.searchError')}</Text>
            </Pressable>
          ) : search.empty ? (
            <View className="gap-2 px-4 py-3">
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('stock.noMatches')}</Text>
              <Pressable
                onPress={() => {
                  const typed = text.trim();
                  setText('');
                  onCreate(typed);
                }}
                accessibilityRole="button"
                className="flex-row items-center gap-2 self-start rounded-lg border border-neutral-300 px-3 py-2 dark:border-neutral-600">
                <Plus size={16} color={icons.strong} />
                <Text numberOfLines={1} className="shrink text-sm font-semibold text-black dark:text-white">
                  {t('stock.createNamed', { name: text.trim() })}
                </Text>
              </Pressable>
            </View>
          ) : search.items.length === 0 ? (
            <View className="px-4 py-3">
              <ActivityIndicator size="small" />
            </View>
          ) : (
            search.items.map((p) => (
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
