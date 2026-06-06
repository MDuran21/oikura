import 'dotenv/config'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serve } from '@hono/node-server'
import { trpcServer} from '@hono/trpc-server'
import { appRouter } from './trpc/router'
import { createContext } from './trpc/context'
import { auth } from './auth'
import {healthRoute} from './routes'

const app = new Hono()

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

serve({
  fetch: app.fetch,
  port: 3000,
})

console.log('Server running on http://localhost:3000')