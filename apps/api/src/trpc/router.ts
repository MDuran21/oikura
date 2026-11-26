import { router } from './init'
import { healthRouter } from './routers/health'
import { householdRouter } from './routers/household'
import { listRouter } from './routers/list'
import { stockRouter } from './routers/stock'
import { locationRouter } from './routers/location'
import { productRouter } from './routers/product'
import { purchaseRouter } from './routers/purchase'
import { storeRouter } from './routers/store'
import { suggestionRouter } from './routers/suggestion'
import { ticketRouter } from './routers/ticket'

export const appRouter = router({
  health: healthRouter,
  household: householdRouter,
  list: listRouter,
  stock: stockRouter,
  location: locationRouter,
  product: productRouter,
  purchase: purchaseRouter,
  store: storeRouter,
  suggestion: suggestionRouter,
  ticket: ticketRouter,
})

export type AppRouter = typeof appRouter
