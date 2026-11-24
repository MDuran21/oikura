import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useIconColors } from '@/lib/use-icon-colors';
import type { SortKey } from '@/lib/inventory-view';

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  sort: SortKey;
  activeCount: number;
  onOpenSort: () => void;
  onOpenFilters: () => void;
  // Quita todos los filtros de golpe (la X dentro del botón, solo con filtros activos).
  onClearFilters: () => void;
};

function ToolbarButton({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} className="flex-1 rounded-lg bg-neutral-100 px-3 py-2.5 dark:bg-neutral-800">
      <View className="flex-row items-center gap-2">{children}</View>
    </Pressable>
  );
}

// Buscador y botones de ordenar y filtrar (el botón de filtros lleva el número de filtros activos).
export function InventoryToolbar({
  query,
  onQueryChange,
  sort,
  activeCount,
  onOpenSort,
  onOpenFilters,
  onClearFilters,
}: Props) {
  const { t } = useTranslation('inventory');
  const icons = useIconColors();

  return (
    <View className="gap-3">
      <View className="justify-center">
        <View className="absolute left-3 z-10">
          <Search size={18} color={icons.muted} />
        </View>
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder={t('search')}
          placeholderTextColor="#9ca3af"
          autoCorrect={false}
          className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
        />
      </View>

      <View className="flex-row gap-2">
        <ToolbarButton onPress={onOpenSort}>
          <ArrowUpDown size={16} color={icons.strong} />
          <Text numberOfLines={1} className="flex-1 text-sm text-black dark:text-white">
            {t('sort.label')}: {t(`sort.${sort}`)}
          </Text>
        </ToolbarButton>
        <ToolbarButton onPress={onOpenFilters}>
          <SlidersHorizontal size={16} color={icons.strong} />
          <Text numberOfLines={1} className="flex-1 text-sm text-black dark:text-white">
            {t('filters.button')}
            {activeCount > 0 ? ` (${activeCount})` : ''}
          </Text>
          {activeCount > 0 ? (
            <Pressable
              onPress={onClearFilters}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('filters.clear')}>
              <X size={16} color={icons.muted} />
            </Pressable>
          ) : null}
        </ToolbarButton>
      </View>
    </View>
  );
}
