import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, desc, eq, inArray, isNotNull, isNull, location, or, product, sql, stockItem, store } from '@oikura/db'
import { matchesAll, searchTokens } from '../search'
import type { AppContext } from '../context'
import { householdProcedure, router } from '../init'


// "Caduca pronto" mira como mucho estos días por delante (igual que la app).
const UPCOMING_WINDOW_DAYS = 14
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

// Orden por caducidad: con fecha primero (lo más urgente arriba), luego congelados, luego sin fecha.
const expiryBucket = sql<number>`case when ${stockItem.frozenAt} is not null then 1 when ${stockItem.expiresOn} is not null then 0 else 2 end`
const expiryKey = sql<string>`coalesce(${stockItem.expiresOn}, '9999-12-31'::date)::text`
// Como texto para no perder los microsegundos al pasarla por el cursor.
const createdKey = sql<string>`${stockItem.createdAt}::text`

// El cursor son los valores de orden de la última fila de la página, en JSON.
const cursorSchema = z.array(z.union([z.string(), z.number()])).max(4)
function readCursor(raw: string | null | undefined) {
  if (!raw) return null
  try {
    const parsed = cursorSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export const stockRouter = router({
  // Lo que hay en casa: stock en borrador, activo o abierto (lo consumido o caducado no sale).
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        id: stockItem.id,
        name: product.name,
        emoji: product.emoji,
        category: product.category,
        openedShelfLifeDays: product.openedShelfLifeDays,
        quantity: stockItem.quantity,
        state: stockItem.state,
        frozenAt: stockItem.frozenAt,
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

  // Inventario paginado: búsqueda, filtros y orden se hacen aquí, y el móvil pide página a página.
  // Paginación por cursor (los valores de orden de la última fila), no por posición: si consumes o
  // tiras algo mientras haces scroll, la página siguiente no se salta ni repite nada.
  search: householdProcedure
    .input(
      z.object({
        query: z.string().max(80).default(''),
        sort: z.enum(['expiry', 'name', 'recent']).default('expiry'),
        locations: z.array(z.string().max(80)).max(50).default([]),
        stores: z.array(z.string().max(80)).max(50).default([]),
        states: z.array(z.enum(['opened', 'frozen', 'draft'])).max(3).default([]),
        expiry: z.array(z.enum(['expired', 'soon', 'later', 'noDate'])).max(4).default([]),
        // El "hoy" del móvil, para que caducado / caduca pronto sea en su zona horaria.
        today: z.string().regex(ISO_DATE),
        limit: z.number().int().min(1).max(50).default(30),
        cursor: z.string().max(400).nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const after = readCursor(input.cursor)
      const today = sql`${input.today}::date`

      // Dentro de un grupo basta con cumplir una opción; entre grupos hay que cumplirlos todos.
      const states = input.states.map((s) =>
        s === 'frozen' ? isNotNull(stockItem.frozenAt) : eq(stockItem.state, s),
      )
      const expiry = input.expiry.map((e) =>
        and(
          isNull(stockItem.frozenAt),
          e === 'noDate'
            ? isNull(stockItem.expiresOn)
            : e === 'expired'
              ? sql`${stockItem.expiresOn} < ${today}`
              : e === 'later'
                ? sql`${stockItem.expiresOn} > ${today} + ${UPCOMING_WINDOW_DAYS}::int`
                : sql`${stockItem.expiresOn} between ${today} and ${today} + ${UPCOMING_WINDOW_DAYS}::int`,
        ),
      )

      const cursorCondition = !after
        ? undefined
        : input.sort === 'expiry'
          ? sql`(${expiryBucket}, coalesce(${stockItem.expiresOn}, '9999-12-31'::date), ${product.name}, ${stockItem.id}) > (${after[0]}::int, ${after[1]}::date, ${after[2]}, ${after[3]}::uuid)`
          : input.sort === 'name'
            ? sql`(${product.name}, ${stockItem.id}) > (${after[0]}, ${after[1]}::uuid)`
            : sql`(${stockItem.createdAt}, ${stockItem.id}) < (${after[0]}::timestamp, ${after[1]}::uuid)`

      const order =
        input.sort === 'expiry'
          ? [asc(expiryBucket), sql`coalesce(${stockItem.expiresOn}, '9999-12-31'::date) asc`, asc(product.name), asc(stockItem.id)]
          : input.sort === 'name'
            ? [asc(product.name), asc(stockItem.id)]
            : [desc(stockItem.createdAt), desc(stockItem.id)]

      const rows = await ctx.db
        .select({
          id: stockItem.id,
          name: product.name,
          emoji: product.emoji,
          category: product.category,
          openedShelfLifeDays: product.openedShelfLifeDays,
          quantity: stockItem.quantity,
          state: stockItem.state,
          frozenAt: stockItem.frozenAt,
          expiresOn: stockItem.expiresOn,
          createdAt: stockItem.createdAt,
          locationName: location.name,
          storeName: store.name,
          bucket: expiryBucket,
          expiryKey,
          createdKey,
        })
        .from(stockItem)
        .innerJoin(product, eq(product.id, stockItem.productId))
        .innerJoin(store, eq(store.id, product.storeId))
        .leftJoin(location, eq(location.id, stockItem.locationId))
        .where(
          and(
            eq(stockItem.householdId, ctx.household.id),
            inArray(stockItem.state, ['draft', 'active', 'opened']),
            ...matchesAll(product.name, searchTokens(input.query)),
            input.locations.length > 0 ? inArray(location.name, input.locations) : undefined,
            input.stores.length > 0 ? inArray(store.name, input.stores) : undefined,
            states.length > 0 ? or(...states) : undefined,
            expiry.length > 0 ? or(...expiry) : undefined,
            cursorCondition,
          ),
        )
        .orderBy(...order)
        // Una de más para saber si hay otra página sin contar todo.
        .limit(input.limit + 1)

      const hasMore = rows.length > input.limit
      const page = hasMore ? rows.slice(0, input.limit) : rows
      const last = page[page.length - 1]
      const nextCursor =
        hasMore && last
          ? JSON.stringify(
              input.sort === 'expiry'
                ? [Number(last.bucket), last.expiryKey, last.name, last.id]
                : input.sort === 'name'
                  ? [last.name, last.id]
                  : [last.createdKey, last.id],
            )
          : null

      return {
        items: page.map(({ bucket: _b, expiryKey: _e, createdKey: _c, ...item }) => item),
        nextCursor,
      }
    }),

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
              quantity: z.number().int().min(1).max(100),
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
      })

      return { saved: input.items.length }
    }),

  // Consume unidades de una tanda concreta. Si se acaban todas, la tanda deja de contar.
  consume: householdProcedure
    .input(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.transaction(async (tx) => {
        const row = await findRow(tx, ctx.household.id, input.id)
        assertQuantity(row.quantity, input.quantity)
        if (input.quantity === row.quantity) {
          await tx.update(stockItem).set({ state: 'consumed' }).where(eq(stockItem.id, row.id))
          await suggestIfRunOut(tx, row.productId)
        } else {
          await tx
            .update(stockItem)
            .set({ quantity: row.quantity - input.quantity })
            .where(eq(stockItem.id, row.id))
        }
      })
    }),

  // Tira una tanda entera (lo caducado, normalmente).
  discard: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.transaction(async (tx) => {
        const row = await findRow(tx, ctx.household.id, input.id)
        await tx.update(stockItem).set({ state: 'expired' }).where(eq(stockItem.id, row.id))
        await suggestIfRunOut(tx, row.productId)
      })
    }),

  // Abre unidades de una tanda. Las abiertas se separan en su propia tanda, con su caducidad
  // nueva si el producto dura menos una vez abierto (la calcula la app y llega ya hecha).
  open: householdProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        quantity: z.number().int().min(1).max(99),
        expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db.transaction(async (tx) => {
        const row = await findRow(tx, ctx.household.id, input.id)
        assertQuantity(row.quantity, input.quantity)
        assertFood(row.category)
        if (row.state === 'opened') {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'STOCK_ALREADY_OPENED' })
        }
        const targetId = await takeUnits(tx, row, input.quantity)
        await tx
          .update(stockItem)
          .set({
            state: 'opened',
            openedAt: new Date(),
            expiresOnBeforeOpening: row.expiresOn,
            ...(input.expiresOn ? { expiresOn: input.expiresOn } : {}),
          })
          .where(eq(stockItem.id, targetId))
      })
    }),

  // Descongela unidades de una tanda. La caducidad estaba en pausa mientras duró el congelado,
  // así que se desplaza esos mismos días. Vuelven a la ubicación habitual del producto, si tiene.
  thaw: householdProcedure
    .input(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.transaction(async (tx) => {
        const row = await findRow(tx, ctx.household.id, input.id)
        assertQuantity(row.quantity, input.quantity)
        assertFood(row.category)
        if (!row.frozenAt) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'STOCK_NOT_FROZEN' })
        }

        const [owner] = await tx
          .select({ defaultLocationId: product.defaultLocationId })
          .from(product)
          .where(eq(product.id, row.productId))
          .limit(1)

        const frozenDays = Math.max(0, Math.floor((Date.now() - row.frozenAt.getTime()) / 86_400_000))
        const targetId = await takeUnits(tx, row, input.quantity)
        await tx
          .update(stockItem)
          .set({
            frozenAt: null,
            ...(row.expiresOn ? { expiresOn: shiftDate(row.expiresOn, frozenDays) } : {}),
            ...(owner?.defaultLocationId ? { locationId: owner.defaultLocationId } : {}),
          })
          .where(eq(stockItem.id, targetId))
      })
    }),

  // Deshace "abrir" en una tanda: vuelve a estar cerrada y recupera la caducidad que tenía antes.
  close: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.transaction(async (tx) => {
        const row = await findRow(tx, ctx.household.id, input.id)
        if (row.state !== 'opened') {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'STOCK_NOT_OPENED' })
        }
        await tx
          .update(stockItem)
          .set({
            state: 'active',
            openedAt: null,
            expiresOnBeforeOpening: null,
            ...(row.expiresOnBeforeOpening ? { expiresOn: row.expiresOnBeforeOpening } : {}),
          })
          .where(eq(stockItem.id, row.id))
      })
    }),

  // Congela unidades de una tanda: pasan al congelador (si el hogar tiene uno) y dejan de
  // contar días para caducar mientras estén congeladas.
  freeze: householdProcedure
    .input(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.transaction(async (tx) => {
        const row = await findRow(tx, ctx.household.id, input.id)
        assertQuantity(row.quantity, input.quantity)
        assertFood(row.category)
        if (row.frozenAt) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'STOCK_ALREADY_FROZEN' })
        }

        const [freezer] = await tx
          .select({ id: location.id })
          .from(location)
          .where(and(eq(location.householdId, ctx.household.id), eq(location.kind, 'freezer')))
          .orderBy(asc(location.createdAt))
          .limit(1)

        const targetId = await takeUnits(tx, row, input.quantity)
        await tx
          .update(stockItem)
          .set({ frozenAt: new Date(), ...(freezer ? { locationId: freezer.id } : {}) })
          .where(eq(stockItem.id, targetId))
      })
    }),
})

