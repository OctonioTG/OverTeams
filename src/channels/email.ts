/**
 * Correo (simulado).
 *
 * CONECTAR AQUÍ (correo entrante):
 *  - Usar un servicio de "inbound parse" (SendGrid, Mailgun, Postmark) que haga
 *    POST /api/webhooks/email con remitente, asunto, cuerpo y adjuntos.
 *  - send: SMTP o la API del proveedor; los botones se convierten en enlaces.
 */
import { nuevoId } from '@/core/ids';
import { envioSimulado, texto } from './simulado';
import type { ChannelAdapter, IncomingEvent } from './types';

export type EmailRaw = { from: string; workspaceId: string; subject?: string; body?: string; attachments?: { url: string; type: string }[] };

export const emailAdapter: ChannelAdapter = {
  channel: 'email',
  toIncoming(raw): IncomingEvent {
    const e = raw as EmailRaw;
    const imagen = e.attachments?.find((a) => a.type.startsWith('image/'));
    return {
      id: nuevoId('ev'),
      channel: 'email',
      senderIdentity: e.from,
      workspaceId: e.workspaceId,
      kind: 'mensaje',
      text: texto([e.subject, e.body].filter(Boolean).join('. ')),
      imageUrl: imagen?.url,
      receivedAt: new Date(),
    };
  },
  send: (to, msg) => envioSimulado('email', to, msg),
};
