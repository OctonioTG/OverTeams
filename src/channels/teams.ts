/**
 * Microsoft Teams (simulado). El formato imita una Activity de Bot Framework.
 *
 * CONECTAR AQUÍ (Azure Bot + Teams):
 *  - Registrar un Azure Bot, habilitar el canal de Teams y exponer POST /api/webhooks/teams
 *    con el adaptador de Bot Framework (CloudAdapter) para validar el token.
 *  - send: guardar la ConversationReference y usar continueConversation para
 *    mensajes proactivos; los botones van como Adaptive Card (Action.Submit).
 */
import { nuevoId } from '@/core/ids';
import { envioSimulado, texto } from './simulado';
import type { ChannelAdapter, IncomingEvent } from './types';

export type TeamsRaw = {
  from: { id: string; name?: string };
  text: string;
  tenantWorkspaceId: string;
  attachments?: { contentType: string; contentUrl: string; transcripcionDemo?: string }[];
};

export const teamsAdapter: ChannelAdapter = {
  channel: 'teams',
  toIncoming(raw): IncomingEvent {
    const a = raw as TeamsRaw;
    const imagen = a.attachments?.find((x) => x.contentType.startsWith('image/'));
    const audio = a.attachments?.find((x) => x.contentType.startsWith('audio/'));
    return {
      id: nuevoId('ev'),
      channel: 'teams',
      senderIdentity: a.from.id,
      workspaceId: a.tenantWorkspaceId,
      kind: 'mensaje',
      text: texto(a.text),
      imageUrl: imagen?.contentUrl,
      audioUrl: audio?.contentUrl,
      meta: audio?.transcripcionDemo ? { transcripcionDemo: audio.transcripcionDemo } : undefined,
      receivedAt: new Date(),
    };
  },
  send: (to, msg) => envioSimulado('teams', to, msg),
};
