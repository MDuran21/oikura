import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, eq, inArray, isNull, listItem, ne, product, productAlias, ticket } from '@oikura/db'
import type { TicketItem, TicketPageLine, TicketReviewState } from '@oikura/db'
import { extractTicket } from '../../ai/extract-ticket'
import { pairTicketLines } from '../../ai/pair-ticket'
import type { AppContext } from '../context'
import { householdProcedure, router } from '../init'
import { normalizeName } from '../normalize'
import { closeIfDone, ownPurchase, type Tx } from '../purchase-state'
import { matchTicketLines } from '../ticket-match'

// El ticket de una compra vive en el servidor de principio a fin, para que salir de la pantalla,
// perder la conexión o cerrar la app no pierda nada:
//   start → readPhoto (una por foto, en orden) → pair → (saveReview…) → applyToPurchase   (o discard)
// Cada paso guarda su resultado antes de responder: si el móvil ya no está para recibirlo, al volver
// lo encuentra hecho. Las fotos no se guardan nunca: se leen y se olvidan.

// ~6 MB es el límite de una petición a Lambda; el móvil reduce la foto antes de enviarla.
const MAX_BASE64_LENGTH = 6_000_000
const MAX_PHOTOS = 6
// Una petición que lleva más que esto trabajando se da por muerta (la Lambda se cortó, se fue la red…)
// y otra puede retomar el ticket.
const JOB_TIMEOUT_MS = 120_000

// Por encima de esto, el emparejamiento de la IA se da por probable; por debajo, hay que confirmarlo.
const HIGH_CONFIDENCE = 0.85
const MIN_CONFIDENCE = 0.5

type Ctx = AppContext & { household: { id: string } }

const fail = (code: 'BAD_REQUEST' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL_SERVER_ERROR', message: string) =>
  new TRPCError({ code, message })

const linesOf = (pages: (TicketPageLine[] | null)[]) => pages.flatMap((page) => page ?? [])

const jobRunning = (row: { job: unknown; jobStartedAt: Date | null }) =>
  row.job !== null && row.jobStartedAt !== null && Date.now() - row.jobStartedAt.getTime() < JOB_TIMEOUT_MS

// Bloquea el ticket hasta el final de la transacción: dos peticiones (dos móviles, un reintento)
// nunca deciden a la vez sobre él.
async function lockTicket(tx: Tx, ctx: Ctx, id: string) {
  const [row] = await tx
    .select()
    .from(ticket)
    .where(and(eq(ticket.id, id), eq(ticket.householdId, ctx.household.id)))
    .limit(1)
    .for('update')
  if (!row) throw fail('NOT_FOUND', 'TICKET_NOT_FOUND')
  return row
}

// Recuerda cómo sale este producto en los tickets de la cesta, para reconocerlo la próxima vez.
// Si esa forma ya apuntaba a otro producto (se aprendió mal), se corrige con lo que has elegido ahora.
async function learnAlias(tx: Tx, storeId: string, productId: string, productName: string, rawName: string) {
  const normalized = normalizeName(rawName)
  if (normalized.length === 0 || normalized === normalizeName(productName)) return
  await tx
    .insert(productAlias)
    .values({ productId, storeId, name: rawName, normalizedName: normalized })
    .onConflictDoUpdate({
      target: [productAlias.storeId, productAlias.normalizedName],
      set: { productId, name: rawName },
    })
}

// Lo de la compra que todavía está por ordenar.
const unsortedLines = (db: AppContext['db'], purchaseId: string) =>
  db
    .select({
      id: listItem.id,
      productId: listItem.productId,
      name: listItem.name,
      normalizedName: listItem.normalizedName,
      quantity: listItem.quantity,
    })
    .from(listItem)
    .where(and(eq(listItem.purchaseId, purchaseId), isNull(listItem.sortedAt)))

// Propone a qué corresponde cada línea leída: a algo de la compra, a un producto de la cesta o a nada.
async function pairLines(
  db: AppContext['db'],
  storeId: string,
  purchaseId: string,
  lines: TicketPageLine[],
): Promise<TicketItem[]> {
  const [matched, purchased, products] = await Promise.all([
    matchTicketLines(db, storeId, lines),
    unsortedLines(db, purchaseId),
    db.select({ id: product.id, name: product.name }).from(product).where(eq(product.storeId, storeId)),
  ])

  const used = new Set<string>()
  const items: TicketItem[] = matched.map((m, index) => ({
    index,
    rawName: m.rawName,
    quantity: Math.min(100, Math.max(1, Math.round(m.quantity))),
    confidence: 'none',
    target: null,
  }))
  const undecided: number[] = []

  // 1. Lo seguro, sin IA: nombre o alias exacto de un producto, o nombre exacto de una línea suelta.
  matched.forEach((m, index) => {
    const item = items[index] as TicketItem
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
      name: (items[index] as TicketItem).rawName,
      quantity: (items[index] as TicketItem).quantity,
    })),
    freeLines.map((l) => ({ id: l.id, name: l.name })),
    products,
  )

  for (const index of undecided) {
    const item = items[index] as TicketItem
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

  return items
}

const choiceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('line'), id: z.string().uuid(), name: z.string().max(160) }),
  z.object({ kind: z.literal('product'), id: z.string().uuid(), name: z.string().max(160) }),
  z.object({ kind: z.literal('new') }),
  z.object({ kind: z.literal('ignore') }),
])
const reviewSchema = z.object({
  choices: z.record(z.string().max(4), choiceSchema),
  confirmed: z.array(z.number().int().min(0).max(299)).max(300),
  quantities: z.record(z.string().max(4), z.number().int().min(1).max(100)),
})

const EMPTY_REVIEW: TicketReviewState = { choices: {}, confirmed: [], quantities: {} }

export const ticketRouter = router({
  // El ticket vivo de una compra (null si no tiene). En revisión, las propuestas se comprueban contra
  // cómo está la compra ahora: si algo ya se ordenó o se borró mientras tanto, esa línea vuelve a
  // quedar por decidir (`stale`), y lo que hubieras elegido para ella se olvida.
  get: householdProcedure.input(z.object({ purchaseId: z.string().uuid() })).query(async ({ ctx, input }) => {
    const own = await ownPurchase(ctx, input.purchaseId)
    const [row] = await ctx.db
      .select()
      .from(ticket)
      .where(and(eq(ticket.purchaseId, own.id), ne(ticket.status, 'discarded')))
      .limit(1)
    if (!row) return null

    const base = {
      id: row.id,
      storeId: own.storeId,
      status: row.status,
      photosTotal: row.pages.length,
      photosRead: row.pages.filter((p) => p !== null).length,
      linesRead: linesOf(row.pages).length,
      job: jobRunning(row) ? row.job : null,
      error: row.error ?? null,
    }
    if (row.status !== 'review') return { ...base, items: null, review: null }

    const [lines, products] = await Promise.all([
      unsortedLines(ctx.db, own.id),
      ctx.db.select({ id: product.id, name: product.name }).from(product).where(eq(product.storeId, own.storeId)),
    ])
    const lineById = new Map(lines.map((l) => [l.id, l]))
    const productById = new Map(products.map((p) => [p.id, p]))
    const exists = (target: { kind: 'line' | 'product'; id: string }) =>
      target.kind === 'line' ? lineById.get(target.id) : productById.get(target.id)

    const items = (row.items ?? []).map((item) => {
      if (!item.target) return { ...item, stale: false }
      const found = exists(item.target)
      if (!found) return { ...item, target: null, confidence: 'none' as const, stale: true }
      // El nombre puede haber cambiado (una línea suelta que se asoció a un producto).
      return { ...item, target: { ...item.target, name: found.name }, stale: false }
    })

    const saved = row.review ?? EMPTY_REVIEW
    const choices: TicketReviewState['choices'] = {}
    for (const [key, choice] of Object.entries(saved.choices)) {
      if (choice.kind === 'new' || choice.kind === 'ignore') choices[key] = choice
      else {
        const found = exists(choice)
        if (found) choices[key] = { ...choice, name: found.name }
      }
    }
    const staleIndexes = new Set(items.filter((i) => i.stale).map((i) => i.index))
    const review: TicketReviewState = {
      choices,
      confirmed: saved.confirmed.filter((i) => !staleIndexes.has(i)),
      quantities: saved.quantities,
    }

    return { ...base, items, review }
  }),

  // Empieza el ticket de una compra abierta con las fotos que vas a mandar. Si ya hay uno a medias
  // (lo empezó otro móvil, o se tocó dos veces), se devuelve ese en vez de crear otro.
  start: householdProcedure
    .input(z.object({ purchaseId: z.string().uuid(), photos: z.number().int().min(1).max(MAX_PHOTOS) }))
    .mutation(async ({ ctx, input }) => {
      await ownPurchase(ctx, input.purchaseId, { open: true })

      const inserted = await ctx.db
        .insert(ticket)
        .values({
          householdId: ctx.household.id,
          purchaseId: input.purchaseId,
          pages: Array.from({ length: input.photos }, () => null),
        })
        .onConflictDoNothing()
        .returning({ id: ticket.id })
      if (inserted[0]) return { id: inserted[0].id, created: true }

      const [live] = await ctx.db
        .select({ id: ticket.id, status: ticket.status })
        .from(ticket)
        .where(and(eq(ticket.purchaseId, input.purchaseId), ne(ticket.status, 'discarded')))
        .limit(1)
      if (!live) throw fail('INTERNAL_SERVER_ERROR', 'TICKET_START_FAILED')
      if (live.status === 'applied') throw fail('CONFLICT', 'TICKET_ALREADY_APPLIED')
      return { id: live.id, created: false }
    }),

  // Lee una foto. Van en orden (cada una se lee sabiendo lo que ya salió en las anteriores, para no
  // repetir el trozo que se solapa). Pedir otra vez una ya leída no vuelve a llamar a la IA: devuelve
  // bien sin hacer nada, así un reintento tras perder la conexión nunca duplica líneas ni cobra dos veces.
  readPhoto: householdProcedure
    .input(
      z.object({
        ticketId: z.string().uuid(),
        index: z.number().int().min(0).max(MAX_PHOTOS - 1),
        imageBase64: z.string().min(1).max(MAX_BASE64_LENGTH),
        mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const claim = await ctx.db.transaction(async (tx) => {
        const row = await lockTicket(tx, ctx, input.ticketId)
        if (row.status !== 'reading') throw fail('BAD_REQUEST', 'TICKET_WRONG_STATE')
        if (input.index >= row.pages.length) throw fail('BAD_REQUEST', 'TICKET_PHOTO_ORDER')
        if (row.pages[input.index] !== null) return null
        if (input.index !== row.pages.findIndex((p) => p === null)) throw fail('BAD_REQUEST', 'TICKET_PHOTO_ORDER')
        if (jobRunning(row)) throw fail('CONFLICT', 'TICKET_BUSY')
        await tx
          .update(ticket)
          .set({ job: { kind: 'photo', index: input.index }, jobStartedAt: new Date(), error: null })
          .where(eq(ticket.id, row.id))
        return { previous: linesOf(row.pages).map((l) => l.name) }
      })
      if (!claim) return { ok: true }

      let lines: TicketPageLine[]
      try {
        lines = await extractTicket(input.imageBase64, input.mimeType, claim.previous)
      } catch (error) {
        const code = error instanceof TRPCError ? error.message : 'TICKET_READ_FAILED'
        await ctx.db
          .update(ticket)
          .set({ job: null, jobStartedAt: null, error: { code, photo: input.index } })
          .where(and(eq(ticket.id, input.ticketId), eq(ticket.status, 'reading')))
        throw fail('INTERNAL_SERVER_ERROR', code)
      }

      await ctx.db.transaction(async (tx) => {
        const row = await lockTicket(tx, ctx, input.ticketId)
        // Si mientras tanto se descartó, o ya lo guardó otra petición, no se toca nada.
        if (row.status !== 'reading' || row.pages[input.index] !== null) return
        const pages = row.pages.map((page, i) => (i === input.index ? lines : page))
        await tx.update(ticket).set({ pages, job: null, jobStartedAt: null, error: null }).where(eq(ticket.id, row.id))
      })
      return { ok: true }
    }),

  // Se cortó a medias (se cerró la app antes de mandar todas las fotos): lo leído se queda y se
  // esperan `photos` fotos más para continuar desde ahí.
  resume: householdProcedure
    .input(z.object({ ticketId: z.string().uuid(), photos: z.number().int().min(1).max(MAX_PHOTOS) }))
    .mutation(({ ctx, input }) =>
      ctx.db.transaction(async (tx) => {
        const row = await lockTicket(tx, ctx, input.ticketId)
        if (row.status !== 'reading') throw fail('BAD_REQUEST', 'TICKET_WRONG_STATE')
        if (jobRunning(row)) throw fail('CONFLICT', 'TICKET_BUSY')
        const read = row.pages.filter((p): p is TicketPageLine[] => p !== null)
        if (read.length + input.photos > MAX_PHOTOS) throw fail('BAD_REQUEST', 'TICKET_TOO_MANY_PHOTOS')
        const pages = [...read, ...Array.from({ length: input.photos }, () => null)]
        await tx.update(ticket).set({ pages, error: null }).where(eq(ticket.id, row.id))
        return { firstIndex: read.length }
      }),
    ),

  // Empareja todo lo leído con la compra y deja el ticket listo para revisar. Si quedaban fotos sin
  // leer, se sigue solo con lo leído. Repetirlo con el ticket ya emparejado no hace nada.
  pair: householdProcedure.input(z.object({ ticketId: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    const claim = await ctx.db.transaction(async (tx) => {
      const row = await lockTicket(tx, ctx, input.ticketId)
      if (row.status === 'review') return null
      if (row.status !== 'reading') throw fail('BAD_REQUEST', 'TICKET_WRONG_STATE')
      if (jobRunning(row)) throw fail('CONFLICT', 'TICKET_BUSY')
      const read = row.pages.filter((p): p is TicketPageLine[] => p !== null)
      const lines = linesOf(read)
      if (lines.length === 0) {
        await tx.update(ticket).set({ error: { code: 'TICKET_EMPTY' } }).where(eq(ticket.id, row.id))
        return 'empty' as const
      }
      await tx
        .update(ticket)
        .set({ pages: read, job: { kind: 'pair' }, jobStartedAt: new Date(), error: null })
        .where(eq(ticket.id, row.id))
      return { lines, purchaseId: row.purchaseId }
    })
    if (claim === null) return { ok: true }
    if (claim === 'empty') throw fail('BAD_REQUEST', 'TICKET_EMPTY')

    let items: TicketItem[]
    try {
      const own = await ownPurchase(ctx, claim.purchaseId)
      items = await pairLines(ctx.db, own.storeId, own.id, claim.lines)
    } catch (error) {
      console.error('Ticket pairing failed', error)
      await ctx.db
        .update(ticket)
        .set({ job: null, jobStartedAt: null, error: { code: 'TICKET_PAIR_FAILED' } })
        .where(and(eq(ticket.id, input.ticketId), eq(ticket.status, 'reading')))
      throw fail('INTERNAL_SERVER_ERROR', 'TICKET_PAIR_FAILED')
    }

    await ctx.db.transaction(async (tx) => {
      const row = await lockTicket(tx, ctx, input.ticketId)
      if (row.status !== 'reading') return
      await tx
        .update(ticket)
        .set({ status: 'review', items, review: EMPTY_REVIEW, job: null, jobStartedAt: null, error: null })
        .where(eq(ticket.id, row.id))
    })
    return { ok: true }
  }),

  // Guarda lo que llevas decidido en la revisión, para encontrarlo igual si sales y vuelves.
  saveReview: householdProcedure
    .input(z.object({ ticketId: z.string().uuid(), review: reviewSchema }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(ticket)
        .set({ review: input.review })
        .where(
          and(eq(ticket.id, input.ticketId), eq(ticket.householdId, ctx.household.id), eq(ticket.status, 'review')),
        )
      return { ok: true }
    }),

  // Aplica lo revisado a la compra: ajusta cantidades, añade lo que faltaba en la lista y recuerda
  // cómo sale cada producto en el ticket. Todo o nada, y una sola vez: repetirlo (doble toque, un
  // reintento tras perder la conexión) no vuelve a añadir nada.
  // (Se llama así y no `apply` porque tRPC reserva ese nombre.)
  applyToPurchase: householdProcedure
    .input(
      z.object({
        ticketId: z.string().uuid(),
        resolutions: z
          .array(
            z.object({
              rawName: z.string().trim().min(1).max(160),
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
          .max(300),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.db.transaction(async (tx) => {
        const row = await lockTicket(tx, ctx, input.ticketId)
        if (row.status === 'applied') return { already: true, adjusted: 0, added: 0, closed: false }
        if (row.status !== 'review') throw fail('BAD_REQUEST', 'TICKET_WRONG_STATE')
        const own = await ownPurchase(ctx, row.purchaseId, { open: true })

        // Varias líneas del ticket pueden ser lo mismo (dos veces "LECHE"): se suman.
        const toLine = new Map<string, { quantity: number; rawNames: string[] }>()
        const toProduct = new Map<string, { quantity: number; rawNames: string[] }>()
        const fresh: { rawName: string; quantity: number }[] = []
        for (const r of input.resolutions) {
          if (r.target.kind === 'line' || r.target.kind === 'product') {
            const map = r.target.kind === 'line' ? toLine : toProduct
            const entry = map.get(r.target.id) ?? { quantity: 0, rawNames: [] }
            entry.quantity = Math.min(100, entry.quantity + r.quantity)
            entry.rawNames.push(r.rawName)
            map.set(r.target.id, entry)
          } else if (r.target.kind === 'new') {
            fresh.push({ rawName: r.rawName, quantity: r.quantity })
          }
        }

        // Lo elegido tiene que seguir existiendo: si algo cambió mientras revisabas, se avisa.
        const lineIds = [...toLine.keys()]
        const lines =
          lineIds.length > 0
            ? await tx
                .select({ id: listItem.id, productId: listItem.productId, quantity: listItem.quantity })
                .from(listItem)
                .where(
                  and(inArray(listItem.id, lineIds), eq(listItem.purchaseId, own.id), isNull(listItem.sortedAt)),
                )
            : []
        if (lines.length !== lineIds.length) throw fail('CONFLICT', 'TICKET_STALE')

        const productIds = [...new Set([...toProduct.keys(), ...lines.flatMap((l) => (l.productId ? [l.productId] : []))])]
        const products =
          productIds.length > 0
            ? await tx
                .select({ id: product.id, name: product.name })
                .from(product)
                .where(and(inArray(product.id, productIds), eq(product.storeId, own.storeId)))
            : []
        const productById = new Map(products.map((p) => [p.id, p]))
        if ([...toProduct.keys()].some((id) => !productById.has(id))) throw fail('CONFLICT', 'TICKET_STALE')

        let adjusted = 0
        for (const line of lines) {
          const entry = toLine.get(line.id) as { quantity: number; rawNames: string[] }
          // Lo que pone el ticket (o lo que hayas ajustado tú en la revisión) es lo que se pagó.
          if (entry.quantity !== line.quantity) {
            await tx.update(listItem).set({ quantity: entry.quantity }).where(eq(listItem.id, line.id))
            adjusted += 1
          }
          const owner = line.productId ? productById.get(line.productId) : undefined
          if (owner) {
            for (const rawName of entry.rawNames) await learnAlias(tx, own.storeId, owner.id, owner.name, rawName)
          }
        }

        // Estaba en el ticket y no en la compra: entra como comprado en esta misma compra.
        const base = {
          householdId: ctx.household.id,
          storeId: own.storeId,
          purchaseId: own.id,
          purchasedAt: own.finishedAt,
          inCart: true,
        }
        for (const [productId, entry] of toProduct) {
          const found = productById.get(productId) as { id: string; name: string }
          await tx.insert(listItem).values({
            ...base,
            productId: found.id,
            name: found.name,
            normalizedName: normalizeName(found.name),
            quantity: entry.quantity,
          })
          for (const rawName of entry.rawNames) await learnAlias(tx, own.storeId, found.id, found.name, rawName)
        }
        // Producto que aún no existe: entra como línea suelta, para crearlo al ordenar.
        for (const line of fresh) {
          await tx.insert(listItem).values({
            ...base,
            name: line.rawName,
            normalizedName: normalizeName(line.rawName) || 'producto',
            quantity: line.quantity,
          })
        }

        await tx.update(ticket).set({ status: 'applied', job: null, jobStartedAt: null }).where(eq(ticket.id, row.id))
        const closed = await closeIfDone(tx, own.id)
        return { already: false, adjusted, added: toProduct.size + fresh.length, closed }
      }),
    ),

  // Descarta el ticket (a medias o ya leído). La compra sigue como estaba y se puede subir otro.
  // Si había una foto leyéndose, al terminar ve que ya no hace falta y no guarda nada.
  discard: householdProcedure.input(z.object({ ticketId: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    await ctx.db
      .update(ticket)
      .set({ status: 'discarded', job: null, jobStartedAt: null })
      .where(
        and(
          eq(ticket.id, input.ticketId),
          eq(ticket.householdId, ctx.household.id),
          inArray(ticket.status, ['reading', 'review']),
        ),
      )
    return { ok: true }
  }),
})
