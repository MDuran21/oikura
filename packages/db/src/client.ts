import {drizzle} from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as authSchema from './schema/auth'

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
})

// Log temporal: cada vez que se abre una conexión nueva con la base de datos.
pool.on('connect', () => {
  console.log(`[db] conexión nueva (abiertas: ${pool.totalCount})`)
})

export const db = drizzle(pool, {schema: authSchema})