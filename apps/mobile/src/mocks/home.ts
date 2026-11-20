// DATOS DE PRUEBA. Se borra este archivo cuando las pantallas usen tRPC.
// Pon USE_MOCKS a true para volver a ver las pantallas con datos de ejemplo.
import type { InventoryEntry } from '@/lib/inventory-view';

const USE_MOCKS = false;

export type MockStockItem = InventoryEntry & { id: string };

const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

type Seed = {
  id: string;
  name: string;
  locationName: string;
  storeName?: string;
  status?: InventoryEntry['status'];
  expiresIn: number | null;
  frozenAgo?: number;
  addedAgo: number;
};

const item = (s: Seed): MockStockItem => ({
  id: s.id,
  name: s.name,
  locationName: s.locationName,
  storeName: s.storeName ?? 'Mercadona',
  status: s.status ?? 'active',
  expiresAt: s.expiresIn === null ? null : daysFromNow(s.expiresIn),
  frozenAt: s.frozenAgo === undefined ? null : daysFromNow(-s.frozenAgo),
  addedAt: daysFromNow(-s.addedAgo),
});

const SAMPLE_STOCK: MockStockItem[] = [
  item({ id: '1', name: 'Yogures naturales', locationName: 'Nevera', expiresIn: -2, addedAgo: 9 }),
  item({ id: '2', name: 'Jamón york', locationName: 'Nevera', status: 'opened', expiresIn: -1, addedAgo: 7 }),
  item({ id: '3', name: 'Leche entera', locationName: 'Nevera', status: 'opened', expiresIn: 1, addedAgo: 5 }),
  item({ id: '4', name: 'Pechuga de pollo', locationName: 'Nevera', storeName: 'Eroski', expiresIn: 2, addedAgo: 2 }),
  item({ id: '5', name: 'Queso fresco', locationName: 'Nevera', status: 'opened', expiresIn: 4, addedAgo: 4 }),
  item({ id: '6', name: 'Huevos', locationName: 'Nevera', expiresIn: 6, addedAgo: 3 }),
  item({ id: '7', name: 'Pan de molde', locationName: 'Despensa', expiresIn: 9, addedAgo: 1 }),
  item({ id: '8', name: 'Tomate frito', locationName: 'Despensa', expiresIn: 60, addedAgo: 12 }),
  item({ id: '9', name: 'Guisantes', locationName: 'Congelador', expiresIn: null, frozenAgo: 90, addedAgo: 90 }),
  item({ id: '10', name: 'Pan rallado', locationName: 'Despensa', expiresIn: null, addedAgo: 20 }),
  item({ id: '11', name: 'Atún en lata', locationName: 'Despensa', storeName: 'Eroski', status: 'draft', expiresIn: null, addedAgo: 0 }),
];

export const MOCK_STOCK: MockStockItem[] = USE_MOCKS ? SAMPLE_STOCK : [];

export const MOCK_PENDING = USE_MOCKS ? { drafts: 4, withoutExpiry: 6 } : { drafts: 0, withoutExpiry: 0 };
