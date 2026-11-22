import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, eq, isNull, product, sql, store } from '@oikura/db'
import { householdProcedure, router } from '../init'

// Un producto se sugiere cuando no queda nada de él en casa: ni activo, ni abierto, ni
// pendiente de ordenar. Lo que ya está apuntado en una lista no se sugiere, y lo descartado
// tampoco hasta que se vuelva a reponer.
const noStockLeft = sql`not exists (
  select 1 from stock_item si
  where si.product_id = ${product.id} and si.state in ('draft', 'active', 'opened')
)`

const notOnAnyList = sql`not exists (
  select 1 from list_item li
  where li.product_id = ${product.id} and li.purchased_at is null
)`

// Lo que ya has tenido en casa alguna vez es mejor sugerencia que un producto que nunca compraste.
const everStocked = sql<boolean>`exists (select 1 from stock_item si where si.product_id = ${product.id})`

export const suggestionRouter = router({
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        id: product.id,
        name: product.name,
        emoji: product.emoji,
        storeId: product.storeId,
        storeName: store.name,
        everStocked,
      })
      .from(product)
      .innerJoin(store, eq(store.id, product.storeId))
      .where(
        and(
          eq(product.householdId, ctx.household.id),
          isNull(product.suggestionDismissedAt),
          noStockLeft,
          notOnAnyList,
        ),
      )
      .orderBy(sql`${everStocked} desc`, asc(product.name))
      .limit(20),
  ),

  // "No lo quiero": deja de sugerirse hasta que vuelvas a tenerlo y se te acabe otra vez.
  dismiss: householdProcedure
    .input(z.object({ productId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db
        .update(product)
        .set({ suggestionDismissedAt: new Date() })
        .where(and(eq(product.id, input.productId), eq(product.householdId, ctx.household.id)))
        .returning({ id: product.id })
      if (updated.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }
    }),
})
