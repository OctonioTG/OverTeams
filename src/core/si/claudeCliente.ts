/**
 * Cliente del modelo de lenguaje de la Súper Inteligencia (SI).
 * Soporta Claude (ANTHROPIC_API_KEY) y Gemini (GEMINI_API_KEY).
 * Pide la respuesta como JSON validado contra un esquema (salida estructurada).
 */
import Anthropic from '@anthropic-ai/sdk';

/** Modelo por defecto para Claude y Gemini; se puede cambiar con SI_MODELO. */
export const MODELO_POR_DEFECTO = 'claude-opus-5-5';
export const GEMINI_MODELO_POR_DEFECTO = 'gemini-3.8-flash';

let cliente: Anthropic | null = null;

export function claudeDisponible(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY);
}

function obtenerCliente(): Anthropic {
  cliente ??= new Anthropic();
  return cliente;
}

export class RespuestaSiInvalida extends Error {}

async function pedirJsonGemini<T>(system: string, mensaje: string, schema: Record<string, unknown>): Promise<T> {
  const modelo = process.env.SI_MODELO || GEMINI_MODELO_POR_DEFECTO;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY!)}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: mensaje }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
      },
    }),
  });
  const data = (await r.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
    error?: { message?: string };
  };
  if (!r.ok) throw new RespuestaSiInvalida(`Gemini respondió ${r.status}: ${data.error?.message ?? 'sin detalle'}`);
  const texto = data.candidates?.[0]?.content?.parts?.find((p) => typeof p.text === 'string')?.text;
  if (!texto) throw new RespuestaSiInvalida('Respuesta de Gemini sin texto');
  return JSON.parse(texto) as T;
}

export async function pedirJson<T>(system: string, mensaje: string, schema: Record<string, unknown>): Promise<T> {
  if (!process.env.ANTHROPIC_API_KEY && process.env.GEMINI_API_KEY) {
    return pedirJsonGemini<T>(system, mensaje, schema);
  }
  const respuesta = await obtenerCliente().beta.messages.create({
    model: process.env.SI_MODELO || MODELO_POR_DEFECTO,
    max_tokens: 4000,
    // Clasificar mensajes es una tarea corta: poco esfuerzo basta y responde rápido.
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    // Si el modelo declina por políticas, la API reintenta con otro modelo.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content: mensaje }],
  });
  if (respuesta.stop_reason === 'refusal') throw new RespuestaSiInvalida('La SI declinó responder');
  if (respuesta.stop_reason === 'max_tokens') throw new RespuestaSiInvalida('Respuesta incompleta');
  const texto = respuesta.content.find((b) => b.type === 'text');
  if (!texto || texto.type !== 'text') throw new RespuestaSiInvalida('Respuesta sin texto');
  return JSON.parse(texto.text) as T;
}
