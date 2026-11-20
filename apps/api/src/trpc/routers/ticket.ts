import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { and, eq, store } from '@oikura/db'
import { extractTicket } from '../../ai/extract-ticket'
import { householdProcedure, router } from '../init'
import { matchTicketLines } from '../ticket-match'

// ~6 MB es el límite de una petición a Lambda; el móvil reduce la foto antes de enviarla.
const MAX_BASE64_LENGTH = 6_000_000

export const ticketRouter = router({
  // Lee el ticket y propone qué línea corresponde a qué molde de la cesta.
  // No guarda nada: la imagen se procesa en el momento y se descarta.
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
})
