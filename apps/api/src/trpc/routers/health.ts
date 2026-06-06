import { router, publicProcedure, protectedProcedure } from '../init'

export const healthRouter = router({
    check: publicProcedure.query(() => {
        return { status: 'ok', timestamp: new Date().toISOString() }
    }),
    protectedCheck: protectedProcedure.query(({ ctx }) => {
        return { status: 'ok', user: ctx.session?.user }
      }),
})