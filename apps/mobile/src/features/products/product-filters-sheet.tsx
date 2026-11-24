import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Sheet } from '@/components/sheet';

export type ProductFilters = {
  category?: 'food' | 'non_food';
  hasShelfLife?: boolean;
  hasOpenedShelfLife?: boolean;
};

export const countProductFilters = (f: ProductFilters) =>
  Number(f.category !== undefined) + Number(f.hasShelfLife !== undefined) + Number(f.hasOpenedShelfLife !== undefined);

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-sm text-neutral-500 dark:text-neutral-400">{label}</Text>
      <View className="flex-row flex-wrap gap-2">{children}</View>
    </View>
  );
}

type Props = {
  visible: boolean;
  filters: ProductFilters;
  // Solo al darle a "Listo"; cerrar tocando fuera descarta lo marcado.
  onApply: (filters: ProductFilters) => void;
  onClose: () => void;
};

// Filtros de los productos de una cesta. Cada grupo es de una sola opción: tocar la elegida la quita.
export function ProductFiltersSheet({ visible, filters, onApply, onClose }: Props) {
  const { t } = useTranslation('shopping');
  const [draft, setDraft] = useState<ProductFilters>(filters);
  useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);

  const pick = <K extends keyof ProductFilters>(key: K, value: ProductFilters[K]) =>
    setDraft((d) => ({ ...d, [key]: d[key] === value ? undefined : value }));

  const chip = <K extends keyof ProductFilters>(key: K, value: ProductFilters[K], label: string) => (
    <Chip key={label} label={label} selected={draft[key] === value} onPress={() => pick(key, value)} />
  );

  const count = countProductFilters(draft);

  return (
    <Sheet visible={visible} title={t('productFiltersTitle')} onClose={onClose}>
      <View className="gap-5">
        <Group label={t('filterEdible')}>
          {chip('category', 'food', t('edibleYes'))}
          {chip('category', 'non_food', t('edibleNo'))}
        </Group>
        <Group label={t('filterShelfLife')}>
          {chip('hasShelfLife', true, t('filterWith'))}
          {chip('hasShelfLife', false, t('filterWithout'))}
        </Group>
        <Group label={t('filterOpenedLife')}>
          {chip('hasOpenedShelfLife', true, t('filterWith'))}
          {chip('hasOpenedShelfLife', false, t('filterWithout'))}
        </Group>
      </View>
      <View className="flex-row gap-3">
        <Pressable
          onPress={() => setDraft({})}
          disabled={count === 0}
          className={`flex-1 items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800 ${count === 0 ? 'opacity-50' : ''}`}>
          <Text className="text-base font-semibold text-black dark:text-white">{t('filterClear')}</Text>
        </Pressable>
        <Pressable
          onPress={() => onApply(draft)}
          className="flex-1 items-center rounded-xl bg-neutral-900 py-3 dark:bg-white">
          <Text className="text-base font-semibold text-white dark:text-neutral-900">{t('filterDone')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}