type Tx = Parameters<Parameters<AppContext['db']['transaction']>[0]>[0]

// Una tanda del hogar que sigue en casa (no consumida ni tirada).
// Si ya no queda nada del producto en casa, pasa a sugerencias.
async function suggestIfRunOut(tx: Tx, productId: string) {
  const [left] = await tx
    .select({ id: stockItem.id })
    .from(stockItem)
    .where(and(eq(stockItem.productId, productId), inArray(stockItem.state, ['draft', 'active', 'opened'])))
    .limit(1)
  if (left) return
  await tx.update(product).set({ suggestedAt: new Date() }).where(eq(product.id, productId))
}

async function findRow(tx: Tx, householdId: string, id: string) {
  const [row] = await tx
    .select({
      id: stockItem.id,
      householdId: stockItem.householdId,
      productId: stockItem.productId,
      locationId: stockItem.locationId,
      state: stockItem.state,
      quantity: stockItem.quantity,
      expiresOn: stockItem.expiresOn,
      expiresOnBeforeOpening: stockItem.expiresOnBeforeOpening,
      purchasedAt: stockItem.purchasedAt,
      openedAt: stockItem.openedAt,
      frozenAt: stockItem.frozenAt,
      category: product.category,
    })
    .from(stockItem)
    .innerJoin(product, eq(product.id, stockItem.productId))
    .where(
      and(
        eq(stockItem.id, id),
        eq(stockItem.householdId, householdId),
        inArray(stockItem.state, ['draft', 'active', 'opened']),
      ),
    )
    .limit(1)
  if (!row) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'STOCK_NOT_FOUND' })
  }
  return row
}

