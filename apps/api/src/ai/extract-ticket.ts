import { TRPCError } from '@trpc/server'
import { z } from 'zod'

// Lee un ticket de supermercado con un modelo de visión y devuelve sus líneas de producto.
// Todo el proveedor de IA vive en este archivo: cambiar de modelo o de proveedor solo toca aquí.

export type TicketLine = { name: string; quantity: number }

const MODEL = process.env.OPENAI_MODEL ?? 'gpt-5-mini'

const PROMPT = `Eres un transcriptor de tickets de supermercado españoles. Del ticket de la imagen devuelve las líneas de productos comprados, transcritas TAL CUAL están impresas. No eres un asistente que interpreta: solo copias lo que se ve.
Cómo transcribir (lo más importante):
- "name": copia el texto impreso carácter a carácter. NO lo interpretes, NO lo corrijas, NO lo completes, NO expandas abreviaturas ni siglas, NO lo traduzcas y NO lo cambies por lo que crees que es el producto. Si pone "CHO" escribes "CHO", no "chocolate"; si pone "M.COCIDO" escribes "M.COCIDO"; si pone "EXTRAFINO" no lo separes en dos palabras.
- Conserva tal cual las mayúsculas, los números, las unidades y los símbolos (%, kg, L, g, x, /, ., ,). Un número seguido de "%" es un porcentaje, no unidades de peso. No conviertas ni inventes unidades.
- Una palabra corta o rara sigue siendo lo que está impreso: no la sustituyas por una palabra más habitual que se le parezca.
- Si un carácter es dudoso, decide por el resto de la misma palabra: dentro de una cifra son números y dentro de una palabra son letras (se confunden I/1, O/0, S/5, B/8). Si no se lee, transcribe lo que se ve y no inventes.
- Si el nombre de un producto continúa en el renglón de abajo, únelo en una sola línea.
- No repitas líneas ni añadas ninguna que no esté impresa.
- "quantity": número de unidades (entero, mínimo 1), solo si el ticket lo indica claramente. Los productos al peso o a granel cuentan como 1.
- Ignora totales, IVA, descuentos, forma de pago, datos de la tienda, puntos y cualquier línea que no sea un producto.
- Si la imagen no es un ticket o no se lee nada, devuelve la lista vacía.`

const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['lines'],
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'quantity'],
        properties: {
          name: { type: 'string' },
          quantity: { type: 'integer' },
        },
      },
    },
  },
} as const

const resultSchema = z.object({
  lines: z.array(z.object({ name: z.string(), quantity: z.number() })),
})

// Cuando el ticket va en varias fotos, cada una continúa la anterior: se le pasan todas las líneas ya
// leídas (en orden) para que encuentre dónde acaba lo anterior y no repita el solape entre fotos.
const continuation = (previousLines: string[]) =>
  `Esta imagen es la continuación de un ticket que ya has leído en parte. Estas son TODAS las líneas ya leídas, en orden:
${previousLines.map((line) => `- ${line}`).join('\n')}
Si esta imagen EMPIEZA repitiendo líneas porque las fotos se solapan, descarta solo ese tramo repetido del principio (las líneas seguidas que continúan justo donde acabó lo ya leído) y empieza por la primera línea nueva. A partir de ahí, TODAS las líneas son nuevas aunque tengan el mismo nombre que alguna ya leída: un ticket puede imprimir el mismo producto más de una vez.`

export async function extractTicket(
  imageBase64: string,
  mimeType: string,
  previousLines: string[] = [],
): Promise<TicketLine[]> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'AI_NOT_CONFIGURED' })
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: 'system', content: PROMPT },
        {
          role: 'user',
          content: [
            ...(previousLines.length > 0 ? [{ type: 'text', text: continuation(previousLines) }] : []),
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}`, detail: 'high' } },
          ],
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'ticket', strict: true, schema: RESPONSE_SCHEMA },
      },
    }),
  })

  if (!response.ok) {
    console.error('Ticket AI error', response.status, await response.text())
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'TICKET_READ_FAILED' })
  }

  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] }
  const content = body.choices?.[0]?.message?.content
  const parsed = resultSchema.safeParse(content ? JSON.parse(content) : null)
  if (!parsed.success) {
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'TICKET_READ_FAILED' })
  }

  return parsed.data.lines
    .map((line) => ({ name: line.name.trim(), quantity: Math.max(1, Math.round(line.quantity)) }))
    .filter((line) => line.name.length > 0)
}
