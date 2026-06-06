import { TRPCError, initTRPC } from '@trpc/server'
import type { AppContext } from './context'

const t = initTRPC.context<AppContext>().create()

export const router = t.router
export const publicProcedure = t.procedure
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({code: 'UNAUTHORIZED'})
  }
  return next({ ctx: { ...ctx, session: ctx.session } })
})