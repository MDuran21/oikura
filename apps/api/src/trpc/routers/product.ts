import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import {
  and,
  asc,
  count,
  eq,
  inArray,
  isNotNull,
  isNull,
  listItem,
  location,
  ne,
  notInArray,
  product,
  sql,
  stockItem,
  store,
} from '@oikura/db'
import { parseProductVoice } from '../../ai/parse-product-voice'
import { cleanEmoji, suggestEmojis } from '../../ai/suggest-emoji'
import { householdProcedure, router } from '../init'
import { isSameName, matchesAll, searchable, searchTokens } from '../search'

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

  // Búsqueda paginada de productos. Filtra y ordena en el servidor y devuelve una página cada vez,
  // para no descargar el catálogo entero en el móvil. Cada palabra escrita tiene que aparecer en el
  // nombre ("leche ent" encuentra "Leche entera"); primero las sugerencias (si se pide), luego lo que
  // empieza por lo escrito y después por orden alfabético.
  search: householdProcedure
    .input(
      z.object({
        query: z.string().max(80).default(''),
        storeId: z.string().uuid().optional(),
        // Fuera los que ya están apuntados (y sin comprar) en la lista de esa cesta.
        excludeOnList: z.boolean().optional(),
        // Los que ya están en la lista salen los últimos (siguen saliendo, marcados con `onList`).
        onListLast: z.boolean().optional(),
        excludeIds: z.array(z.string().uuid()).max(100).optional(),
        suggestedFirst: z.boolean().optional(),
        category: z.enum(['food', 'non_food']).optional(),
        // true: solo los que tienen esa duración puesta; false: solo los que no.
        hasShelfLife: z.boolean().optional(),
        hasOpenedShelfLife: z.boolean().optional(),
        limit: z.number().int().min(1).max(50).default(20),
        // Posición de la página (offset). La pone sola la paginación infinita.
        cursor: z.number().int().min(0).nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const offset = input.cursor ?? 0
      const tokens = searchTokens(input.query)
      const prefix = tokens.join(' ')
      // Apuntado en la lista de su cesta y aún sin comprar.
      const onListSql = sql<boolean>`exists (select 1 from ${listItem} where ${listItem.productId} = ${product.id} and ${listItem.purchasedAt} is null)`

      const rows = await ctx.db
        .select({
          id: product.id,
          name: product.name,
          emoji: product.emoji,
          storeId: product.storeId,
          storeName: store.name,
          category: product.category,
          defaultLocationId: product.defaultLocationId,
          shelfLifeDays: product.shelfLifeDays,
          openedShelfLifeDays: product.openedShelfLifeDays,
          suggested: sql<boolean>`${product.suggestedAt} is not null`,
          onList: onListSql,
          // Unidades que hay ahora en el inventario (sin contar lo ya consumido).
          stockQuantity: sql<number>`coalesce((select sum(${stockItem.quantity}) from ${stockItem} where ${stockItem.productId} = ${product.id} and ${stockItem.state} <> 'consumed'), 0)::int`,
          // Ya se sabe cómo sale en el ticket de su súper (tiene algún alias guardado).
          linked: sql<boolean>`exists (select 1 from product_alias pa where pa.product_id = ${product.id})`,
        })
        .from(product)
        .innerJoin(store, eq(store.id, product.storeId))
        .where(
          and(
            eq(product.householdId, ctx.household.id),
            input.storeId ? eq(product.storeId, input.storeId) : undefined,
            ...matchesAll(product.name, tokens),
            input.category ? eq(product.category, input.category) : undefined,
            input.hasShelfLife === undefined
              ? undefined
              : input.hasShelfLife
                ? isNotNull(product.shelfLifeDays)
                : isNull(product.shelfLifeDays),
            input.hasOpenedShelfLife === undefined
              ? undefined
              : input.hasOpenedShelfLife
                ? isNotNull(product.openedShelfLifeDays)
                : isNull(product.openedShelfLifeDays),
            input.excludeIds && input.excludeIds.length > 0 ? notInArray(product.id, input.excludeIds) : undefined,
            input.excludeOnList
              ? sql`not exists (select 1 from ${listItem} where ${listItem.productId} = ${product.id} and ${listItem.purchasedAt} is null)`
              : undefined,
          ),
        )
        .orderBy(
          ...(input.suggestedFirst ? [sql`(${product.suggestedAt} is null)`] : []),
          ...(input.onListLast ? [sql`(${onListSql})`] : []),
          ...(prefix ? [sql`(${searchable(product.name)} like ${`${prefix}%`}) desc`] : []),
          asc(product.name),
          asc(product.id),
        )
        // Uno de más para saber si hay otra página sin contar todo.
        .limit(input.limit + 1)
        .offset(offset)

      const hasMore = rows.length > input.limit
      return {
        items: hasMore ? rows.slice(0, input.limit) : rows,
        nextCursor: hasMore ? offset + input.limit : null,
      }
    }),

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
        .where(and(eq(product.storeId, input.storeId), isSameName(product.name, input.name)))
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

  // Un producto con sus datos completos, para su pantalla de detalle. Aparte de la lista a propósito:
  // la lista solo trae lo mínimo y esto se pide únicamente al abrir el producto.
  // `stockCount` son las tandas que hay ahora en el inventario (las que se borrarían con él).
  get: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({
          id: product.id,
          name: product.name,
          emoji: product.emoji,
          category: product.category,
          storeId: product.storeId,
          storeName: store.name,
          defaultLocationId: product.defaultLocationId,
          shelfLifeDays: product.shelfLifeDays,
          openedShelfLifeDays: product.openedShelfLifeDays,
        })
        .from(product)
        .innerJoin(store, eq(store.id, product.storeId))
        .where(and(eq(product.id, input.id), eq(product.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }

      const [stock] = await ctx.db
        .select({ stockCount: count() })
        .from(stockItem)
        .where(and(eq(stockItem.productId, own.id), ne(stockItem.state, 'consumed')))

      return { ...own, stockCount: stock?.stockCount ?? 0 }
    }),

  // Edita un producto. La comestibilidad no se cambia (cambiaría lo que puede tener); lo demás sí.
  // Los cambios solo afectan a lo que se cree a partir de ahora: el stock que ya hay no se toca.
  update: householdProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(80),
        defaultLocationId: z.string().uuid(),
        emoji: z.string().max(16).nullable(),
        shelfLifeDays: z.number().int().min(1).max(3650).nullable(),
        openedShelfLifeDays: z.number().int().min(1).max(3650).nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const householdId = ctx.household.id

      const [own] = await ctx.db
        .select({ id: product.id, storeId: product.storeId, category: product.category })
        .from(product)
        .where(and(eq(product.id, input.id), eq(product.householdId, householdId)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }

      const [ownLocation] = await ctx.db
        .select({ id: location.id })
        .from(location)
        .where(and(eq(location.id, input.defaultLocationId), eq(location.householdId, householdId)))
        .limit(1)
      if (!ownLocation) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_OR_LOCATION_NOT_FOUND' })
      }

      const [duplicate] = await ctx.db
        .select({ id: product.id })
        .from(product)
        .where(and(eq(product.storeId, own.storeId), isSameName(product.name, input.name), ne(product.id, own.id)))
        .limit(1)
      if (duplicate) {
        throw new TRPCError({ code: 'CONFLICT', message: 'PRODUCT_ALREADY_EXISTS' })
      }

      const food = own.category === 'food'
      await ctx.db
        .update(product)
        .set({
          name: input.name,
          defaultLocationId: input.defaultLocationId,
          emoji: cleanEmoji(input.emoji),
          shelfLifeDays: food ? input.shelfLifeDays : null,
          openedShelfLifeDays: food ? input.openedShelfLifeDays : null,
        })
        .where(eq(product.id, own.id))

      return { id: own.id }
    }),

  // Elimina un producto y, con él, todo su stock (irreversible). Los alias se borran en cascada y
  // las líneas de listas que apuntaban a él se quedan como texto sin asociar.
  delete: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: product.id })
        .from(product)
        .where(and(eq(product.id, input.id), eq(product.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }

      await ctx.db.transaction(async (tx) => {
        await tx.delete(stockItem).where(inArray(stockItem.productId, [own.id]))
        await tx.delete(product).where(eq(product.id, own.id))
      })

      return { id: own.id }
    }),
})
