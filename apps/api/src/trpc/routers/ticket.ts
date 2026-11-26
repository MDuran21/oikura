import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, eq, isNotNull, isNull, listItem, product, productAlias, store } from '@oikura/db'
import { extractTicket } from '../../ai/extract-ticket'
import { pairTicketLines } from '../../ai/pair-ticket'
import { householdProcedure, router } from '../init'
import { normalizeName } from '../normalize'
import { matchTicketLines } from '../ticket-match'
import type { AppContext } from '../context'

// ~6 MB es el límite de una petición a Lambda; el móvil reduce la foto antes de enviarla.
const MAX_BASE64_LENGTH = 6_000_000

// Por encima de esto, el emparejamiento de la IA se da por probable; por debajo, hay que confirmarlo.
const HIGH_CONFIDENCE = 0.85
const MIN_CONFIDENCE = 0.5

// certain: coincide con un alias o nombre exacto. high: la IA está segura. low: propuesta que hay que
// confirmar. none: no se parece a nada y se propondrá como producto nuevo.
type Confidence = 'certain' | 'high' | 'low' | 'none'
type Target = { kind: 'line' | 'product'; id: string; name: string } | null
type Item = { index: number; rawName: string; quantity: number; confidence: Confidence; target: Target }

type Tx = Parameters<Parameters<AppContext['db']['transaction']>[0]>[0]

// Recuerda cómo sale este producto en los tickets de la cesta, para reconocerlo la próxima vez.
async function learnAlias(tx: Tx, storeId: string, productId: string, productName: string, rawName: string) {
  const normalized = normalizeName(rawName)
  if (normalized.length === 0 || normalized === normalizeName(productName)) return
  await tx
    .insert(productAlias)
    .values({ productId, storeId, name: rawName, normalizedName: normalized })
    .onConflictDoNothing()
}

