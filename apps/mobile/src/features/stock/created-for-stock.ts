import type { DraftProduct } from './use-stock-draft';

// Productos creados desde "Añadir al inventario" (con "Crear producto") que todavía no han vuelto a esa
// pantalla. Al volver, cada uno entra como card lista para retocar, sin tener que buscarlo otra vez.
let pending: DraftProduct[] = [];

export function handOverCreated(product: DraftProduct) {
  pending = [...pending, product];
}

export function takeCreated(): DraftProduct[] {
  const taken = pending;
  pending = [];
  return taken;
}
