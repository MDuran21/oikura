import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, eq, inArray, location, product, stockItem, store } from '@oikura/db'
import { householdProcedure, router } from '../init'

export const stockRouter = router({
  // Lo que hay en casa: stock en borrador, activo o abierto (lo consumido o caducado no sale).
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        id: stockItem.id,
        name: product.name,
        emoji: product.emoji,
        category: product.category,
        quantity: stockItem.quantity,
        state: stockItem.state,
        expiresOn: stockItem.expiresOn,
        createdAt: stockItem.createdAt,
        locationName: location.name,
        storeName: store.name,
      })
      .from(stockItem)
      .innerJoin(product, eq(product.id, stockItem.productId))
      .innerJoin(store, eq(store.id, product.storeId))
      .leftJoin(location, eq(location.id, stockItem.locationId))
      .where(
        and(
          eq(stockItem.householdId, ctx.household.id),
          inArray(stockItem.state, ['draft', 'active', 'opened']),
        ),
      ),
  ),

  // Guarda en casa lo que has elegido de tus productos. Cada fila es una tanda de unidades con
  // su ubicación y su caducidad, así un mismo producto puede entrar con fechas distintas.
  // Si un producto aún no tenía ubicación habitual, la que eliges pasa a serlo.
  create: householdProcedure
    .input(
      z.object({
        items: z
          .array(
            z.object({
              productId: z.string().uuid(),
              locationId: z.string().uuid(),
              quantity: z.number().int().min(1).max(99),
              expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            }),
          )
          .min(1)
          .max(200),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const productIds = [...new Set(input.items.map((i) => i.productId))]
      const locationIds = [...new Set(input.items.map((i) => i.locationId))]

      const [products, places] = await Promise.all([
        ctx.db
          .select({
            id: product.id,
            category: product.category,
            defaultLocationId: product.defaultLocationId,
          })
          .from(product)
          .where(and(inArray(product.id, productIds), eq(product.householdId, ctx.household.id))),
        ctx.db
          .select({ id: location.id })
          .from(location)
          .where(and(inArray(location.id, locationIds), eq(location.householdId, ctx.household.id))),
      ])
      if (products.length !== productIds.length) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }
      if (places.length !== locationIds.length) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'LOCATION_NOT_FOUND' })
      }
      const byId = new Map(products.map((p) => [p.id, p]))

      const purchasedAt = new Date()
      await ctx.db.transaction(async (tx) => {
        await tx.insert(stockItem).values(
          input.items.map((item) => ({
            householdId: ctx.household.id,
            productId: item.productId,
            locationId: item.locationId,
            state: 'active' as const,
            quantity: item.quantity,
            // Lo no comestible no caduca.
            expiresOn: byId.get(item.productId)?.category === 'food' ? (item.expiresOn ?? null) : null,
            purchasedAt,
          })),
        )

        for (const p of products) {
          if (p.defaultLocationId) continue
          const first = input.items.find((i) => i.productId === p.id)
          if (first) {
            await tx.update(product).set({ defaultLocationId: first.locationId }).where(eq(product.id, p.id))
          }
        }

        // Al volver a tenerlo en casa deja de estar descartado: si se acaba, vuelve a sugerirse.
        await tx
          .update(product)
          .set({ suggestionDismissedAt: null })
          .where(inArray(product.id, productIds))
      })

      return { saved: input.items.length }
    }),
})
