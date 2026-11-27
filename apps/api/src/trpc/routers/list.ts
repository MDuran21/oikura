import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, asc, eq, inArray, isNotNull, isNull, listItem, location, product, productAlias, purchase, stockItem, store } from '@oikura/db'
import { householdProcedure, router } from '../init'
import { normalizeName } from '../normalize'
import { isSameName } from '../search'
import { learnLineAliases } from '../alias'
import { MAX_OPEN_PURCHASES, closeIfDone, openPurchaseCount, ownPurchase } from '../purchase-state'
import type { AppContext } from '../context'

// La lista de una cesta son líneas de texto (`list_item`). Una línea está "identificada" si
// tiene `productId`; si no, es solo lo que escribiste y el producto, si hace falta, se crea
// al ordenar la compra. "Apuntando", "comprando" y "por ordenar" se deducen de las líneas:
// sin `purchasedAt` están en la lista; con `purchasedAt` ya se compraron, pertenecen a una compra
// (`purchaseId`) y esperan a ordenarse.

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

// Una línea comprada que todavía no se ha ordenado, del hogar.
async function assertUnsortedLine(ctx: Ctx, id: string) {
  const [own] = await ctx.db
    .select({ id: listItem.id, storeId: listItem.storeId, purchaseId: listItem.purchaseId })
    .from(listItem)
    .where(
      and(
        eq(listItem.id, id),
        eq(listItem.householdId, ctx.household.id),
        isNotNull(listItem.purchasedAt),
        isNull(listItem.sortedAt),
      ),
    )
    .limit(1)
  if (!own) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'LIST_ITEM_NOT_FOUND' })
  }
  return own
}

