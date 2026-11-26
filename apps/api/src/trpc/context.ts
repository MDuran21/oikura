import { db } from '@oikura/db'
import {auth} from '../auth'
import type { Context } from 'hono'

export const createContext = async (c: Context) => {
  // Log temporal: cuánto cuesta validar la sesión en cada petición.
  const start = performance.now()
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  })
  console.log(`[auth] getSession ${String(Math.round(performance.now() - start)).padStart(5)}ms  ${session ? 'ok' : 'sin sesión'}`)
  return {
    db,
    session
  }
}

export type AppContext = Awaited<ReturnType<typeof createContext>>