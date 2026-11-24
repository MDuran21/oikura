import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ChipScroller } from '@/components/chip-scroller';
import { Sheet } from '@/components/sheet';
import { EMPTY_FILTERS, countActiveFilters, type ExpiryFilter, type Filters, type StateFilter } from '@/lib/inventory-view';

const STATES: StateFilter[] = ['opened', 'frozen'];
const EXPIRIES: ExpiryFilter[] = ['expired', 'soon', 'later', 'noDate'];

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
  // Se llama solo al darle a "Listo", con lo elegido. Cerrar tocando fuera descarta los cambios.
  onApply: (filters: Filters) => void;
  onClose: () => void;
};

export function FiltersSheet({
  visible,
  filters,
  locationOptions,
  storeOptions,
  onApply,
  onClose,
}: Props) {
  const { t } = useTranslation('inventory');
  // Lo que vas marcando no pide nada al servidor hasta que confirmas.
  const [draft, setDraft] = useState<Filters>(filters);
  useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);
  const draftCount = countActiveFilters(draft);
  // Una sola opción por grupo: tocar otra sustituye a la elegida, y tocar la elegida la quita.
  const onToggle = (group: keyof Filters, value: string) =>
    setDraft((f) => ({ ...f, [group]: (f[group] as string[]).includes(value) ? [] : [value] }) as Filters);

  // Una fila de etiquetas para un grupo de filtros; `labelOf` traduce el valor cuando hace falta.
  const options = (group: keyof Filters, values: string[], labelOf: (value: string) => string = (v) => v) =>
    values.map((value) => (
      <Chip
        key={value}
        label={labelOf(value)}
        selected={(draft[group] as string[]).includes(value)}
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
          onPress={() => setDraft(EMPTY_FILTERS)}
          disabled={draftCount === 0}
          className={`flex-1 items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800 ${draftCount === 0 ? 'opacity-50' : ''}`}>
          <Text className="text-base font-semibold text-black dark:text-white">{t('filters.clear')}</Text>
        </Pressable>
        <Pressable
          onPress={() => onApply(draft)}
          className="flex-1 items-center rounded-xl bg-neutral-900 py-3 dark:bg-white">
          <Text className="text-base font-semibold text-white dark:text-neutral-900">{t('filters.done')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}
