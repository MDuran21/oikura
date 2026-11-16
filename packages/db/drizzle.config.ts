import { defineConfig } from 'drizzle-kit'

// La única fuente de claves es apps/api/.env (no se duplica).
// loadEnvFile no pisa variables que ya estén definidas en el entorno.
process.loadEnvFile('../../apps/api/.env')

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})