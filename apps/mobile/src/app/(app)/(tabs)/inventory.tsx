import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowUpDown, Mic, Receipt, Search, SlidersHorizontal } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ExpiryPill } from '@/components/expiry-pill';
import { PlusButton } from '@/components/plus-button';
import { Screen } from '@/components/screen';
import { TabContentPadding } from '@/constants/theme';
import { Sheet } from '@/components/sheet';
import { daysUntil } from '@/lib/expiry';
import {
  EMPTY_FILTERS,
  applyInventoryView,
  countActiveFilters,
  toggle,
  type ExpiryFilter,
  type Filters,
  type SortKey,
  type StateFilter,
} from '@/lib/inventory-view';
import { useIconColors } from '@/lib/use-icon-colors';
import { useTicketEntry } from '@/lib/use-ticket-entry';
import { MOCK_STOCK } from '@/mocks/home';

type SheetName = 'sort' | 'filters' | 'add' | null;

const SORTS: SortKey[] = ['expiry', 'name', 'recent'];
const STATES: StateFilter[] = ['opened', 'frozen', 'draft'];
const EXPIRIES: ExpiryFilter[] = ['expired', 'soon', 'noDate'];

const unique = (values: string[]) => Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, 'es'));

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-sm text-neutral-500 dark:text-neutral-400">{label}</Text>
      <View className="flex-row flex-wrap gap-2">{children}</View>
    </View>
  );
}

