import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { useProductSearch } from '@/features/products/use-product-search';

type Props = {
  // null = cerrada.
  line: { id: string; name: string } | null;
  storeId: string;
  failed: boolean;
  onClose: () => void;
  onPick: (lineId: string, productId: string) => void;
};

// Asocia una línea comprada con un producto de la cesta que ya existe. Con el campo vacío lista
// todos (paginados, cargando más al llegar al final); al escribir, busca en el servidor.
export function AssociateSheet({ line, storeId, failed, onClose, onPick }: Props) {
  const { t } = useTranslation('shopping');
  const [text, setText] = useState('');
  const search = useProductSearch(text, { storeId, enabled: line !== null });

  useEffect(() => setText(''), [line?.id]);

  return (
    <Sheet visible={line !== null} title={t('associateTitle', { name: line?.name ?? '' })} onClose={onClose}>
      <View className="gap-3">
        <View className="justify-center">
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('associateSearch')}
            placeholderTextColor="#9ca3af"
            autoCorrect={false}
            className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
          />
          {search.refreshing ? <ActivityIndicator size="small" style={{ position: 'absolute', right: 12 }} /> : null}
        </View>

        {search.loading ? (
          <ActivityIndicator className="py-4" />
        ) : search.failed ? (
          <Pressable onPress={search.retry} className="py-2">
            <Text className="text-base text-red-600">{t('searchError')}</Text>
          </Pressable>
        ) : search.empty ? (
          <Text className="py-2 text-base text-neutral-500 dark:text-neutral-400">{t('associateNone')}</Text>
        ) : (
          <FlatList
            data={search.items}
            keyExtractor={(p) => p.id}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 320 }}
            contentContainerStyle={{ gap: 8 }}
            onEndReached={search.loadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={search.loadingMore ? <ActivityIndicator className="py-2" /> : undefined}
            renderItem={({ item: p }) => (
              <Pressable
                onPress={() => line && onPick(line.id, p.id)}
                className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                {p.emoji ? <Text className="text-lg">{p.emoji}</Text> : null}
                <Text numberOfLines={1} className="flex-1 text-base text-black dark:text-white">
                  {p.name}
                </Text>
              </Pressable>
            )}
          />
        )}

        {failed ? <Text className="text-sm text-red-600">{t('associateError')}</Text> : null}
      </View>
    </Sheet>
  );
}
