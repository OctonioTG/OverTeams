/**
 * WhatsApp. Dos proveedores posibles (se usa el que tenga credenciales):
 *   - WhatsApp Cloud API de Meta (oficial): whatsappApi.ts
 *   - Green-API (no oficial, número normal con QR): greenApi.ts
 *
 * - toIncoming: convierte un mensaje del webhook de Meta (entry[].changes[].value.messages[])
 *   al formato único. Las fotos y audios se guardan como enlace a /api/medios/whatsapp/<id>.
 * - send: guarda el mensaje en la conversación y, si hay credenciales, lo manda por la API
 *   DESPUÉS de guardar los cambios (para no duplicar envíos si la petición se repite).
 *
 * Ventana de 24 h: fuera de las 24 h desde el último mensaje de la persona solo se pueden
 * mandar PLANTILLAS aprobadas por Meta. Las notificaciones al PM fuera de esa ventana
 * necesitarán plantillas como:
 *   "aviso_problema": "⚠️ {{1}} reportó un problema en {{2}}: {{3}}"
 *   "resumen_dia":    "🗒️ Resumen de {{1}}: {{2}}"
 */
import { nuevoId } from '@/core/ids';
import { alConfirmar, mutate } from '@/data/store';
import { texto } from './simulado';
import type { ChannelAdapter, IncomingEvent } from './types';
import { enviarArchivoGreen, enviarTextoGreen, greenConfigurado, textoConOpciones } from './greenApi';
import { cuerpoMensaje, enviarWhatsapp, soloDigitos, whatsappConfigurado } from './whatsappApi';

/** Mensaje tal como llega en el webhook de Meta. */
export type WhatsappMensaje = {
  id?: string;
  from: string;
  timestamp?: string;
  type: 'text' | 'image' | 'audio' | 'video' | 'document' | 'interactive' | 'button' | 'location' | 'sticker' | string;
  text?: { body: string };
  image?: { id?: string; link?: string; caption?: string; mime_type?: string };
  audio?: { id?: string; link?: string; transcripcionDemo?: string };
  video?: { id?: string; caption?: string };
  document?: { id?: string; caption?: string; filename?: string };
  interactive?: { type: string; button_reply?: { id: string; title: string }; list_reply?: { id: string; title: string } };
  button?: { text: string; payload?: string };
  context?: { id: string; from?: string };
  /** Solo en pruebas: espacio de trabajo al que va dirigido. */
  workspaceId?: string;
};

export function enlaceMedio(m: { id?: string; link?: string } | undefined): string | undefined {
  if (!m) return undefined;
  return m.link ?? (m.id ? `/api/medios/whatsapp/${m.id}` : undefined);
}

export const whatsappAdapter: ChannelAdapter = {
  channel: 'whatsapp',
  toIncoming(raw): IncomingEvent {
    const m = raw as WhatsappMensaje;
    const recibido = m.timestamp ? new Date(Number(m.timestamp) * 1000) : new Date();
    return {
      id: m.id ? `wa-${m.id}` : nuevoId('ev'),
      channel: 'whatsapp',
      senderIdentity: m.from,
      // Vacío: el núcleo lo deduce por los espacios del remitente.
      workspaceId: m.workspaceId ?? '',
      kind: 'mensaje',
      text: texto(m.text?.body) ?? texto(m.image?.caption) ?? texto(m.video?.caption) ?? texto(m.document?.caption) ?? texto(m.button?.text),
      imageUrl: enlaceMedio(m.image),
      audioUrl: enlaceMedio(m.audio),
      meta: { ...(m.audio?.transcripcionDemo ? { transcripcionDemo: m.audio.transcripcionDemo } : {}), ...(m.id ? { wamid: m.id } : {}) },
      receivedAt: Number.isNaN(recibido.getTime()) ? new Date() : recibido,
    };
  },
  async send(to, msg) {
    const chatId = nuevoId('ch');
    mutate((db) => {
      db.chat.push({
        id: chatId,
        personId: to.personId,
        channel: 'whatsapp',
        direction: 'out',
        text: msg.text,
        imageUrl: msg.imageUrl,
        imagenes: msg.imagenes,
        botones: msg.botones,
        notificationId: msg.notificationId,
        workspaceId: msg.workspaceId,
        createdAt: new Date().toISOString(),
      });
    });
    if (whatsappConfigurado()) {
      await alConfirmar(async () => {
        // Una foto que llegó por WhatsApp se puede reenviar por su id (con el texto como pie).
        const mediaId = /^\/api\/medios\/whatsapp\/(.+)$/.exec(msg.imageUrl ?? msg.imagenes?.[0] ?? '')?.[1];
        const cuerpo = mediaId && !msg.botones?.length
          ? { messaging_product: 'whatsapp', to: soloDigitos(to.address), type: 'image', image: { id: mediaId, caption: msg.text.slice(0, 1024) } }
          : cuerpoMensaje(to.address, msg.text, { botones: msg.botones, chatId });
        const wamid = await enviarWhatsapp(cuerpo);
        return wamid ? { chatId, externoId: wamid } : undefined;
      });
      return;
    }
    if (greenConfigurado()) {
      await alConfirmar(async () => {
        // Green-API solo puede mandar fotos con enlace público (las que llegaron por Green-API lo tienen).
        const foto = [msg.imageUrl, ...(msg.imagenes ?? [])].find((u) => u && /^https?:\/\//.test(u));
        const texto = textoConOpciones(msg.text, msg.botones);
        const id = foto && !msg.botones?.length ? await enviarArchivoGreen(to.address, foto, texto) : await enviarTextoGreen(to.address, texto);
        return id ? { chatId, externoId: id } : undefined;
      });
    }
  },
};
