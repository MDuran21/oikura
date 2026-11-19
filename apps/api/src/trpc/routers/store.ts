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
