// Propone un emoji para cada nombre de producto con el modelo pequeño.
// Nunca lanza: si no hay clave, tarda demasiado o responde mal, devuelve null y el producto se crea sin emoji.

const MODEL = process.env.OPENAI_MODEL ?? 'gpt-5-mini'
const TIMEOUT_MS = 5000

const PROMPT = `Para cada nombre de producto de supermercado, devuelve un único emoji que lo represente bien (ej. leche → 🥛). Si no hay un emoji razonable, devuelve una cadena vacía. Mantén el mismo orden y el mismo número de elementos.`

const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['emojis'],
  properties: { emojis: { type: 'array', items: { type: 'string' } } },
} as const

// Acepta solo un carácter emoji (un único grafema con pictograma).
export function cleanEmoji(value: string | null | undefined): string | null {
  const v = value?.trim()
  if (!v) return null
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(v)]
  if (graphemes.length !== 1) return null
  return /\p{Extended_Pictographic}/u.test(v) ? v : null
}

export async function suggestEmojis(names: string[]): Promise<(string | null)[]> {
  const empty = names.map(() => null)
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey || names.length === 0) return empty

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: PROMPT },
          { role: 'user', content: JSON.stringify(names) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'emojis', strict: true, schema: RESPONSE_SCHEMA },
        },
      }),
    })
    if (!response.ok) return empty

    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] }
    const content = body.choices?.[0]?.message?.content
    const emojis = (content ? JSON.parse(content) : null)?.emojis
    if (!Array.isArray(emojis)) return empty

    return names.map((_, i) => cleanEmoji(typeof emojis[i] === 'string' ? emojis[i] : null))
  } catch (error) {
    console.error('Emoji AI error', error)
    return empty
  }
}
