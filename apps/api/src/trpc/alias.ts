import { eq, listItem, productAlias } from '@oikura/db'
import { normalizeName } from './normalize'
import type { Tx } from './purchase-state'

// Recuerda cómo sale este producto en los tickets de la cesta, para reconocerlo la próxima vez.
// Si esa forma ya apuntaba a otro producto (se aprendió mal), se corrige con lo que has elegido ahora.
export async function learnAlias(tx: Tx, storeId: string, productId: string, productName: string, rawName: string) {
  const normalized = normalizeName(rawName)
  if (normalized.length === 0 || normalized === normalizeName(productName)) return
  await tx
    .insert(productAlias)
    .values({ productId, storeId, name: rawName, normalizedName: normalized })
    .onConflictDoUpdate({
      target: [productAlias.storeId, productAlias.normalizedName],
      set: { productId, name: rawName },
    })
}

// Una línea que vino del ticket sin producto acaba de tener uno (creado o asociado): lo que ponía el
// ticket pasa a ser su alias, y la línea deja de guardarlo.
export async function learnLineAliases(tx: Tx, lineId: string, productId: string, productName: string) {
  const [row] = await tx
    .select({ storeId: listItem.storeId, names: listItem.ticketNames })
    .from(listItem)
    .where(eq(listItem.id, lineId))
    .limit(1)
  if (!row || row.names.length === 0) return
  for (const name of row.names) await learnAlias(tx, row.storeId, productId, productName, name)
  await tx.update(listItem).set({ ticketNames: [] }).where(eq(listItem.id, lineId))
}
