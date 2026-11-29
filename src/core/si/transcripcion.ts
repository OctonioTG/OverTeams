/**
 * Transcripción de audios (notas de voz de WhatsApp) con Gemini.
 *
 * - En la demo, el audio simulado ya trae su texto en `meta.transcripcionDemo`.
 * - En producción, si hay GEMINI_API_KEY, se descarga el audio y Gemini lo
 *   convierte a texto. Sin clave, el audio se adjunta pero no se interpreta.
 */
import type { IncomingEvent } from '../types';
import { GEMINI_MODELO_POR_DEFECTO } from './claudeCliente';

/** 18 MB: el envío a Gemini va en el mismo mensaje; las notas de voz pesan mucho menos. */
const MAX_BYTES = 18 * 1024 * 1024;

export function transcripcionDisponible(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export async function transcribirAudio(ev: IncomingEvent): Promise<string | undefined> {
  if (!ev.audioUrl) return undefined;
  const demo = ev.meta?.transcripcionDemo;
  if (typeof demo === 'string') return demo;
  return transcribirDesdeUrl(ev.audioUrl);
}

/** Descarga un audio (de un enlace directo o del proxy de medios de WhatsApp) y lo transcribe. */
export async function transcribirDesdeUrl(audioUrl: string): Promise<string | undefined> {
  if (!transcripcionDisponible()) return undefined;
  try {
    const { datos, tipo } = await descargarAudio(audioUrl);
    if (datos.byteLength === 0 || datos.byteLength > MAX_BYTES) return undefined;
    return await transcribirConGemini(datos, tipo);
  } catch (e) {
    console.warn('[audio] No se pudo transcribir la nota de voz:', (e as Error).message);
    return undefined;
  }
}

async function descargarAudio(audioUrl: string): Promise<{ datos: ArrayBuffer; tipo: string }> {
  // Meta no da enlaces públicos: hay que bajar el medio por su id con el token.
  const meta = /^\/api\/medios\/whatsapp\/(.+)$/.exec(audioUrl);
  if (meta) {
    const { descargarMedio } = await import('@/channels/whatsappApi');
    const m = await descargarMedio(meta[1]);
    if (!m) throw new Error('el audio ya no está disponible en WhatsApp');
    return { datos: m.datos, tipo: m.tipo };
  }
  const r = await fetch(audioUrl);
  if (!r.ok) throw new Error(`no se pudo descargar (${r.status})`);
  return { datos: await r.arrayBuffer(), tipo: r.headers.get('content-type') ?? 'audio/ogg' };
}

/** Tipos de audio que entiende Gemini; se normaliza el que manda WhatsApp. */
export function tipoParaGemini(tipo: string): string {
  const base = tipo.split(';')[0].trim().toLowerCase();
  if (base === 'audio/mpeg' || base === 'audio/mpga') return 'audio/mp3';
  if (base === 'audio/x-wav') return 'audio/wav';
  if (['audio/ogg', 'audio/mp3', 'audio/wav', 'audio/aac', 'audio/flac', 'audio/aiff', 'audio/m4a'].includes(base)) return base;
  return 'audio/ogg'; // las notas de voz de WhatsApp son ogg/opus
}

async function transcribirConGemini(datos: ArrayBuffer, tipo: string): Promise<string | undefined> {
  const modelo = process.env.SI_MODELO_AUDIO || process.env.SI_MODELO || GEMINI_MODELO_POR_DEFECTO;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY!)}`;
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { inline_data: { mime_type: tipoParaGemini(tipo), data: Buffer.from(datos).toString('base64') } },
          { text: 'Transcribe esta nota de voz en español de México. Devuelve solo el texto exacto de lo que se dice, sin comillas ni comentarios. Si no se entiende, responde una cadena vacía.' },
        ],
      },
    ],
  };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = (await r.json().catch(() => ({}))) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (!r.ok) throw new Error(`Gemini respondió ${r.status}: ${data.error?.message ?? 'sin detalle'}`);
  const texto = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  return texto || undefined;
}
