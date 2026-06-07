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
}))

//Better Auth
app.all('/auth/*', (c) => {
  return auth.handler(c.req.raw)
})