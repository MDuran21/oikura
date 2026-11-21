import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { trpcServer} from '@hono/trpc-server'
import { appRouter } from './trpc/router'
import { createContext } from './trpc/context'
import { auth } from './auth'
import {healthRoute} from './routes'

export const app = new Hono()

// CORS sin configurar para desarrollo
app.use('*', cors({
  origin: (origin) => origin ?? '*',
  credentials: true,
}))

// Rutas
app.route('/health', healthRoute)

// tRPC
app.use('/trpc/*', trpcServer({
  router: appRouter,
  createContext: async (_,c) => createContext(c),
  // Sin esto los fallos internos (BBDD, migraciones sin aplicar...) no salen en ninguna terminal.
  onError: ({ error, path }) => {
    if (error.code === 'INTERNAL_SERVER_ERROR') {
      console.error(`[trpc] ${path ?? '?'}:`, error.cause ?? error)
    }
  },
}))

//Better Auth
app.all('/auth/*', (c) => {
  return auth.handler(c.req.raw)
})