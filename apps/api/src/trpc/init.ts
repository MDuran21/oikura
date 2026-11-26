import { TRPCError, initTRPC } from '@trpc/server'
import type { AppContext } from './context'
import { findMembership } from './membership'

const t = initTRPC.context<AppContext>().create()

// Log de cada procedimiento: qué se pidió, cuánto tardó (contando la sesión y el hogar) y cómo acabó.
const logged = t.procedure.use(async ({ path, type, next }) => {
  const start = performance.now()
  const result = await next()
  const ms = Math.round(performance.now() - start)
  const outcome = result.ok ? 'ok' : `ERROR ${result.error.code} ${result.error.message}`
  console.log(`[trpc] ${type.padEnd(8)} ${path.padEnd(28)} ${String(ms).padStart(5)}ms  ${outcome}`)
  return result
})

export const router = t.router
export const publicProcedure = logged
export const protectedProcedure = logged.use(({ ctx, next }) => {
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
