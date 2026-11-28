/**
 * Cliente de Claude (API de Anthropic) para la Súper Inteligencia (SI).
 * Solo se usa si existe ANTHROPIC_API_KEY. Pide la respuesta como JSON
 * validado contra un esquema (salida estructurada).
 */
import Anthropic from '@anthropic-ai/sdk';

/** Modelo por defecto; se puede cambiar con la variable SI_MODELO. */
export const MODELO_POR_DEFECTO = 'claude-opus-5-5';

let cliente: Anthropic | null = null;

export function claudeDisponible(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

function obtenerCliente(): Anthropic {
  cliente ??= new Anthropic();
  return cliente;
}

export class RespuestaSiInvalida extends Error {}

export async function pedirJson<T>(system: string, mensaje: string, schema: Record<string, unknown>): Promise<T> {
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
