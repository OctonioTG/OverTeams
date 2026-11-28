/**
 * Cliente de WhatsApp Cloud API (Meta). Solo se usa si hay credenciales:
 *   WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN
 *   (opcional) WHATSAPP_API_VERSION
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Boton } from '@/core/types';

const VERSION_POR_DEFECTO = 'v23.0';

export function whatsappConfigurado(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

function url(ruta: string): string {
  return `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || VERSION_POR_DEFECTO}/${ruta}`;
}

function encabezados(): Record<string, string> {
  return { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' };
}

/** Verifica que el webhook venga de Meta (firma X-Hub-Signature-256 con el App Secret). */
export function firmaValida(cuerpo: string, firma: string | null, secreto = process.env.WHATSAPP_APP_SECRET): boolean {
  if (!secreto || !firma?.startsWith('sha256=')) return false;
  const esperada = Buffer.from(`sha256=${createHmac('sha256', secreto).update(cuerpo).digest('hex')}`);
  const recibida = Buffer.from(firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

/** Solo dígitos: así espera Meta el destinatario. */
export function soloDigitos(numero: string): string {
  return numero.replace(/\D/g, '');
}

function recortar(texto: string, max: number): string {
  return texto.length <= max ? texto : `${texto.slice(0, max - 1)}…`;
}

/** Id de botón: dice qué mensaje del bot se respondió y qué opción se eligió. */
export function idDeBoton(chatId: string, indice: number): string {
  return `b:${chatId}:${indice}`;
}

export function leerIdDeBoton(id: string): { chatId: string; indice: number } | null {
  const m = /^b:(.+):(\d+)$/.exec(id);
  return m ? { chatId: m[1], indice: Number(m[2]) } : null;
}

/**
 * Arma el cuerpo del mensaje para la API. Con 1–3 opciones usa botones; con más,
 * una lista (máx. 10 opciones). Respeta los límites de largo de WhatsApp.
 */
export function cuerpoMensaje(to: string, texto: string, opciones: { imageUrl?: string; botones?: Boton[]; chatId?: string } = {}): Record<string, unknown> {
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to: soloDigitos(to) };
  const botones = opciones.botones ?? [];
  if (botones.length && opciones.chatId) {
    const cuerpo = recortar(texto || 'Elige una opción', 1024);
    if (botones.length <= 3) {
      return {
        ...base,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: cuerpo },
          action: { buttons: botones.map((b, i) => ({ type: 'reply', reply: { id: idDeBoton(opciones.chatId!, i), title: recortar(b.label, 20) } })) },
        },
      };
    }
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: cuerpo },
        action: {
          button: 'Elegir',
          sections: [{ title: 'Opciones', rows: botones.slice(0, 10).map((b, i) => ({ id: idDeBoton(opciones.chatId!, i), title: recortar(b.label, 24) })) }],
        },
      },
    };
  }
  return { ...base, type: 'text', text: { body: recortar(texto, 4096), preview_url: false } };
}

/** Manda un mensaje y devuelve el id que le asignó WhatsApp (wamid). */
export async function enviarWhatsapp(cuerpo: Record<string, unknown>): Promise<string | null> {
  const r = await fetch(url(`${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`), { method: 'POST', headers: encabezados(), body: JSON.stringify(cuerpo) });
  const data = (await r.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } };
  if (!r.ok) {
    // 131047: pasaron más de 24 h desde el último mensaje de esa persona; solo se permiten plantillas aprobadas.
    throw new Error(`WhatsApp respondió ${r.status}: ${data.error?.message ?? 'sin detalle'} (código ${data.error?.code ?? '?'})`);
  }
  return data.messages?.[0]?.id ?? null;
}

/** Marca el mensaje recibido como leído (palomitas azules). */
export async function marcarLeido(wamid: string): Promise<void> {
  await fetch(url(`${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`), {
    method: 'POST',
    headers: encabezados(),
    body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: wamid }),
  }).catch(() => undefined);
}

/** Descarga un archivo (foto o audio) que alguien mandó. Los enlaces de Meta caducan, por eso se pide por id. */
export async function descargarMedio(mediaId: string): Promise<{ datos: ArrayBuffer; tipo: string } | null> {
  const info = await fetch(url(mediaId), { headers: encabezados() });
  if (!info.ok) return null;
  const { url: enlace, mime_type } = (await info.json()) as { url?: string; mime_type?: string };
  if (!enlace) return null;
  const archivo = await fetch(enlace, { headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` } });
  if (!archivo.ok) return null;
  return { datos: await archivo.arrayBuffer(), tipo: mime_type ?? archivo.headers.get('content-type') ?? 'application/octet-stream' };
}