export default function Inventory() {
  const { t } = useTranslation('inventory');
  const icons = useIconColors();
  const router = useRouter();
  const openTicket = useTicketEntry();
  const { expiry: expiryParam } = useLocalSearchParams<{ expiry?: string }>();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('expiry');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sheet, setSheet] = useState<SheetName>(null);

  // "Ver todos" de Inicio abre el inventario ya filtrado por lo que caduca pronto.
  useEffect(() => {
    if (expiryParam === 'soon') setFilters({ ...EMPTY_FILTERS, expiry: ['soon'] });
  }, [expiryParam]);

  const locationOptions = useMemo(() => unique(MOCK_STOCK.map((i) => i.locationName)), []);
  const storeOptions = useMemo(() => unique(MOCK_STOCK.map((i) => i.storeName)), []);
  const items = useMemo(() => applyInventoryView(MOCK_STOCK, { query, filters, sort }), [query, filters, sort]);

  const activeCount = countActiveFilters(filters);

  const activeChips = [
    ...filters.locations.map((v) => ({
      key: `l-${v}`,
      label: v,
      remove: () => setFilters((f) => ({ ...f, locations: toggle(f.locations, v) })),
    })),
    ...filters.stores.map((v) => ({
      key: `s-${v}`,
      label: v,
      remove: () => setFilters((f) => ({ ...f, stores: toggle(f.stores, v) })),
    })),
    ...filters.states.map((v) => ({
      key: `st-${v}`,
      label: t(`filters.${v}`),
      remove: () => setFilters((f) => ({ ...f, states: toggle(f.states, v) })),
    })),
    ...filters.expiry.map((v) => ({
      key: `e-${v}`,
      label: t(`filters.${v}`),
      remove: () => setFilters((f) => ({ ...f, expiry: toggle(f.expiry, v) })),
    })),
  ];

  const goTo = (action: () => void) => {
    setSheet(null);
    action();
  };

  return (
    <Screen withBottomInset={false}>
      <View className="gap-3 px-6 pb-3 pt-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-bold text-black dark:text-white">{t('title')}</Text>
          <PlusButton label={t('add.title')} onPress={() => setSheet('add')} />
        </View>

        <View className="justify-center">
          <View className="absolute left-3 z-10">
            <Search size={18} color={icons.muted} />
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('search')}
            placeholderTextColor="#9ca3af"
            autoCorrect={false}
            className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
          />
        </View>

        <View className="flex-row gap-2">
          <Pressable
            onPress={() => setSheet('sort')}
            className="flex-1 rounded-lg bg-neutral-100 px-3 py-2.5 dark:bg-neutral-800">
            <View className="flex-row items-center gap-2">
              <ArrowUpDown size={16} color={icons.strong} />
              <Text numberOfLines={1} className="flex-1 text-sm text-black dark:text-white">
                {t('sort.label')}: {t(`sort.${sort}`)}
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => setSheet('filters')}
            className="flex-1 rounded-lg bg-neutral-100 px-3 py-2.5 dark:bg-neutral-800">
            <View className="flex-row items-center gap-2">
              <SlidersHorizontal size={16} color={icons.strong} />
              <Text numberOfLines={1} className="flex-1 text-sm text-black dark:text-white">
                {t('filters.button')}
                {activeCount > 0 ? ` (${activeCount})` : ''}
              </Text>
            </View>
          </Pressable>
        </View>

        {activeChips.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {activeChips.map((chip) => (
              <Chip key={chip.key} label={`${chip.label}  ✕`} selected onPress={chip.remove} />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TabContentPadding }}
        ItemSeparatorComponent={() => <View className="mx-6 h-px bg-neutral-200 dark:bg-neutral-800" />}
        ListEmptyComponent={
          <Text className="px-6 py-6 text-base text-neutral-500 dark:text-neutral-400">{t('noResults')}</Text>
        }
        renderItem={({ item }) => (
          <View className="flex-row items-center justify-between gap-3 px-6 py-3">
            <View className="flex-1 gap-0.5">
              <Text numberOfLines={1} className="text-base text-black dark:text-white">
                {item.name}
              </Text>
              <Text numberOfLines={1} className="text-sm text-neutral-500 dark:text-neutral-400">
                {item.status === 'opened' ? `${item.locationName} · ${t('opened')}` : item.locationName}
                {item.status === 'draft' ? ` · ${t('filters.draft').toLowerCase()}` : ''}
                {item.frozenAt ? ` · ${t('expiry.frozenSince', { days: -daysUntil(item.frozenAt) })}` : ''}
              </Text>
            </View>
            <ExpiryPill expiresAt={item.expiresAt} frozenAt={item.frozenAt} />
          </View>
        )}
      />

      <Sheet visible={sheet === 'sort'} title={t('sort.label')} onClose={() => setSheet(null)}>
        <View className="gap-2">
          {SORTS.map((key) => (
            <Pressable
              key={key}
              onPress={() => {
                setSort(key);
                setSheet(null);
              }}
              className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
              <Text className="text-base text-black dark:text-white">{t(`sort.${key}`)}</Text>
              {sort === key ? <Text className="text-base text-black dark:text-white">✓</Text> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>

      <Sheet visible={sheet === 'filters'} title={t('filters.title')} onClose={() => setSheet(null)}>
        <ScrollView contentContainerStyle={{ gap: 20 }}>
          <FilterGroup label={t('filters.location')}>
            {locationOptions.map((v) => (
              <Chip
                key={v}
                label={v}
                selected={filters.locations.includes(v)}
                onPress={() => setFilters((f) => ({ ...f, locations: toggle(f.locations, v) }))}
              />
            ))}
          </FilterGroup>
          <FilterGroup label={t('filters.state')}>
            {STATES.map((v) => (
              <Chip
                key={v}
                label={t(`filters.${v}`)}
                selected={filters.states.includes(v)}
                onPress={() => setFilters((f) => ({ ...f, states: toggle(f.states, v) }))}
              />
            ))}
          </FilterGroup>
          <FilterGroup label={t('filters.store')}>
            {storeOptions.map((v) => (
              <Chip
                key={v}
                label={v}
                selected={filters.stores.includes(v)}
                onPress={() => setFilters((f) => ({ ...f, stores: toggle(f.stores, v) }))}
              />
            ))}
          </FilterGroup>
          <FilterGroup label={t('filters.expiry')}>
            {EXPIRIES.map((v) => (
              <Chip
                key={v}
                label={t(`filters.${v}`)}
                selected={filters.expiry.includes(v)}
                onPress={() => setFilters((f) => ({ ...f, expiry: toggle(f.expiry, v) }))}
              />
            ))}
          </FilterGroup>
        </ScrollView>
        <View className="flex-row gap-3">
          <Pressable
            onPress={() => setFilters(EMPTY_FILTERS)}
            disabled={activeCount === 0}
            className={`flex-1 items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800 ${activeCount === 0 ? 'opacity-50' : ''}`}>
            <Text className="text-base font-semibold text-black dark:text-white">{t('filters.clear')}</Text>
          </Pressable>
          <Pressable
            onPress={() => setSheet(null)}
            className="flex-1 items-center rounded-xl bg-neutral-900 py-3 dark:bg-white">
            <Text className="text-base font-semibold text-white dark:text-neutral-900">{t('filters.done')}</Text>
          </Pressable>
        </View>
      </Sheet>

      <Sheet visible={sheet === 'add'} title={t('add.title')} onClose={() => setSheet(null)}>
        <View className="gap-2">
          <Pressable
            onPress={() => goTo(() => router.push('/voice'))}
            className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Mic size={20} color={icons.strong} />
            <Text className="text-base text-black dark:text-white">{t('add.speak')}</Text>
          </Pressable>
          <Pressable
            onPress={() => goTo(openTicket)}
            className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Receipt size={20} color={icons.strong} />
            <Text className="text-base text-black dark:text-white">{t('add.ticket')}</Text>
          </Pressable>
        </View>
      </Sheet>
    </Screen>
  );
}
