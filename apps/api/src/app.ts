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

// Log de cada petición HTTP, como la pestaña de red del navegador. Las de tRPC pueden ir agrupadas
// (varias en una), por eso se enseñan los procedimientos que lleva.
app.use('*', async (c, next) => {
  const start = performance.now()
  await next()
  const ms = Math.round(performance.now() - start)
  const path = decodeURIComponent(c.req.path).replace(/^\/trpc\//, 'trpc ')
  console.log(`[http] ${c.req.method.padEnd(6)} ${c.res.status} ${String(ms).padStart(5)}ms  ${path}`)
})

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