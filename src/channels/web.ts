/** Formulario web propio (simulado): para quien no usa ninguna plataforma de chat. */
import { nuevoId } from '@/core/ids';
import { envioSimulado, texto } from './simulado';
import type { ChannelAdapter, IncomingEvent } from './types';

export type WebRaw = { personId: string; workspaceId: string; text?: string; imageUrl?: string };

export const webAdapter: ChannelAdapter = {
  channel: 'web',
  toIncoming(raw): IncomingEvent {
    const w = raw as WebRaw;
    return {
      id: nuevoId('ev'),
      channel: 'web',
      senderIdentity: w.personId,
      workspaceId: w.workspaceId,
      kind: 'mensaje',
      text: texto(w.text),
      imageUrl: w.imageUrl,
      receivedAt: new Date(),
    };
  },
  send: (to, msg) => envioSimulado('web', to, msg),
};
