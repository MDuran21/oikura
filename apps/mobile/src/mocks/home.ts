// DATOS DE PRUEBA. Se borra este archivo cuando la pantalla use tRPC.
// La forma imita a `stock_item` para que el cambio sea solo de dónde salen los datos.

export type MockStockItem = {
  id: string;
  name: string;
  locationName: string;
  status: 'active' | 'opened';
  expiresAt: Date | null;
  frozenAt: Date | null;
};

const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

export const MOCK_STOCK: MockStockItem[] = [
  { id: '1', name: 'Yogures naturales', locationName: 'Nevera', status: 'active', expiresAt: daysFromNow(-2), frozenAt: null },
  { id: '2', name: 'Jamón york', locationName: 'Nevera', status: 'opened', expiresAt: daysFromNow(-1), frozenAt: null },
  { id: '3', name: 'Leche entera', locationName: 'Nevera', status: 'opened', expiresAt: daysFromNow(1), frozenAt: null },
  { id: '4', name: 'Pechuga de pollo', locationName: 'Nevera', status: 'active', expiresAt: daysFromNow(2), frozenAt: null },
  { id: '5', name: 'Queso fresco', locationName: 'Nevera', status: 'opened', expiresAt: daysFromNow(4), frozenAt: null },
  { id: '6', name: 'Huevos', locationName: 'Nevera', status: 'active', expiresAt: daysFromNow(6), frozenAt: null },
  { id: '7', name: 'Pan de molde', locationName: 'Despensa', status: 'active', expiresAt: daysFromNow(9), frozenAt: null },
  { id: '8', name: 'Tomate frito', locationName: 'Despensa', status: 'active', expiresAt: daysFromNow(60), frozenAt: null },
  { id: '9', name: 'Guisantes', locationName: 'Congelador', status: 'active', expiresAt: null, frozenAt: daysFromNow(-90) },
  { id: '10', name: 'Pan rallado', locationName: 'Despensa', status: 'active', expiresAt: null, frozenAt: null },
];

export const MOCK_PENDING = { drafts: 4, withoutExpiry: 6 };
