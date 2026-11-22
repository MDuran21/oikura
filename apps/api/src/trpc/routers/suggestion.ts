import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, eq, isNotNull, product, store } from '@oikura/db'
import { householdProcedure, router } from '../init'

// Ciclo de vida de una sugerencia: se acaba o se tira lo último que quedaba y pasa a
// sugerencias (`suggestedAt`). Se queda ahí hasta que la apuntas en una lista o la descartas.

export const suggestionRouter = router({
  // Con `storeId` solo salen las de esa cesta (la lista de un súper); sin él, todas (Home).
  list: householdProcedure
    .input(z.object({ storeId: z.string().uuid().optional() }).optional())
    .query(({ ctx, input }) =>
    ctx.db
      .select({
        id: product.id,
        name: product.name,
        emoji: product.emoji,
        storeId: product.storeId,
        storeName: store.name,
      })
      .from(product)
      .innerJoin(store, eq(store.id, product.storeId))
      .where(
        and(
          eq(product.householdId, ctx.household.id),
          input?.storeId ? eq(product.storeId, input.storeId) : undefined,
          isNotNull(product.suggestedAt),
        ),
      )
      .orderBy(asc(product.suggestedAt))
      .limit(20),
  ),

  // "No lo quiero": sale de sugerencias. Volverá solo cuando se acabe de nuevo.
  dismiss: householdProcedure
    .input(z.object({ productId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db
        .update(product)
        .set({ suggestedAt: null })
        .where(and(eq(product.id, input.productId), eq(product.householdId, ctx.household.id)))
        .returning({ id: product.id })
      if (updated.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }
    }),
})
