import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { household, householdMember, location } from '@oikura/db'
import { protectedProcedure, router } from '../init'
import { findMembership } from '../membership'

// Ubicaciones que se crean con el hogar. El usuario puede renombrarlas;
// el congelador no se podrá borrar (se hará cumplir al escribir location.delete).
const DEFAULT_LOCATIONS = [
  { name: 'Despensa', kind: 'pantry' },
  { name: 'Nevera', kind: 'fridge' },
  { name: 'Congelador', kind: 'freezer' },
  { name: 'Otro', kind: 'other' }, // para lo que no es comida: baño, limpieza...
] as const

export const householdRouter = router({
  getCurrent: protectedProcedure.query(({ ctx }) =>
    findMembership(ctx.db, ctx.session.user.id),
  ),

  create: protectedProcedure
    .input(z.object({ name: z.string().trim().min(1).max(60) }))
    .mutation(({ ctx, input }) => {
      const userId = ctx.session.user.id

      return ctx.db.transaction(async (tx) => {
        if (await findMembership(tx, userId)) {
          throw new TRPCError({ code: 'CONFLICT', message: 'ALREADY_IN_HOUSEHOLD' })
        }

        const [created] = await tx
          .insert(household)
          .values({ name: input.name })
          .returning({ id: household.id, name: household.name })
        if (!created) {
          throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' })
        }

        await tx
          .insert(householdMember)
          .values({ householdId: created.id, userId, role: 'owner' })

        await tx
          .insert(location)
          .values(DEFAULT_LOCATIONS.map((l) => ({ householdId: created.id, ...l })))

        return { ...created, role: 'owner' as const }
      })
    }),
})
