// Lo mínimo que necesita la vista de inventario de cada producto en casa.
export type InventoryEntry = {
  name: string;
  emoji?: string | null;
  quantity?: number;
  locationName: string;
  storeName: string;
  status: 'active' | 'opened' | 'draft';
  expiresAt: Date | null;
  frozenAt: Date | null;
  addedAt: Date;
};

export type SortKey = 'expiry' | 'name' | 'recent';
export type StateFilter = 'opened' | 'frozen' | 'draft';
export type ExpiryFilter = 'expired' | 'soon' | 'later' | 'noDate';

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
