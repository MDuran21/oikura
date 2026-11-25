import { sql, type AnyColumn, type SQL } from '@oikura/db'
import { normalizeName } from './normalize'

const MAX_TOKENS = 6

// Una columna de texto en la misma forma que normalizeName (minúsculas, sin tildes ni signos),
// calculada en la base de datos para poder buscar sin traer los datos al móvil.
export const searchable = (column: AnyColumn | SQL) =>
  sql`regexp_replace(translate(lower(${column}), 'áàâäéèêëíìîïóòôöúùûüñç', 'aaaaeeeeiiiioooouuuunc'), '[^a-z0-9]+', ' ', 'g')`

// Palabras de la búsqueda, ya normalizadas. Cada una tiene que aparecer en el nombre.
export const searchTokens = (query: string) =>
  normalizeName(query).split(' ').filter(Boolean).slice(0, MAX_TOKENS)

export const matchesAll = (column: AnyColumn | SQL, tokens: string[]) =>
  tokens.map((token) => sql`${searchable(column)} like ${`%${token}%`}`)

// ¿Esta columna es el mismo nombre que `name`, sin fijarse en mayúsculas, tildes ni signos?
// Para no crear "Leche desnatada" y "leche Desnatada" como si fueran productos distintos.
export const isSameName = (column: AnyColumn | SQL, name: string) =>
  sql`trim(${searchable(column)}) = ${normalizeName(name)}`