export const ticketRouter = router({
  // Lee el ticket y propone qué línea corresponde a qué molde de la cesta (flujo suelto, sin compra).
  process: householdProcedure
    .input(
      z.object({
        storeId: z.string().uuid(),
        imageBase64: z.string().min(1).max(MAX_BASE64_LENGTH),
        mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.id, input.storeId), eq(store.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }
      const lines = await extractTicket(input.imageBase64, input.mimeType)
      return { lines: await matchTicketLines(ctx.db, input.storeId, lines) }
    }),

  // Solo lee el ticket y devuelve lo que ha entendido, sin cruzarlo con nada ni guardar nada.
  // Sirve para ver lo bien que lee la IA antes de fiarse del emparejado.
  read: householdProcedure
    .input(
      z.object({
        storeId: z.string().uuid(),
        imageBase64: z.string().min(1).max(MAX_BASE64_LENGTH),
        mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
        // Líneas ya leídas de las fotos anteriores del mismo ticket, para no repetir el solape.
        previousLines: z.array(z.string().max(160)).max(300).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.id, input.storeId), eq(store.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }
      return { lines: await extractTicket(input.imageBase64, input.mimeType, input.previousLines) }
    }),

  // Cruza las líneas ya leídas del ticket (de una o varias fotos, ver `read`) con lo comprado y con los
  // productos de la cesta. No guarda nada. Cada línea sale con su propuesta y su confianza.
  reconcile: householdProcedure
    .input(
      z.object({
        storeId: z.string().uuid(),
        lines: z
          .array(
            z.object({
              name: z.string().trim().min(1).max(160),
              quantity: z.number().int().min(1).max(100),
            }),
          )
          .min(1)
          .max(300),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.id, input.storeId), eq(store.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }

      const matched = await matchTicketLines(ctx.db, input.storeId, input.lines)

      const [purchased, products] = await Promise.all([
        ctx.db
          .select({
            id: listItem.id,
            productId: listItem.productId,
            name: listItem.name,
            normalizedName: listItem.normalizedName,
          })
          .from(listItem)
          .where(
            and(
              eq(listItem.storeId, input.storeId),
              isNotNull(listItem.purchasedAt),
              isNull(listItem.sortedAt),
            ),
          ),
        ctx.db
          .select({ id: product.id, name: product.name })
          .from(product)
          .where(eq(product.storeId, input.storeId)),
      ])

      // El ticket sirve para ordenar lo comprado: sin nada por ordenar no hay con qué emparejar.
      if (purchased.length === 0) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'NOTHING_TO_SORT' })
      }

      const used = new Set<string>()
      const items: Item[] = matched.map((m, index) => ({
        index,
        rawName: m.rawName,
        quantity: Math.min(100, Math.max(1, Math.round(m.quantity))),
        confidence: 'none',
        target: null,
      }))
      const undecided: number[] = []

      // 1. Lo seguro, sin IA: nombre o alias exacto de un producto, o nombre exacto de una línea suelta.
      matched.forEach((m, index) => {
        const item = items[index] as Item
        if (m.status === 'matched' && m.product) {
          const line = purchased.find((l) => l.productId === m.product?.id && !used.has(l.id))
          if (line) {
            used.add(line.id)
            item.target = { kind: 'line', id: line.id, name: line.name }
          } else {
            item.target = { kind: 'product', id: m.product.id, name: m.product.name }
          }
          item.confidence = 'certain'
          return
        }
        const normalized = normalizeName(m.rawName)
        const loose = purchased.find((l) => !used.has(l.id) && l.productId === null && l.normalizedName === normalized)
        if (loose) {
          used.add(loose.id)
          item.target = { kind: 'line', id: loose.id, name: loose.name }
          item.confidence = 'certain'
          return
        }
        undecided.push(index)
      })

      // 2. Lo dudoso, a la IA: solo con texto, comparando con lo que falta por emparejar.
      const freeLines = purchased.filter((l) => !used.has(l.id))
      const pairings = await pairTicketLines(
        undecided.map((index) => ({
          i: index,
          name: (items[index] as Item).rawName,
          quantity: (items[index] as Item).quantity,
        })),
        freeLines.map((l) => ({ id: l.id, name: l.name })),
        products,
      )

      for (const index of undecided) {
        const item = items[index] as Item
        const pairing = pairings.find((p) => p.i === index)

        if (pairing && pairing.kind !== 'none' && pairing.id && pairing.confidence >= MIN_CONFIDENCE) {
          const high = pairing.confidence >= HIGH_CONFIDENCE
          if (pairing.kind === 'line') {
            const line = purchased.find((l) => l.id === pairing.id)
            if (line && !(high && used.has(line.id))) {
              if (high) used.add(line.id)
              item.target = { kind: 'line', id: line.id, name: line.name }
              item.confidence = high ? 'high' : 'low'
              continue
            }
          } else {
            const found = products.find((p) => p.id === pairing.id)
            if (found) {
              // Si ese producto ya está entre lo comprado, se empareja con esa línea.
              const line = purchased.find((l) => l.productId === found.id && !used.has(l.id))
              if (line) {
                if (high) used.add(line.id)
                item.target = { kind: 'line', id: line.id, name: line.name }
              } else {
                item.target = { kind: 'product', id: found.id, name: found.name }
              }
              item.confidence = high ? 'high' : 'low'
              continue
            }
          }
        }

        // Sin IA o sin seguridad: el parecido del cruce de siempre sirve de propuesta dudosa.
        const candidate = (matched[index] as (typeof matched)[number]).candidates[0]
        if (candidate) {
          item.target = { kind: 'product', id: candidate.id, name: candidate.name }
          item.confidence = 'low'
        }
      }

      // Lo que compraste y no sale en el ticket, para avisar (no se borra nada).
      const targeted = new Set(items.flatMap((i) => (i.target?.kind === 'line' ? [i.target.id] : [])))
      const notOnTicket = purchased.filter((l) => !targeted.has(l.id)).map((l) => ({ id: l.id, name: l.name }))

      return { items, notOnTicket }
    }),

  // Aplica lo que el usuario ha confirmado del ticket sobre lo comprado: ajusta cantidades, añade lo que
  // faltaba en la lista y recuerda las abreviaturas de los productos para la próxima vez.
  applyReceipt: householdProcedure
    .input(
      z.object({
        storeId: z.string().uuid(),
        resolutions: z
          .array(
            z.object({
              rawName: z.string().trim().min(1).max(120),
              quantity: z.number().int().min(1).max(100),
              target: z.discriminatedUnion('kind', [
                z.object({ kind: z.literal('line'), id: z.string().uuid() }),
                z.object({ kind: z.literal('product'), id: z.string().uuid() }),
                z.object({ kind: z.literal('new') }),
                z.object({ kind: z.literal('ignore') }),
              ]),
            }),
          )
          .min(1)
          .max(200),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [own] = await ctx.db
        .select({ id: store.id })
        .from(store)
        .where(and(eq(store.id, input.storeId), eq(store.householdId, ctx.household.id)))
        .limit(1)
      if (!own) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'STORE_NOT_FOUND' })
      }

      const purchasedAt = new Date()
      let applied = 0

      await ctx.db.transaction(async (tx) => {
        for (const resolution of input.resolutions) {
          const { target } = resolution

          if (target.kind === 'line') {
            const [line] = await tx
              .select({ id: listItem.id, productId: listItem.productId })
              .from(listItem)
              .where(
                and(
                  eq(listItem.id, target.id),
                  eq(listItem.householdId, ctx.household.id),
                  eq(listItem.storeId, input.storeId),
                  isNotNull(listItem.purchasedAt),
                  isNull(listItem.sortedAt),
                ),
              )
              .limit(1)
            if (!line) throw new TRPCError({ code: 'NOT_FOUND', message: 'LIST_ITEM_NOT_FOUND' })

            // Lo que pone el ticket es lo que se pagó: gana a lo apuntado.
            await tx.update(listItem).set({ quantity: resolution.quantity }).where(eq(listItem.id, line.id))
            if (line.productId) {
              const [owner] = await tx
                .select({ name: product.name })
                .from(product)
                .where(eq(product.id, line.productId))
                .limit(1)
              if (owner) await learnAlias(tx, input.storeId, line.productId, owner.name, resolution.rawName)
            }
            applied += 1
          } else if (target.kind === 'product') {
            const [found] = await tx
              .select({ id: product.id, name: product.name })
              .from(product)
              .where(
                and(
                  eq(product.id, target.id),
                  eq(product.storeId, input.storeId),
                  eq(product.householdId, ctx.household.id),
                ),
              )
              .limit(1)
            if (!found) throw new TRPCError({ code: 'NOT_FOUND', message: 'PRODUCT_NOT_FOUND' })

            // Estaba en el ticket y no en la lista: entra como comprado.
            await tx.insert(listItem).values({
              householdId: ctx.household.id,
              storeId: input.storeId,
              productId: found.id,
              name: found.name,
              normalizedName: normalizeName(found.name),
              quantity: resolution.quantity,
              inCart: true,
              purchasedAt,
            })
            await learnAlias(tx, input.storeId, found.id, found.name, resolution.rawName)
            applied += 1
          } else if (target.kind === 'new') {
            // Producto que aún no existe: entra como línea suelta para crearlo al ordenar.
            await tx.insert(listItem).values({
              householdId: ctx.household.id,
              storeId: input.storeId,
              name: resolution.rawName,
              normalizedName: normalizeName(resolution.rawName) || 'producto',
              quantity: resolution.quantity,
              inCart: true,
              purchasedAt,
            })
            applied += 1
          }
        }
      })

      return { applied }
    }),
})
