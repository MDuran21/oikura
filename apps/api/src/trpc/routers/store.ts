import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, count, eq, inArray, ne, product, sql, stockItem, store } from '@oikura/db'
import { householdProcedure, router } from '../init'
import { matchesAll, searchable, searchTokens } from '../search'
import { MAX_OPEN_PURCHASES, openPurchaseCount } from '../purchase-state'

export const storeRouter = router({
  // Cestas del hogar con cuántos productos tienen y cuántos están pendientes en su lista.
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        id: store.id,
        name: store.name,
        products: count(product.id),
        shopping: sql<boolean>`${store.shoppingStartedAt} is not null`,
        // Líneas apuntadas todavía por comprar, las que ya van en el carro y las compradas
        // que aún no se han ordenado.
        pending: sql<number>`(
          select count(*)::int from list_item li
          where li.store_id = ${store.id} and li.purchased_at is null
        )`,
        inCart: sql<number>`(
          select count(*)::int from list_item li
          where li.store_id = ${store.id} and li.purchased_at is null and li.in_cart
        )`,
        drafts: sql<number>`(
          select count(*)::int from list_item li
          where li.store_id = ${store.id} and li.purchased_at is not null and li.sorted_at is null
        )`,
        // Compras terminadas que siguen abiertas (por ordenar o por cerrar).
        purchases: sql<number>`(
          select count(*)::int from purchase p
          where p.store_id = ${store.id} and p.closed_at is null
        )`,
      })
      .from(store)
      .leftJoin(product, eq(product.storeId, store.id))
      .where(eq(store.householdId, ctx.household.id))
      .groupBy(store.id)
      .orderBy(asc(store.name)),
  ),

  // Búsqueda paginada de cestas por letras del nombre: cada palabra escrita tiene que aparecer.
  search: householdProcedure
    .input(
      z.object({
        query: z.string().max(80).default(''),
        limit: z.number().int().min(1).max(50).default(20),
        cursor: z.number().int().min(0).nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const offset = input.cursor ?? 0
      const tokens = searchTokens(input.query)
      const prefix = tokens.join(' ')

      const rows = await ctx.db
        .select({ id: store.id, name: store.name, products: count(product.id) })
        .from(store)
        .leftJoin(product, eq(product.storeId, store.id))
        .where(and(eq(store.householdId, ctx.household.id), ...matchesAll(store.name, tokens)))
        .groupBy(store.id)
        .orderBy(
          ...(prefix ? [sql`(${searchable(store.name)} like ${`${prefix}%`}) desc`] : []),
          asc(store.name),
          asc(store.id),
        )
        .limit(input.limit + 1)
        .offset(offset)

      const hasMore = rows.length > input.limit
      return {
        items: hasMore ? rows.slice(0, input.limit) : rows,
        nextCursor: hasMore ? offset + input.limit : null,
      }
    }),

  // Una cesta con cuántos moldes tiene (para la página de detalle).
  get: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .select({
          id: store.id,
          name: store.name,
          productCount: count(product.id),
          shopping: sql<boolean>`${store.shoppingStartedAt} is not null`,
        })
        .from(store)
        .leftJoin(product, eq(product.storeId, store.id))
        .where(and(eq(store.id, input.id), eq(store.householdId, ctx.household.id)))
        .groupBy(store.id)
      if (!row) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }
      // Compras abiertas de la cesta y cuántas puede tener a la vez.
      return { ...row, purchases: await openPurchaseCount(ctx.db, row.id), maxPurchases: MAX_OPEN_PURCHASES }
    }),

  // Borra la cesta con todo lo que contiene: su stock, sus moldes (y sus alias,
  // que caen en cascada) y la propia cesta. Todo en una transacción.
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

      await ctx.db.transaction(async (tx) => {
        const products = await tx
          .select({ id: product.id })
          .from(product)
          .where(eq(product.storeId, input.id))
        const productIds = products.map((p) => p.id)

        if (productIds.length > 0) {
          await tx.delete(stockItem).where(inArray(stockItem.productId, productIds))
          await tx.delete(product).where(eq(product.storeId, input.id))
        }
        await tx.delete(store).where(eq(store.id, input.id))
      })

      return { id: input.id }
    }),

  rename: householdProcedure
    .input(z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(40) }))
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.id, input.id), eq(store.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }

      const [clash] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(
          and(eq(store.householdId, ctx.household.id), eq(store.name, input.name), ne(store.id, input.id)),
        )
        .limit(1)
      if (clash) {
        throw new TRPCError({ code: 'CONFLICT', message: 'STORE_ALREADY_EXISTS' })
      }

      await ctx.db.update(store).set({ name: input.name }).where(eq(store.id, input.id))
      return { id: input.id, name: input.name }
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

      return { ...created, products: 0, shopping: false, pending: 0, inCart: 0, drafts: 0, purchases: 0 }
    }),
})
