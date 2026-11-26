import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, count, desc, eq, inArray, isNull, listItem, purchase, sql, store, ticket } from '@oikura/db'
import { householdProcedure, router } from '../init'
import { ownPurchase } from '../purchase-state'

// Lo que se enseña de una compra: de qué cesta es, cuándo se hizo, cuánto le queda por ordenar
// y en qué está su ticket (null si no tiene).
const summary = {
  id: purchase.id,
  storeId: purchase.storeId,
  storeName: store.name,
  finishedAt: purchase.finishedAt,
  closedAt: purchase.closedAt,
  toSort: sql<number>`(
    select count(*)::int from list_item li
    where li.purchase_id = ${purchase.id} and li.sorted_at is null
  )`,
  ticketStatus: sql<'reading' | 'review' | 'applied' | null>`(
    select t.status from ticket t
    where t.purchase_id = ${purchase.id} and t.status <> 'discarded'
    limit 1
  )`,
}

export const purchaseRouter = router({
  // Compras abiertas del hogar, de la más reciente a la más antigua.
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select(summary)
      .from(purchase)
      .innerJoin(store, eq(store.id, purchase.storeId))
      .where(and(eq(purchase.householdId, ctx.household.id), isNull(purchase.closedAt)))
      .orderBy(desc(purchase.finishedAt)),
  ),

  // Una compra, abierta o cerrada (para saber si alguien la cerró mientras la tenías abierta).
  get: householdProcedure.input(z.object({ id: z.string().uuid() })).query(async ({ ctx, input }) => {
    const [row] = await ctx.db
      .select(summary)
      .from(purchase)
      .innerJoin(store, eq(store.id, purchase.storeId))
      .where(and(eq(purchase.id, input.id), eq(purchase.householdId, ctx.household.id)))
      .limit(1)
    if (!row) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'PURCHASE_NOT_FOUND' })
    }
    return row
  }),

  // Cierra a mano una compra ya ordenada (sin ticket, o sin querer usar el que se empezó a leer).
  // Con algo aún por ordenar no se puede: eso se ordena o se ignora antes.
  close: householdProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    const own = await ownPurchase(ctx, input.id)
    if (own.closedAt) return { closed: true }

    return ctx.db.transaction(async (tx) => {
      const [left] = await tx
        .select({ n: count() })
        .from(listItem)
        .where(and(eq(listItem.purchaseId, input.id), isNull(listItem.sortedAt)))
      if ((left?.n ?? 0) > 0) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'PURCHASE_NOT_DONE' })
      }
      // Un ticket a medias de esta compra ya no sirve para nada.
      await tx
        .update(ticket)
        .set({ status: 'discarded', job: null, jobStartedAt: null })
        .where(and(eq(ticket.purchaseId, input.id), inArray(ticket.status, ['reading', 'review'])))
      await tx
        .update(purchase)
        .set({ closedAt: new Date() })
        .where(and(eq(purchase.id, input.id), isNull(purchase.closedAt)))
      return { closed: true }
    })
  }),
})



