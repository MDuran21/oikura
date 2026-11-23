import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, eq, inArray, isNull, listItem, product, productAlias, store } from '@oikura/db'
import { householdProcedure, router } from '../init'
import { normalizeName } from '../normalize'
import type { AppContext } from '../context'

// La lista de una cesta son líneas de texto (`list_item`). Una línea está "identificada" si
// tiene `productId`; si no, es solo lo que escribiste y el producto, si hace falta, se crea
// al ordenar la compra. "Apuntando", "comprando" y "por ordenar" se deducen de las líneas:
// sin `purchasedAt` están en la lista; con `purchasedAt` ya se compraron y esperan orden.

type Ctx = AppContext & { household: { id: string } }

async function assertOwnStore(ctx: Ctx, storeId: string) {
  const [own] = await ctx.db
    .select({ id: store.id })
    .from(store)
    .where(and(eq(store.id, storeId), eq(store.householdId, ctx.household.id)))
    .limit(1)
  if (!own) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
  }
}

// Solo se tocan las líneas todavía apuntadas del hogar; las ya compradas no se editan.
async function assertActiveLine(ctx: Ctx, id: string) {
  const [own] = await ctx.db
    .select({ id: listItem.id, storeId: listItem.storeId, productId: listItem.productId })
    .from(listItem)
    .where(
      and(
        eq(listItem.id, id),
        eq(listItem.householdId, ctx.household.id),
        isNull(listItem.purchasedAt),
      ),
    )
    .limit(1)
  if (!own) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'LIST_ITEM_NOT_FOUND' })
  }
  return own
}

// Tachar y poner caducidades solo se puede con la compra empezada.
async function assertShopping(ctx: Ctx, storeId: string) {
  const [row] = await ctx.db
    .select({ at: store.shoppingStartedAt })
    .from(store)
    .where(and(eq(store.id, storeId), eq(store.householdId, ctx.household.id)))
    .limit(1)
  if (!row?.at) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'NOT_SHOPPING' })
  }
}

