import { router } from './init'
import { healthRouter } from './routers/health'
import { householdRouter } from './routers/household'
import { locationRouter } from './routers/location'
import { productRouter } from './routers/product'
import { storeRouter } from './routers/store'

export const appRouter = router({
  health: healthRouter,
  household: householdRouter,
  location: locationRouter,
  product: productRouter,
  store: storeRouter,
})

export type AppRouter = typeof appRouter
