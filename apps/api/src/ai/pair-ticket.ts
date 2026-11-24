import { z } from 'zod'

// Empareja las líneas de un ticket (nombres abreviados) con lo que se compró según la lista y con los
// productos de la cesta. Solo trabaja con texto: es barato y no vuelve a mirar la imagen.
// Todo el proveedor de IA vive en archivos de esta carpeta.

export type PairTicket = { i: number; name: string; quantity: number }
export type PairCandidate = { id: string; name: string }
export type Pairing = { i: number; kind: 'line' | 'product' | 'none'; id: string | null; confidence: number }

const MODEL = process.env.OPENAI_MODEL ?? 'gpt-5-mini'
const TIMEOUT_MS = 25000

const PROMPT = `Eres un asistente que empareja líneas de un ticket de supermercado español con los productos que el usuario esperaba comprar.
Recibes tres listas:
- "tickets": líneas del ticket, con nombres abreviados tal y como salen impresos.
- "lines": cosas que el usuario apuntó en su lista de la compra y compró (con su id).
- "products": productos que el usuario ya tiene dados de alta en esa cesta (con su id).
Para cada línea del ticket indica a qué corresponde:
- kind "line" con el id de una de "lines" si es lo mismo que el usuario apuntó.
- kind "product" con el id de uno de "products" si es ese producto y no coincide con ninguna línea.
- kind "none" si no estás razonablemente seguro.
"confidence" es un número entre 0 y 1: cuánta seguridad tienes. Usa más de 0.85 solo cuando la coincidencia sea clara (misma cosa, aunque el nombre del ticket esté abreviado o lleve marca). Si dudas entre varias opciones, baja la confianza.
No inventes ids: usa solo los que se te dan. Cada línea del ticket debe aparecer exactamente una vez, con su "i".`

const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['pairs'],
  properties: {
    pairs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['i', 'kind', 'id', 'confidence'],
        properties: {
          i: { type: 'integer' },
          kind: { type: 'string', enum: ['line', 'product', 'none'] },
          id: { type: 'string' },
          confidence: { type: 'number' },
        },
      },
    },
  },
} as const

const resultSchema = z.object({
  pairs: z.array(
    z.object({
      i: z.number(),
      kind: z.enum(['line', 'product', 'none']),
      id: z.string(),
      confidence: z.number(),
    }),
  ),
})

// Si la IA no está disponible o falla, devuelve lista vacía: el ticket sigue funcionando
// con lo que se emparejó sin ella, y el resto lo confirma el usuario.
export async function pairTicketLines(
  tickets: PairTicket[],
  lines: PairCandidate[],
  products: PairCandidate[],
): Promise<Pairing[]> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey || tickets.length === 0) return []

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: PROMPT },
          { role: 'user', content: JSON.stringify({ tickets, lines, products }) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'pairs', strict: true, schema: RESPONSE_SCHEMA },
        },
      }),
    })
    if (!response.ok) {
      console.error('Ticket pairing AI error', response.status, await response.text())
      return []
    }

    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] }
    const content = body.choices?.[0]?.message?.content
    const parsed = resultSchema.safeParse(content ? JSON.parse(content) : null)
    if (!parsed.success) return []

    // Solo valen emparejamientos con ids que existen de verdad.
    const lineIds = new Set(lines.map((l) => l.id))
    const productIds = new Set(products.map((p) => p.id))
    return parsed.data.pairs.map((pair) => {
      const valid =
        (pair.kind === 'line' && lineIds.has(pair.id)) || (pair.kind === 'product' && productIds.has(pair.id))
      return valid
        ? { i: pair.i, kind: pair.kind, id: pair.id, confidence: Math.min(1, Math.max(0, pair.confidence)) }
        : { i: pair.i, kind: 'none' as const, id: null, confidence: 0 }
    })
  } catch (error) {
    console.error('Ticket pairing failed', error)
    return []
  }
}
