import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ChipScroller } from '@/components/chip-scroller';
import { Sheet } from '@/components/sheet';
import type { ExpiryFilter, Filters, StateFilter } from '@/lib/inventory-view';

const STATES: StateFilter[] = ['opened', 'frozen', 'draft'];
const EXPIRIES: ExpiryFilter[] = ['expired', 'soon', 'noDate'];

// `scroll`: las opciones van en una sola fila deslizable (las ubicaciones), en vez de en varias líneas.
function FilterGroup({ label, children, scroll = false }: { label: string; children: ReactNode; scroll?: boolean }) {
  return (
    <View className="gap-2">
      <Text className="text-sm text-neutral-500 dark:text-neutral-400">{label}</Text>
      {scroll ? <ChipScroller>{children}</ChipScroller> : <View className="flex-row flex-wrap gap-2">{children}</View>}
    </View>
  );
}

type Props = {
  visible: boolean;
  filters: Filters;
  locationOptions: string[];
  storeOptions: string[];
  activeCount: number;
  onToggle: (group: keyof Filters, value: string) => void;
  onClear: () => void;
  onClose: () => void;
};

export function FiltersSheet({
  visible,
  filters,
  locationOptions,
  storeOptions,
  activeCount,
  onToggle,
  onClear,
  onClose,
}: Props) {
  const { t } = useTranslation('inventory');

  // Una fila de etiquetas para un grupo de filtros; `labelOf` traduce el valor cuando hace falta.
  const options = (group: keyof Filters, values: string[], labelOf: (value: string) => string = (v) => v) =>
    values.map((value) => (
      <Chip
        key={value}
        label={labelOf(value)}
        selected={(filters[group] as string[]).includes(value)}
        onPress={() => onToggle(group, value)}
      />
    ));
  const translated = (value: string) => t(`filters.${value}`);

  return (
    <Sheet visible={visible} title={t('filters.title')} onClose={onClose}>
      <ScrollView contentContainerStyle={{ gap: 20 }}>
        <FilterGroup label={t('filters.location')} scroll>{options('locations', locationOptions)}</FilterGroup>
        <FilterGroup label={t('filters.state')}>{options('states', STATES, translated)}</FilterGroup>
        <FilterGroup label={t('filters.store')}>{options('stores', storeOptions)}</FilterGroup>
        <FilterGroup label={t('filters.expiry')}>{options('expiry', EXPIRIES, translated)}</FilterGroup>
      </ScrollView>
      <View className="flex-row gap-3">
        <Pressable
          onPress={onClear}
          disabled={activeCount === 0}
          className={`flex-1 items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800 ${activeCount === 0 ? 'opacity-50' : ''}`}>
          <Text className="text-base font-semibold text-black dark:text-white">{t('filters.clear')}</Text>
        </Pressable>
        <Pressable onPress={onClose} className="flex-1 items-center rounded-xl bg-neutral-900 py-3 dark:bg-white">
          <Text className="text-base font-semibold text-white dark:text-neutral-900">{t('filters.done')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}
