import { router } from './init'
import { healthRouter } from './routers/health'
import { householdRouter } from './routers/household'
import { locationRouter } from './routers/location'
import { productRouter } from './routers/product'
import { storeRouter } from './routers/store'
import { ticketRouter } from './routers/ticket'

export const appRouter = router({
  health: healthRouter,
  household: householdRouter,
  location: locationRouter,
  product: productRouter,
  store: storeRouter,
  ticket: ticketRouter,
})

export type AppRouter = typeof appRouter
