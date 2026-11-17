import { router } from './init'
import { healthRouter } from './routers/health'
import { householdRouter } from './routers/household'

export const appRouter = router({
  health: healthRouter,
  household: householdRouter,
})

export type AppRouter = typeof appRouter
