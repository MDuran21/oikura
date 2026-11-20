import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, count, eq, product, store } from '@oikura/db'
import { householdProcedure, router } from '../init'

export const storeRouter = router({
  // Cestas del hogar con cuántos productos tienen pendientes en su lista.
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select({ id: store.id, name: store.name, pending: count(product.id) })
      .from(store)
      .leftJoin(product, and(eq(product.storeId, store.id), eq(product.onList, true)))
      .where(eq(store.householdId, ctx.household.id))
      .groupBy(store.id)
      .orderBy(asc(store.name)),
  ),

  // Una cesta con cuántos moldes tiene (para la página de detalle).
  get: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .select({ id: store.id, name: store.name, productCount: count(product.id) })
        .from(store)
        .leftJoin(product, eq(product.storeId, store.id))
        .where(and(eq(store.id, input.id), eq(store.householdId, ctx.household.id)))
        .groupBy(store.id)
      if (!row) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }
      return row
    }),

  // Solo se puede borrar una cesta sin moldes. Mover moldes a otra cesta
  // se resolverá cuando exista esa gestión.
  delete: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.id, input.id), eq(store.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }

      const [used] = await ctx.db
        .select({ id: product.id })
        .from(product)
        .where(eq(product.storeId, input.id))
        .limit(1)
      if (used) {
        throw new TRPCError({ code: 'CONFLICT', message: 'STORE_NOT_EMPTY' })
      }

      await ctx.db.delete(store).where(eq(store.id, input.id))
      return { id: input.id }
    }),

  create: householdProcedure
    .input(z.object({ name: z.string().trim().min(1).max(40) }))
    .mutation(async ({ ctx, input }) => {
      const [existing] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.householdId, ctx.household.id), eq(store.name, input.name)))
        .limit(1)
      if (existing) {
        throw new TRPCError({ code: 'CONFLICT', message: 'STORE_ALREADY_EXISTS' })
      }

      const [created] = await ctx.db
        .insert(store)
        .values({ householdId: ctx.household.id, name: input.name })
        .returning({ id: store.id, name: store.name })
      if (!created) {
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' })
      }

      return { ...created, pending: 0 }
    }),
})
