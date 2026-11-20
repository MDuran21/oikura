import { UPCOMING_WINDOW_DAYS, daysUntil } from '@/lib/expiry';

// Lo mínimo que necesita la vista de inventario de cada producto en casa.
export type InventoryEntry = {
  name: string;
  locationName: string;
  storeName: string;
  status: 'active' | 'opened' | 'draft';
  expiresAt: Date | null;
  frozenAt: Date | null;
  addedAt: Date;
};

export type SortKey = 'expiry' | 'name' | 'recent';
export type StateFilter = 'opened' | 'frozen' | 'draft';
export type ExpiryFilter = 'expired' | 'soon' | 'noDate';

export type Filters = {
  locations: string[];
  stores: string[];
  states: StateFilter[];
  expiry: ExpiryFilter[];
};

export const EMPTY_FILTERS: Filters = { locations: [], stores: [], states: [], expiry: [] };

export const countActiveFilters = (f: Filters) =>
  f.locations.length + f.stores.length + f.states.length + f.expiry.length;

export function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Dentro de un grupo basta con cumplir una opción; entre grupos hay que cumplirlos todos.
const matchesGroup = <T>(selected: T[], test: (value: T) => boolean) =>
  selected.length === 0 || selected.some(test);

function matchesExpiry(entry: InventoryEntry, filter: ExpiryFilter): boolean {
  if (entry.frozenAt) return false;
  if (filter === 'noDate') return entry.expiresAt === null;
  if (entry.expiresAt === null) return false;
  const days = daysUntil(entry.expiresAt);
  return filter === 'expired' ? days < 0 : days >= 0 && days <= UPCOMING_WINDOW_DAYS;
}

function matchesState(entry: InventoryEntry, filter: StateFilter): boolean {
  if (filter === 'frozen') return entry.frozenAt !== null;
  return entry.status === filter;
}

// Con fecha primero (lo más urgente arriba), luego congelados, luego sin fecha.
function expiryRank(entry: InventoryEntry): number {
  if (entry.frozenAt) return 10_000;
  if (entry.expiresAt) return daysUntil(entry.expiresAt);
  return 20_000;
}

export function applyInventoryView<T extends InventoryEntry>(
  items: T[],
  view: { query: string; filters: Filters; sort: SortKey },
): T[] {
  const { query, filters, sort } = view;
  const q = normalize(query);

  const filtered = items.filter(
    (item) =>
      (q === '' || normalize(item.name).includes(q)) &&
      matchesGroup(filters.locations, (l) => item.locationName === l) &&
      matchesGroup(filters.stores, (s) => item.storeName === s) &&
      matchesGroup(filters.states, (s) => matchesState(item, s)) &&
      matchesGroup(filters.expiry, (e) => matchesExpiry(item, e)),
  );

  return filtered.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'es');
    if (sort === 'recent') return b.addedAt.getTime() - a.addedAt.getTime();
    return expiryRank(a) - expiryRank(b) || a.name.localeCompare(b.name, 'es');
  });
}
