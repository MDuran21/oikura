// Datos de prueba para probar el flujo del ticket. Idempotente: se puede repetir.
// Uso (desde la raíz): pnpm --filter @oikura/api-server seed
// Los alias son EJEMPLOS con el estilo de un ticket; cámbialos por nombres reales de tus tickets.
import 'dotenv/config'
import { and, asc, db, eq, household, location, product, productAlias, store } from '@oikura/db'
import { normalizeName } from '../trpc/normalize'

const LOCATIONS = [
  { name: 'Despensa', kind: 'pantry' },
  { name: 'Nevera', kind: 'fridge' },
  { name: 'Congelador', kind: 'freezer' },
  { name: 'Otro', kind: 'other' },
] as const

const STORE_NAME = 'Mercadona'

const PRODUCTS = [
  { name: 'Leche entera', location: 'Nevera', aliases: ['LECHE ENTERA HACENDADO'] },
  { name: 'Huevos', location: 'Nevera', aliases: ['HUEVOS L DOCENA'] },
  { name: 'Pechuga de pollo', location: 'Nevera', aliases: ['PECHUGA POLLO BANDEJA'] },
  { name: 'Pan de molde', location: 'Despensa', aliases: ['PAN MOLDE BLANCO'] },
] as const

async function main() {
  const [home] = await db.select().from(household).orderBy(asc(household.createdAt)).limit(1)
  if (!home) throw new Error('No hay ningún hogar. Crea uno desde la app primero.')
  console.log(`Hogar: ${home.name}`)

  await db
    .insert(location)
    .values(LOCATIONS.map((l) => ({ householdId: home.id, ...l })))
    .onConflictDoNothing()

  await db.insert(store).values({ householdId: home.id, name: STORE_NAME }).onConflictDoNothing()

  const [mercadona] = await db
    .select({ id: store.id })
    .from(store)
    .where(and(eq(store.householdId, home.id), eq(store.name, STORE_NAME)))
  if (!mercadona) throw new Error('No se pudo crear la cesta')

  for (const p of PRODUCTS) {
    const [loc] = await db
      .select({ id: location.id })
      .from(location)
      .where(and(eq(location.householdId, home.id), eq(location.name, p.location)))
    if (!loc) throw new Error(`Falta la ubicación ${p.location}`)

    await db
      .insert(product)
      .values({
        householdId: home.id,
        storeId: mercadona.id,
        defaultLocationId: loc.id,
        name: p.name,
        status: 'confirmed',
        origin: 'manual',
      })
      .onConflictDoNothing()

    const [row] = await db
      .select({ id: product.id })
      .from(product)
      .where(and(eq(product.storeId, mercadona.id), eq(product.name, p.name)))
    if (!row) throw new Error(`No se pudo crear ${p.name}`)

    await db
      .insert(productAlias)
      .values(
        p.aliases.map((alias) => ({
          productId: row.id,
          storeId: mercadona.id,
          name: alias,
          normalizedName: normalizeName(alias),
        })),
      )
      .onConflictDoNothing()
  }

  console.log(`Listo: ${LOCATIONS.length} ubicaciones, cesta ${STORE_NAME}, ${PRODUCTS.length} moldes con alias.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => process.exit())
