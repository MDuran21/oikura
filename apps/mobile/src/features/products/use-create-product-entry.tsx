import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Sheet } from '@/components/sheet';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

// Entrada a "crear producto" desde fuera de una cesta (Inicio, Añadir al inventario). Un producto va
// siempre en una cesta: con una sola se va directo; con varias se elige en un panel; sin ninguna, el
// panel invita a crear la primera. `forStock`: lo creado vuelve a "Añadir al inventario" como card.
export function useCreateProductEntry({ forStock = false }: { forStock?: boolean } = {}) {
  const { t } = useTranslation('inventory');
  const router = useRouter();
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  const [choosing, setChoosing] = useState<{ name: string } | null>(null);

  const open = (storeId: string, name: string) =>
    router.push({
      pathname: '/create-product',
      params: { storeId, ...(name ? { name } : {}), ...(forStock ? { forStock: '1' } : {}) },
    });

  const start = (name = '') => {
    const all = stores ?? [];
    const [only] = all;
    if (all.length === 1 && only) open(only.id, name);
    else setChoosing({ name });
  };

  const all = stores ?? [];
  const sheet = (
    <Sheet
      visible={choosing !== null}
      title={all.length === 0 ? t('stock.noStoresTitle') : t('stock.chooseStore')}
      onClose={() => setChoosing(null)}>
      {all.length === 0 ? (
        <View className="gap-4">
          <Text className="text-base text-neutral-600 dark:text-neutral-300">{t('stock.noStoresText')}</Text>
          <ActionButton
            label={t('stock.createStore')}
            onPress={() => {
              setChoosing(null);
              router.push('/create-store');
            }}
          />
        </View>
      ) : (
        <View className="gap-3">
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('stock.chooseStoreHint')}</Text>
          <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
            {all.map((store) => (
              <Pressable
                key={store.id}
                onPress={() => {
                  const name = choosing?.name ?? '';
                  setChoosing(null);
                  open(store.id, name);
                }}
                accessibilityRole="button"
                className="rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                <Text numberOfLines={1} className="text-base font-medium text-black dark:text-white">
                  {store.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </Sheet>
  );

  return { start, ready: stores !== undefined, sheet };
}
