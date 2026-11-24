import { TRPCError } from '@trpc/server'
import { z } from 'zod'

// Convierte lo que el usuario dicta (ya transcrito a texto en el móvil) en los datos de un producto.
// Todo el proveedor de IA vive en archivos de esta carpeta.

export type VoiceProduct = {
  name: string
  category: 'food' | 'non_food' | null
  location: string | null
  shelfLifeDays: number | null
  openedShelfLifeDays: number | null
  emoji: string | null
}

const MODEL = process.env.OPENAI_MODEL ?? 'gpt-5-mini'
const TIMEOUT_MS = 15000

const PROMPT = `El usuario ha dictado por voz un producto de supermercado para dar de alta en su inventario. El texto puede tener errores de transcripción. Extrae UN producto:
- "name": nombre limpio del producto, con la primera letra en mayúscula, sin verbos ("añade", "crea"), sin cantidades y sin datos de duración o ubicación.
- "category": "food" si es comestible o bebida; "non_food" si no lo es (limpieza, higiene personal, hogar, etc.); cadena vacía si no se puede saber.
- "location": una de las ubicaciones de la lista dada, tal cual está escrita. Si el usuario dice dónde se guarda, usa esa. Si no lo dice, elige la que mejor encaje con el producto según dónde se guarda normalmente en una casa (p. ej. leche, ensaladilla o yogur → la ubicación de nevera; arroz, pasta o latas → la de despensa; helados o congelados → la de congelador; limpieza, higiene u otros no comestibles → la de "Otro"). Usa solo nombres de la lista dada; si ninguna encaja con claridad, cadena vacía.
- "shelfLifeDays": días que dura el producto SIN abrir o cuando no trae fecha de caducidad (p. ej. fruta, verdura, pan). Solo si el usuario habla de duración sin mencionar la apertura ("dura una semana", "aguanta 5 días"). Convierte semanas a 7 días y meses a 30. Los números pueden venir en letras ("dos" = 2). Si no lo dice, 0.
- "openedShelfLifeDays": días que dura UNA VEZ ABIERTO. Es esta, y no la anterior, siempre que el usuario mencione abrir, abierto, abierta, "al abrir", "tras abrir", "después de abrir" o "una vez abierto" junto a una duración. Mismas conversiones. Si no lo dice, 0.
Ejemplos:
  "leche entera, dura cinco días una vez abierta" -> shelfLifeDays 0, openedShelfLifeDays 5.
  "la duración al abrir será de dos días" -> shelfLifeDays 0, openedShelfLifeDays 2.
  "manzanas, aguantan una semana" -> shelfLifeDays 7, openedShelfLifeDays 0.
  "tomate frito, sin abrir dura 6 meses y abierto 3 días" -> shelfLifeDays 180, openedShelfLifeDays 3.
Si el producto no es comestible, "shelfLifeDays" y "openedShelfLifeDays" son 0.
- "emoji": un único emoji que represente el producto, o cadena vacía si no hay uno razonable.
Salvo la ubicación, no inventes datos que el usuario no haya dicho. Si el texto no menciona ningún producto, devuelve "name" vacío.`

const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'category', 'location', 'shelfLifeDays', 'openedShelfLifeDays', 'emoji'],
  properties: {
    name: { type: 'string' },
    category: { type: 'string', enum: ['food', 'non_food', ''] },
    location: { type: 'string' },
    shelfLifeDays: { type: 'integer' },
    openedShelfLifeDays: { type: 'integer' },
    emoji: { type: 'string' },
  },
} as const

const resultSchema = z.object({
  name: z.string(),
  category: z.enum(['food', 'non_food', '']),
  location: z.string(),
  shelfLifeDays: z.number(),
  openedShelfLifeDays: z.number(),
  emoji: z.string(),
})

const toDays = (n: number) => (Number.isFinite(n) && n >= 1 && n <= 3650 ? Math.round(n) : null)

export async function parseProductVoice(text: string, locationNames: string[]): Promise<VoiceProduct> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'AI_NOT_CONFIGURED' })
  }

  let response: Response
  try {
    response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: PROMPT },
          { role: 'user', content: JSON.stringify({ text, locations: locationNames }) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'voice_product', strict: true, schema: RESPONSE_SCHEMA },
        },
      }),
    })
  } catch (error) {
    console.error('Voice AI error', error)
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'VOICE_PARSE_FAILED' })
  }

  if (!response.ok) {
    console.error('Voice AI error', response.status, await response.text())
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'VOICE_PARSE_FAILED' })
  }

  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] }
  const content = body.choices?.[0]?.message?.content
  const parsed = resultSchema.safeParse(content ? JSON.parse(content) : null)
  const name = parsed.success ? parsed.data.name.trim().slice(0, 80) : ''
  if (!parsed.success || name.length === 0) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'VOICE_PARSE_FAILED' })
  }

  const data = parsed.data
  return {
    name,
    category: data.category || null,
    location: data.location.trim() || null,
    shelfLifeDays: data.category === 'non_food' ? null : toDays(data.shelfLifeDays),
    openedShelfLifeDays: data.category === 'non_food' ? null : toDays(data.openedShelfLifeDays),
    emoji: data.emoji.trim() || null,
  }
}
