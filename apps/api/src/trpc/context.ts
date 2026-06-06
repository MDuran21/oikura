import { db } from '@oikura/db'
import {auth} from '../auth'
import type { Context } from 'hono'

export const createContext = async (c: Context) => {
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  
  })
  return {
    db,
    session
  }
}

export type AppContext = Awaited<ReturnType<typeof createContext>>