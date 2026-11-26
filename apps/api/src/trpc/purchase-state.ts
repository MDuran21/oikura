import { TRPCError } from '@trpc/server'
import { and, count, eq, isNull, listItem, ne, purchase, ticket } from '@oikura/db'
import type { AppContext } from './context'

export type Tx = Parameters<Parameters<AppContext['db']['transaction']>[0]>[0]
type Ctx = AppContext & { household: { id: string } }

// Compras abiertas (terminadas y sin cerrar) que puede tener a la vez una cesta. Con las que haya
// hay que gestionar al menos una antes de empezar otra compra.
export const MAX_OPEN_PURCHASES = 3

export async function openPurchaseCount(db: Pick<AppContext['db'], 'select'>, storeId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(purchase)
    .where(and(eq(purchase.storeId, storeId), isNull(purchase.closedAt)))
  return row?.n ?? 0
}

// Una compra del hogar. Con `open`, además tiene que seguir abierta.
export async function ownPurchase(ctx: Ctx, id: string, options: { open?: boolean } = {}) {
  const [row] = await ctx.db
    .select({
      id: purchase.id,
      storeId: purchase.storeId,
      finishedAt: purchase.finishedAt,
      closedAt: purchase.closedAt,
    })
    .from(purchase)
    .where(and(eq(purchase.id, id), eq(purchase.householdId, ctx.household.id)))
    .limit(1)
  if (!row) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'PURCHASE_NOT_FOUND' })
  }
  if (options.open && row.closedAt) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'PURCHASE_CLOSED' })
  }
  return row
}

// Cierra la compra si ya no le queda nada por hacer: todo ordenado y su ticket aplicado. Sin ticket
// no se cierra sola (puede que aún quieras subirlo para comprobarla): se cierra a mano.
export async function closeIfDone(tx: Tx, purchaseId: string): Promise<boolean> {
  const [left] = await tx
    .select({ n: count() })
    .from(listItem)
    .where(and(eq(listItem.purchaseId, purchaseId), isNull(listItem.sortedAt)))
  if ((left?.n ?? 0) > 0) return false

  const [live] = await tx
    .select({ status: ticket.status })
    .from(ticket)
    .where(and(eq(ticket.purchaseId, purchaseId), ne(ticket.status, 'discarded')))
    .limit(1)
  if (live?.status !== 'applied') return false

  await tx
    .update(purchase)
    .set({ closedAt: new Date() })
    .where(and(eq(purchase.id, purchaseId), isNull(purchase.closedAt)))
  return true
}