// Suma días a una fecha 'YYYY-MM-DD' sin que la zona horaria la mueva.
function shiftDate(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function assertQuantity(available: number, wanted: number) {
  if (wanted > available) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'STOCK_QUANTITY_TOO_HIGH' })
  }
}

function assertFood(category: 'food' | 'non_food') {
  if (category !== 'food') {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'STOCK_NOT_FOOD' })
  }
}

// Separa `quantity` unidades de la tanda para tratarlas aparte: si son todas, es la propia
// tanda; si son menos, la tanda se queda con el resto y las separadas pasan a una fila nueva
// igual que la original. Devuelve el id de la fila que tiene las unidades separadas.
async function takeUnits(tx: Tx, row: Awaited<ReturnType<typeof findRow>>, quantity: number) {
  if (quantity === row.quantity) return row.id

  await tx
    .update(stockItem)
    .set({ quantity: row.quantity - quantity })
    .where(eq(stockItem.id, row.id))

  const [created] = await tx
    .insert(stockItem)
    .values({
      householdId: row.householdId,
      productId: row.productId,
      locationId: row.locationId,
      state: row.state,
      quantity,
      expiresOn: row.expiresOn,
      expiresOnBeforeOpening: row.expiresOnBeforeOpening,
      purchasedAt: row.purchasedAt,
      openedAt: row.openedAt,
      frozenAt: row.frozenAt,
    })
    .returning({ id: stockItem.id })
  if (!created) {
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'STOCK_SPLIT_FAILED' })
  }
  return created.id
}
