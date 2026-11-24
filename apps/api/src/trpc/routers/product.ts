import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, eq, location, product, store } from '@oikura/db'
import { parseProductVoice } from '../../ai/parse-product-voice'
import { cleanEmoji, suggestEmojis } from '../../ai/suggest-emoji'
import { householdProcedure, router } from '../init'

export const productRouter = router({
  list: householdProcedure
    .input(z.object({ storeId: z.string().uuid().optional() }).optional())
    .query(({ ctx, input }) =>
      ctx.db
        .select({
          id: product.id,
          name: product.name,
          emoji: product.emoji,
          status: product.status,
          storeId: product.storeId,
          defaultLocationId: product.defaultLocationId,
          category: product.category,
          shelfLifeDays: product.shelfLifeDays,
          openedShelfLifeDays: product.openedShelfLifeDays,
          storeName: store.name,
        })
        .from(product)
        .innerJoin(store, eq(store.id, product.storeId))
        .where(
          and(
            eq(product.householdId, ctx.household.id),
            input?.storeId ? eq(product.storeId, input.storeId) : undefined,
          ),
        )
        .orderBy(asc(product.name)),
    ),

  // Convierte un dictado (ya transcrito) en los datos de un producto para rellenar el formulario.
  // No crea nada: la app lo muestra y el usuario revisa y guarda.
  parseVoice: householdProcedure
    .input(z.object({ text: z.string().trim().min(1).max(400) }))
    .mutation(async ({ ctx, input }) => {
      const locations = await ctx.db
        .select({ id: location.id, name: location.name })
        .from(location)
        .where(eq(location.householdId, ctx.household.id))

      const parsed = await parseProductVoice(
        input.text,
        locations.map((l) => l.name),
      )

      const wanted = parsed.location?.toLowerCase()
      const matched = wanted ? locations.find((l) => l.name.toLowerCase() === wanted) : undefined

      return {
        name: parsed.name,
        locationId: matched?.id ?? null,
        shelfLifeDays: parsed.shelfLifeDays,
        openedShelfLifeDays: parsed.openedShelfLifeDays,
        category: parsed.category,
        emoji: cleanEmoji(parsed.emoji),
      }
    }),

  // Rellena el emoji de un producto que no lo tiene, con la propuesta de la IA.
  // Lo llama la app justo después de crear, para que crear no espere a la IA.
  fillEmoji: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: product.id, name: product.name, emoji: product.emoji })
        .from(product)
        .where(and(eq(product.id, input.id), eq(product.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }
      if (own.emoji) return { emoji: own.emoji }

      const [emoji] = await suggestEmojis([own.name])
      console.log('[fillEmoji]', own.name, '->', JSON.stringify(emoji))
      if (!emoji) return { emoji: null }

      await ctx.db.update(product).set({ emoji }).where(eq(product.id, own.id))
      return { emoji }
    }),

  // Molde manual y completo: nombre + cesta + ubicación por defecto.
  create: householdProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(80),
        storeId: z.string().uuid(),
        defaultLocationId: z.string().uuid(),
        category: z.enum(['food', 'non_food']),
        emoji: z.string().max(16).optional(),
        shelfLifeDays: z.number().int().min(1).max(3650).optional(),
        openedShelfLifeDays: z.number().int().min(1).max(3650).optional(),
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

      // Emoji opcional: solo el elegido a mano. Si no hay, la app pide la propuesta de la IA después (fillEmoji).
      const emoji = cleanEmoji(input.emoji)

      const [created] = await ctx.db
        .insert(product)
        .values({
          householdId,
          storeId: input.storeId,
          defaultLocationId: input.defaultLocationId,
          name: input.name,
          emoji,
          category: input.category,
          // Lo no comestible no caduca: sin duraciones, y con nivel de existencias (lo exige la tabla).
          level: input.category === 'non_food' ? 'ok' : undefined,
          shelfLifeDays: input.category === 'food' ? input.shelfLifeDays : undefined,
          openedShelfLifeDays: input.category === 'food' ? input.openedShelfLifeDays : undefined,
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
