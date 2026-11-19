import { TRPCError, initTRPC } from '@trpc/server'
import type { AppContext } from './context'
import { findMembership } from './membership'

const t = initTRPC.context<AppContext>().create()

export const router = t.router
export const publicProcedure = t.procedure
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({code: 'UNAUTHORIZED'})
  }
  return next({ ctx: { ...ctx, session: ctx.session } })
})

// Igual que protectedProcedure, pero además exige pertenecer a un hogar
// y lo deja disponible en ctx.household.
export const householdProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  const membership = await findMembership(ctx.db, ctx.session.user.id)
  if (!membership) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'NO_HOUSEHOLD' })
  }
  return next({ ctx: { ...ctx, household: membership } })
})
