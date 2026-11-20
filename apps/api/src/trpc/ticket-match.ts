import { eq, product, productAlias } from '@oikura/db'
import type { AppContext } from './context'
import { normalizeName } from './normalize'
import type { TicketLine } from '../ai/extract-ticket'

type Candidate = { id: string; name: string }

// matched: coincide con un alias o un nombre exacto. suggested: parecido, hay que confirmarlo.
// new: no se parece a nada de esta cesta, se propondrá como producto nuevo.
export type MatchedLine = {
  rawName: string
  quantity: number
  status: 'matched' | 'suggested' | 'new'
  product: Candidate | null
  candidates: Candidate[]
}

const SUGGESTION_THRESHOLD = 0.5
const MAX_CANDIDATES = 3

// Dos palabras cuentan como iguales si son idénticas o una es el comienzo de la otra
// ("ent" y "entera"), porque en los tickets los nombres vienen abreviados.
function sameToken(a: string, b: string): boolean {
  if (a === b) return true
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  return short.length >= 3 && long.startsWith(short)
}

function similarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0
  const pool = [...b]
  let shared = 0
  for (const token of a) {
    const index = pool.findIndex((other) => sameToken(token, other))
    if (index >= 0) {
      shared += 1
      pool.splice(index, 1)
    }
  }
  return (2 * shared) / (a.length + b.length)
}

const tokens = (normalized: string) => normalized.split(' ').filter((t) => t.length > 1)

export async function matchTicketLines(
  db: AppContext['db'],
  storeId: string,
  lines: TicketLine[],
): Promise<MatchedLine[]> {
  const products = await db
    .select({ id: product.id, name: product.name })
    .from(product)
    .where(eq(product.storeId, storeId))
  const aliases = await db
    .select({ productId: productAlias.productId, normalizedName: productAlias.normalizedName })
    .from(productAlias)
    .where(eq(productAlias.storeId, storeId))

  const byId = new Map(products.map((p) => [p.id, p]))
  const byAlias = new Map(aliases.map((a) => [a.normalizedName, a.productId]))
  const byName = new Map(products.map((p) => [normalizeName(p.name), p.id]))

  return lines.map((line) => {
    const normalized = normalizeName(line.name)
    const exactId = byAlias.get(normalized) ?? byName.get(normalized)
    const exact = exactId ? byId.get(exactId) : undefined
    if (exact) {
      return { rawName: line.name, quantity: line.quantity, status: 'matched', product: exact, candidates: [] }
    }

    const lineTokens = tokens(normalized)
    const scores = new Map<string, number>()
    for (const p of products) {
      scores.set(p.id, similarity(lineTokens, tokens(normalizeName(p.name))))
    }
    for (const a of aliases) {
      const score = similarity(lineTokens, tokens(a.normalizedName))
      if (score > (scores.get(a.productId) ?? 0)) scores.set(a.productId, score)
    }

    const candidates = [...scores.entries()]
      .filter(([, score]) => score >= SUGGESTION_THRESHOLD)
      .sort((x, y) => y[1] - x[1])
      .slice(0, MAX_CANDIDATES)
      .map(([id]) => byId.get(id))
      .filter((p): p is Candidate => p !== undefined)

    return {
      rawName: line.name,
      quantity: line.quantity,
      status: candidates.length > 0 ? 'suggested' : 'new',
      product: null,
      candidates,
    }
  })
}
