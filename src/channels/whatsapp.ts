/**
 * WhatsApp (simulado). El formato de entrada imita un mensaje de WhatsApp Cloud API.
 *
 * CONECTAR AQUÍ (WhatsApp Cloud API de Meta):
 *  - toIncoming: recibir el webhook POST /api/webhooks/whatsapp, validar la firma
 *    X-Hub-Signature-256 y leer entry[0].changes[0].value.messages[0].
 *  - Audios/imágenes: descargar el medio con GET /{media-id} y su URL temporal.
 *  - send: POST https://graph.facebook.com/v{versión}/{phone-number-id}/messages
 *    con type "text" o "interactive" (botones de respuesta, máx. 3).
 *  - Ventana de 24 h: fuera de las 24 h desde el último mensaje del usuario solo
 *    se pueden mandar PLANTILLAS aprobadas por Meta. Las notificaciones al PM
 *    (problema, etapa terminada, resumen del día) necesitarán plantillas como:
 *      "aviso_problema": "⚠️ {{1}} reportó un problema en {{2}}: {{3}}"
 *      "resumen_dia":    "🗒️ Resumen de {{1}}: {{2}}"
 */
import { nuevoId } from '@/core/ids';
import { envioSimulado, texto } from './simulado';
import type { ChannelAdapter, IncomingEvent } from './types';

export type WhatsappRaw = {
  from: string;
  workspaceId: string;
  type: 'text' | 'image' | 'audio';
  text?: { body: string };
  image?: { link: string; caption?: string };
  audio?: { link: string; transcripcionDemo?: string };
};

export const whatsappAdapter: ChannelAdapter = {
  channel: 'whatsapp',
  toIncoming(raw): IncomingEvent {
    const m = raw as WhatsappRaw;
    return {
      id: nuevoId('ev'),
      channel: 'whatsapp',
      senderIdentity: m.from,
      workspaceId: m.workspaceId,
      kind: 'mensaje',
      text: texto(m.text?.body) ?? texto(m.image?.caption),
      imageUrl: m.image?.link,
      audioUrl: m.audio?.link,
      meta: m.audio?.transcripcionDemo ? { transcripcionDemo: m.audio.transcripcionDemo } : undefined,
      receivedAt: new Date(),
    };
  },
  send: (to, msg) => envioSimulado('whatsapp', to, msg),
};