export const listRouter = router({
  // Lo apuntado en la lista de una cesta, cogido o no.
  get: householdProcedure
    .input(z.object({ storeId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      await assertOwnStore(ctx, input.storeId)

      return ctx.db
        .select({
          id: listItem.id,
          productId: listItem.productId,
          name: listItem.name,
          emoji: product.emoji,
          category: product.category,
          quantity: listItem.quantity,
          inCart: listItem.inCart,
          expiresOn: listItem.expiresOn,
        })
        .from(listItem)
        .leftJoin(product, eq(product.id, listItem.productId))
        .where(and(eq(listItem.storeId, input.storeId), isNull(listItem.purchasedAt)))
        .orderBy(asc(listItem.createdAt))
    }),

  // Apunta varios nombres de golpe (escritos o dictados). Son solo texto: no se crea ningún
  // producto. Si el nombre coincide con un molde o alias de la cesta, la línea nace identificada.
  add: householdProcedure
    .input(
      z.object({
        storeId: z.string().uuid(),
        names: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertOwnStore(ctx, input.storeId)

      const [products, aliases, active] = await Promise.all([
        ctx.db
          .select({ id: product.id, name: product.name })
          .from(product)
          .where(eq(product.storeId, input.storeId)),
        ctx.db
          .select({ productId: productAlias.productId, normalized: productAlias.normalizedName })
          .from(productAlias)
          .where(eq(productAlias.storeId, input.storeId)),
        ctx.db
          .select({ normalized: listItem.normalizedName })
          .from(listItem)
          .where(and(eq(listItem.storeId, input.storeId), isNull(listItem.purchasedAt))),
      ])

      const byName = new Map<string, { id: string; name: string }>()
      for (const p of products) byName.set(normalizeName(p.name), p)
      for (const a of aliases) {
        const target = products.find((p) => p.id === a.productId)
        if (target && !byName.has(a.normalized)) byName.set(a.normalized, target)
      }

      const taken = new Set(active.map((l) => l.normalized))
      const rows: (typeof listItem.$inferInsert)[] = []
      for (const raw of input.names) {
        const normalized = normalizeName(raw)
        if (normalized.length === 0 || taken.has(normalized)) continue
        taken.add(normalized)
        const match = byName.get(normalized)
        rows.push({
          householdId: ctx.household.id,
          storeId: input.storeId,
          productId: match?.id ?? null,
          name: match?.name ?? raw,
          normalizedName: match ? normalizeName(match.name) : normalized,
        })
      }

      if (rows.length > 0) await ctx.db.insert(listItem).values(rows)

      // Lo que ya está apuntado deja de ser sugerencia.
      const identified = rows.map((r) => r.productId).filter((id): id is string => !!id)
      if (identified.length > 0) {
        await ctx.db.update(product).set({ suggestedAt: null }).where(inArray(product.id, identified))
      }
      return { added: rows.length }
    }),

  // Apunta un molde que ya existe. Si ya había una línea con ese nombre escrita a mano,
  // se identifica en vez de duplicarla.
  addExisting: householdProcedure
    .input(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(100).optional() }))
    .mutation(async ({ ctx, input }) => {
      const [found] = await ctx.db
        .select({ id: product.id, storeId: product.storeId, name: product.name })
        .from(product)
        .where(and(eq(product.id, input.productId), eq(product.householdId, ctx.household.id)))
        .limit(1)
      if (!found) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }

      // Al apuntarlo deja de ser sugerencia, esté o no ya en la lista.
      await ctx.db.update(product).set({ suggestedAt: null }).where(eq(product.id, found.id))

      const normalized = normalizeName(found.name)
      const [sameName] = await ctx.db
        .select({ id: listItem.id })
        .from(listItem)
        .where(
          and(
            eq(listItem.storeId, found.storeId),
            eq(listItem.normalizedName, normalized),
            isNull(listItem.purchasedAt),
          ),
        )
        .limit(1)

      if (sameName) {
        await ctx.db
          .update(listItem)
          .set({
            productId: found.id,
            name: found.name,
            ...(input.quantity ? { quantity: input.quantity } : {}),
          })
          .where(eq(listItem.id, sameName.id))
        return
      }

      const [linked] = await ctx.db
        .select({ id: listItem.id })
        .from(listItem)
        .where(and(eq(listItem.productId, found.id), isNull(listItem.purchasedAt)))
        .limit(1)
      if (linked) return

      await ctx.db.insert(listItem).values({
        householdId: ctx.household.id,
        storeId: found.storeId,
        productId: found.id,
        name: found.name,
        normalizedName: normalized,
        quantity: input.quantity ?? 1,
      })
    }),

  setQuantity: householdProcedure
    .input(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      await assertActiveLine(ctx, input.id)
      await ctx.db
        .update(listItem)
        .set({ quantity: input.quantity })
        .where(eq(listItem.id, input.id))
    }),

  // Marca que ya lo has cogido, o lo devuelve a la estantería.
  setInCart: householdProcedure
    .input(z.object({ id: z.string().uuid(), inCart: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const line = await assertActiveLine(ctx, input.id)
      await assertShopping(ctx, line.storeId)
      await ctx.db
        .update(listItem)
        // Al devolverla a la estantería se pierde la caducidad que se hubiera apuntado.
        .set({ inCart: input.inCart, ...(input.inCart ? {} : { expiresOn: null }) })
        .where(eq(listItem.id, input.id))
    }),

  // Caducidad de una línea mientras compras. Vale para comida y para lo que aún no tiene
  // producto; un producto no comestible no caduca.
  setExpiry: householdProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const line = await assertActiveLine(ctx, input.id)
      await assertShopping(ctx, line.storeId)
      if (line.productId) {
        const [owner] = await ctx.db
          .select({ category: product.category })
          .from(product)
          .where(eq(product.id, line.productId))
          .limit(1)
        if (owner?.category !== 'food') {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'LIST_ITEM_NOT_FOOD' })
        }
      }
      await ctx.db.update(listItem).set({ expiresOn: input.expiresOn }).where(eq(listItem.id, input.id))
    }),

  // "Empezar compra": la lista pasa a modo comprando, donde ya se puede tachar.
  startShopping: householdProcedure
    .input(z.object({ storeId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertOwnStore(ctx, input.storeId)
      const [first] = await ctx.db
        .select({ id: listItem.id })
        .from(listItem)
        .where(and(eq(listItem.storeId, input.storeId), isNull(listItem.purchasedAt)))
        .limit(1)
      if (!first) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'LIST_EMPTY' })
      }

      await ctx.db.transaction(async (tx) => {
        await tx.update(store).set({ shoppingStartedAt: new Date() }).where(eq(store.id, input.storeId))
        await tx
          .update(listItem)
          .set({ inCart: false, expiresOn: null })
          .where(and(eq(listItem.storeId, input.storeId), isNull(listItem.purchasedAt)))
      })
    }),

  // Vuelve a preparar la lista sin comprar nada: se destacha todo.
  cancelShopping: householdProcedure
    .input(z.object({ storeId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertOwnStore(ctx, input.storeId)
      await ctx.db.transaction(async (tx) => {
        await tx.update(store).set({ shoppingStartedAt: null }).where(eq(store.id, input.storeId))
        await tx
          .update(listItem)
          .set({ inCart: false, expiresOn: null })
          .where(and(eq(listItem.storeId, input.storeId), isNull(listItem.purchasedAt)))
      })
    }),

  // Quita la línea de la lista. No toca ningún producto.
  remove: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertActiveLine(ctx, input.id)
      await ctx.db.delete(listItem).where(eq(listItem.id, input.id))
    }),

  // Cierra la compra: lo que llevas en el carro queda comprado, pendiente de ordenar
  // (ubicación, caducidad y, si no existía, crear el producto). Lo que no cogiste sigue apuntado
  // y la lista vuelve a modo preparando.
  finish: householdProcedure
    .input(z.object({ storeId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertOwnStore(ctx, input.storeId)
      await assertShopping(ctx, input.storeId)

      return ctx.db.transaction(async (tx) => {
        // Una sola fecha para toda la compra: es lo que la agrupa al ordenarla después.
        const bought = await tx
          .update(listItem)
          .set({ purchasedAt: new Date() })
          .where(
            and(
              eq(listItem.storeId, input.storeId),
              eq(listItem.inCart, true),
              isNull(listItem.purchasedAt),
            ),
          )
          .returning({ id: listItem.id })

        if (bought.length === 0) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'CART_EMPTY' })
        }

        await tx.update(store).set({ shoppingStartedAt: null }).where(eq(store.id, input.storeId))
        return { created: bought.length }
      })
    }),
})
