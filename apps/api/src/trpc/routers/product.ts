import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, eq, location, product, store } from '@oikura/db'
import { householdProcedure, router } from '../init'

export const productRouter = router({
  list: householdProcedure
    .input(z.object({ storeId: z.string().uuid().optional() }).optional())
    .query(({ ctx, input }) =>
      ctx.db
        .select({
          id: product.id,
          name: product.name,
          status: product.status,
          storeId: product.storeId,
          defaultLocationId: product.defaultLocationId,
        })
        .from(product)
        .where(
          and(
            eq(product.householdId, ctx.household.id),
            input?.storeId ? eq(product.storeId, input.storeId) : undefined,
          ),
        )
        .orderBy(asc(product.name)),
    ),

  // Molde manual y completo: nombre + cesta + ubicación por defecto.
  create: householdProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(80),
        storeId: z.string().uuid(),
        defaultLocationId: z.string().uuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const householdId = ctx.household.id

      const [ownStore] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.id, input.storeId), eq(store.householdId, householdId)))
        .limit(1)
      const [ownLocation] = await ctx.db
        .select({ id: location.id })
        .from(location)
        .where(and(eq(location.id, input.defaultLocationId), eq(location.householdId, householdId)))
        .limit(1)
      if (!ownStore || !ownLocation) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_OR_LOCATION_NOT_FOUND' })
      }

      const [existing] = await ctx.db
        .select({ id: product.id })
        .from(product)
        .where(and(eq(product.storeId, input.storeId), eq(product.name, input.name)))
        .limit(1)
      if (existing) {
        throw new TRPCError({ code: 'CONFLICT', message: 'PRODUCT_ALREADY_EXISTS' })
      }

      const [created] = await ctx.db
        .insert(product)
        .values({
          householdId,
          storeId: input.storeId,
          defaultLocationId: input.defaultLocationId,
          name: input.name,
          status: 'confirmed',
          origin: 'manual',
        })
        .returning({ id: product.id, name: product.name })
      if (!created) {
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' })
      }

      return created
    }),
})
