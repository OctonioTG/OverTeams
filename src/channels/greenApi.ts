/**
 * WhatsApp por Green-API (proveedor NO oficial: conecta un número normal
 * escaneando un código QR, como WhatsApp Web). Se usa si hay credenciales:
 *   GREENAPI_ID_INSTANCE, GREENAPI_API_TOKEN, GREENAPI_WEBHOOK_TOKEN
 *   (opcional) GREENAPI_API_URL
 *
 * Riesgo: WhatsApp puede bloquear números conectados con APIs no oficiales.
 * Usa un número exclusivo para el bot, nunca el personal.
 */
import { timingSafeEqual } from 'node:crypto';
import type { Boton } from '@/core/types';
import type { WhatsappMensaje } from './whatsapp';

export function greenConfigurado(): boolean {
  return Boolean(process.env.GREENAPI_ID_INSTANCE && process.env.GREENAPI_API_TOKEN);
}

function url(metodo: string): string {
  const base = (process.env.GREENAPI_API_URL || 'https://api.green-api.com').replace(/\/$/, '');
  return `${base}/waInstance${process.env.GREENAPI_ID_INSTANCE}/${metodo}/${process.env.GREENAPI_API_TOKEN}`;
}

/** "+52 55 1234 5678" → "525512345678@c.us" */
export function chatIdDe(numero: string): string {
  return numero.includes('@') ? numero : `${numero.replace(/\D/g, '')}@c.us`;
}

/**
 * Las APIs no oficiales no manejan bien los botones: las opciones van numeradas
 * y la persona contesta con el número (o el texto de la opción).
 */
export function textoConOpciones(texto: string, botones: Boton[] = []): string {
  if (!botones.length) return texto;
  const lista = botones.map((b, i) => `*${i + 1}.* ${b.label}`).join('\n');
  return `${texto}\n\n${lista}\n\n_Responde con el número de tu opción._`;
}

async function llamar(metodo: string, cuerpo: Record<string, unknown>): Promise<string | null> {
  const r = await fetch(url(metodo), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const data = (await r.json().catch(() => ({}))) as { idMessage?: string; message?: string };
  if (!r.ok) throw new Error(`Green-API respondió ${r.status}: ${data.message ?? 'sin detalle'}`);
  return data.idMessage ?? null;
}

/** Manda un mensaje y devuelve su id (para reconocer cuando alguien lo cite al responder). */
export function enviarTextoGreen(numero: string, texto: string): Promise<string | null> {
  return llamar('sendMessage', { chatId: chatIdDe(numero), message: texto.slice(0, 20000) });
}

/** Manda una foto por enlace público (con el texto como pie). */
export function enviarArchivoGreen(numero: string, urlArchivo: string, pie: string): Promise<string | null> {
  const nombre = urlArchivo.split('?')[0].split('/').pop() || 'foto.jpg';
  return llamar('sendFileByUrl', { chatId: chatIdDe(numero), urlFile: urlArchivo, fileName: /\.\w+$/.test(nombre) ? nombre : `${nombre}.jpg`, caption: pie.slice(0, 1024) });
}

/** Green-API manda "Authorization: Bearer <token>" si se configuró el Webhook URL Token. */
export function webhookAutorizado(encabezado: string | null, token = process.env.GREENAPI_WEBHOOK_TOKEN): boolean {
  if (!token || !encabezado) return false;
  const recibido = encabezado.replace(/^(Bearer|Basic)\s+/i, '').trim();
  const a = Buffer.from(recibido);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

type ArchivoGreen = { downloadUrl?: string; caption?: string; mimeType?: string; fileName?: string };

export type WebhookGreen = {
  typeWebhook?: string;
  idMessage?: string;
  timestamp?: number;
  senderData?: { chatId?: string; sender?: string; senderName?: string };
  messageData?: {
    typeMessage?: string;
    textMessageData?: { textMessage?: string };
    extendedTextMessageData?: { text?: string; stanzaId?: string };
    fileMessageData?: ArchivoGreen;
  };
};

/**
 * Convierte la notificación de Green-API al mismo formato que usa el webhook
 * oficial de Meta, para reutilizar todo el procesamiento. null = no es un
 * mensaje entrante de una persona (estados, grupos, mensajes propios…).
 */
export function aMensajeWhatsapp(n: WebhookGreen): WhatsappMensaje | null {
  if (n.typeWebhook !== 'incomingMessageReceived') return null;
  const chat = n.senderData?.chatId ?? n.senderData?.sender ?? '';
  if (!chat.endsWith('@c.us')) return null; // se ignoran grupos
  const d = n.messageData ?? {};
  const base: WhatsappMensaje = {
    id: n.idMessage,
    from: chat.replace(/@c\.us$/, ''),
    timestamp: n.timestamp ? String(n.timestamp) : undefined,
    type: 'text',
  };
  const archivo = d.fileMessageData;
  switch (d.typeMessage) {
    case 'textMessage':
      return { ...base, text: { body: d.textMessageData?.textMessage ?? '' } };
    case 'extendedTextMessage':
      return { ...base, text: { body: d.extendedTextMessageData?.text ?? '' } };
    case 'quotedMessage':
      return { ...base, text: { body: d.extendedTextMessageData?.text ?? '' }, context: d.extendedTextMessageData?.stanzaId ? { id: d.extendedTextMessageData.stanzaId } : undefined };
    case 'imageMessage':
      return { ...base, type: 'image', image: { link: archivo?.downloadUrl, caption: archivo?.caption } };
    case 'audioMessage':
      return { ...base, type: 'audio', audio: { link: archivo?.downloadUrl } };
    case 'videoMessage':
    case 'documentMessage':
      return { ...base, type: 'document', document: { caption: archivo?.caption, filename: archivo?.fileName } };
    default:
      return null;
  }
}