export const listRouter = router({
  // Lo aún sin ordenar de una compra, con lo que sabe su producto (si lo tiene).
  toSort: householdProcedure
    .input(z.object({ purchaseId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      await ownPurchase(ctx, input.purchaseId)

      return ctx.db
        .select({
          id: listItem.id,
          productId: listItem.productId,
          name: listItem.name,
          quantity: listItem.quantity,
          expiresOn: listItem.expiresOn,
          emoji: product.emoji,
          category: product.category,
          defaultLocationId: product.defaultLocationId,
          shelfLifeDays: product.shelfLifeDays,
          openedShelfLifeDays: product.openedShelfLifeDays,
          storeName: store.name,
        })
        .from(listItem)
        .innerJoin(store, eq(store.id, listItem.storeId))
        .leftJoin(product, eq(product.id, listItem.productId))
        .where(and(eq(listItem.purchaseId, input.purchaseId), isNull(listItem.sortedAt)))
        .orderBy(asc(listItem.createdAt))
    }),

  // Asocia una línea comprada con un molde que ya existe en la cesta.
  associate: householdProcedure
    .input(z.object({ id: z.string().uuid(), productId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const line = await assertUnsortedLine(ctx, input.id)
      const [found] = await ctx.db
        .select({ id: product.id, name: product.name })
        .from(product)
        .where(
          and(
            eq(product.id, input.productId),
            eq(product.storeId, line.storeId),
            eq(product.householdId, ctx.household.id),
          ),
        )
        .limit(1)
      if (!found) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }
      await ctx.db.transaction(async (tx) => {
        await tx.update(listItem).set({ productId: found.id, name: found.name }).where(eq(listItem.id, line.id))
        // Si venía del ticket, cómo salía allí pasa a ser alias de este producto.
        await learnLineAliases(tx, line.id, found.id, found.name)
      })
    }),

  // Crea el molde de una línea suelta y la asocia a él. La ubicación pasa a ser la habitual.
  createProductFromLine: householdProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(80),
        category: z.enum(['food', 'non_food']),
        locationId: z.string().uuid(),
        shelfLifeDays: z.number().int().min(1).max(3650).optional(),
        openedShelfLifeDays: z.number().int().min(1).max(3650).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const line = await assertUnsortedLine(ctx, input.id)

      const [place] = await ctx.db
        .select({ id: location.id })
        .from(location)
        .where(and(eq(location.id, input.locationId), eq(location.householdId, ctx.household.id)))
        .limit(1)
      if (!place) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'LOCATION_NOT_FOUND' })
      }

      const [clash] = await ctx.db
        .select({ id: product.id })
        .from(product)
        .where(and(eq(product.storeId, line.storeId), isSameName(product.name, input.name)))
        .limit(1)
      if (clash) {
        throw new TRPCError({ code: 'CONFLICT', message: 'PRODUCT_ALREADY_EXISTS' })
      }

      return ctx.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(product)
          .values({
            householdId: ctx.household.id,
            storeId: line.storeId,
            defaultLocationId: input.locationId,
            name: input.name,
            category: input.category,
            level: input.category === 'non_food' ? 'ok' : undefined,
            shelfLifeDays: input.category === 'food' ? input.shelfLifeDays : undefined,
            openedShelfLifeDays: input.category === 'food' ? input.openedShelfLifeDays : undefined,
            status: 'confirmed',
            origin: 'list',
          })
          .returning({ id: product.id, name: product.name })
        if (!created) {
          throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' })
        }
        await tx
          .update(listItem)
          .set({ productId: created.id, name: created.name, normalizedName: normalizeName(created.name) })
          .where(eq(listItem.id, line.id))
        // Si venía del ticket, cómo salía allí pasa a ser alias del producto nuevo.
        await learnLineAliases(tx, line.id, created.id, created.name)
        return created
      })
    }),

  // Una línea comprada que no quieres en el inventario: se da por ordenada sin crear stock.
  ignore: householdProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const line = await assertUnsortedLine(ctx, input.id)
      return ctx.db.transaction(async (tx) => {
        await tx.update(listItem).set({ sortedAt: new Date() }).where(eq(listItem.id, line.id))
        // Si era lo último y el ticket ya estaba aplicado, la compra queda cerrada.
        return { closed: line.purchaseId ? await closeIfDone(tx, line.purchaseId) : false }
      })
    }),

  // Ordena (parte de) una compra: crea el stock de lo que has revisado y da esas líneas por ordenadas.
  // Todo o nada. Lo que no se incluye sigue pendiente.
  sort: householdProcedure
    .input(
      z.object({
        purchaseId: z.string().uuid(),
        items: z
          .array(
            z.object({
              productId: z.string().uuid(),
              locationId: z.string().uuid(),
              lineIds: z.array(z.string().uuid()).min(1),
              lots: z
                .array(
                  z.object({
                    quantity: z.number().int().min(1).max(100),
                    expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
                  }),
                )
                .min(1),
            }),
          )
          .min(1)
          .max(200),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ownPurchase(ctx, input.purchaseId, { open: true })

      const lineIds = input.items.flatMap((i) => i.lineIds)
      const productIds = [...new Set(input.items.map((i) => i.productId))]
      const locationIds = [...new Set(input.items.map((i) => i.locationId))]

      const [lines, products, places] = await Promise.all([
        ctx.db
          .select({ id: listItem.id, purchasedAt: listItem.purchasedAt })
          .from(listItem)
          .where(
            and(
              inArray(listItem.id, lineIds),
              eq(listItem.householdId, ctx.household.id),
              eq(listItem.purchaseId, input.purchaseId),
              isNull(listItem.sortedAt),
            ),
          ),
        ctx.db
          .select({ id: product.id, category: product.category, defaultLocationId: product.defaultLocationId })
          .from(product)
          .where(and(inArray(product.id, productIds), eq(product.householdId, ctx.household.id))),
        ctx.db
          .select({ id: location.id })
          .from(location)
          .where(and(inArray(location.id, locationIds), eq(location.householdId, ctx.household.id))),
      ])
      if (lines.length !== new Set(lineIds).size) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'LIST_ITEM_NOT_FOUND' })
      }
      if (products.length !== productIds.length) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })
      }
      if (places.length !== locationIds.length) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'LOCATION_NOT_FOUND' })
      }
      const byId = new Map(products.map((p) => [p.id, p]))
      const purchasedAt = new Date()

      const closed = await ctx.db.transaction(async (tx) => {
        await tx.insert(stockItem).values(
          input.items.flatMap((item) =>
            item.lots.map((lot) => ({
              householdId: ctx.household.id,
              productId: item.productId,
              locationId: item.locationId,
              state: 'active' as const,
              quantity: lot.quantity,
              // Lo no comestible no caduca.
              expiresOn: byId.get(item.productId)?.category === 'food' ? (lot.expiresOn ?? null) : null,
              purchasedAt,
            })),
          ),
        )

        for (const p of products) {
          if (p.defaultLocationId) continue
          const first = input.items.find((i) => i.productId === p.id)
          if (first) {
            await tx.update(product).set({ defaultLocationId: first.locationId }).where(eq(product.id, p.id))
          }
        }

        await tx.update(listItem).set({ sortedAt: purchasedAt }).where(inArray(listItem.id, lineIds))
        return closeIfDone(tx, input.purchaseId)
      })

      return { saved: lineIds.length, closed }
    }),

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
      // Con el máximo de compras abiertas no se empieza otra hasta gestionar alguna.
      if ((await openPurchaseCount(ctx.db, input.storeId)) >= MAX_OPEN_PURCHASES) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'PURCHASE_LIMIT' })
      }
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
        // Se bloquea la cesta para que dos compras terminadas a la vez no se salten el máximo.
        await tx.select({ id: store.id }).from(store).where(eq(store.id, input.storeId)).for('update')
        if ((await openPurchaseCount(tx, input.storeId)) >= MAX_OPEN_PURCHASES) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'PURCHASE_LIMIT' })
        }

        // Lo cogido pasa a ser una compra nueva, con su propia fecha: se ordena (y se comprueba con
        // su ticket) por separado de otras compras de la misma cesta que sigan abiertas.
        const finishedAt = new Date()
        const [created] = await tx
          .insert(purchase)
          .values({ householdId: ctx.household.id, storeId: input.storeId, finishedAt })
          .returning({ id: purchase.id })
        if (!created) {
          throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' })
        }
        const bought = await tx
          .update(listItem)
          .set({ purchasedAt: finishedAt, purchaseId: created.id })
          .where(
            and(
              eq(listItem.storeId, input.storeId),
              eq(listItem.inCart, true),
              isNull(listItem.purchasedAt),
            ),
          )
          .returning({ id: listItem.id })

        // Al lanzar el error se deshace también la compra recién creada.
        if (bought.length === 0) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'CART_EMPTY' })
        }

        await tx.update(store).set({ shoppingStartedAt: null }).where(eq(store.id, input.storeId))
        return { created: bought.length, purchaseId: created.id }
      })
    }),
})
