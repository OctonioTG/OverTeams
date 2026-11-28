/**
 * Discord (simulado). El formato imita el objeto Message de Discord.
 *
 * CONECTAR AQUÍ (bot de Discord):
 *  - Crear una aplicación con bot, intent MESSAGE_CONTENT, y escuchar MESSAGE_CREATE
 *    por el Gateway (discord.js) en un proceso aparte que llame al núcleo.
 *  - Adjuntos: message.attachments[].url (imagen) o audio (.ogg de notas de voz).
 *  - send: canal.send() con componentes de botones (ActionRow + Button).
 */
import { nuevoId } from '@/core/ids';
import { envioSimulado, texto } from './simulado';
import type { ChannelAdapter, IncomingEvent } from './types';

export type DiscordRaw = {
  author: { username: string };
  content: string;
  guildWorkspaceId: string;
  attachments?: { url: string; content_type: string; transcripcionDemo?: string }[];
};

export const discordAdapter: ChannelAdapter = {
  channel: 'discord',
  toIncoming(raw): IncomingEvent {
    const m = raw as DiscordRaw;
    const imagen = m.attachments?.find((a) => a.content_type.startsWith('image/'));
    const audio = m.attachments?.find((a) => a.content_type.startsWith('audio/'));
    return {
      id: nuevoId('ev'),
      channel: 'discord',
      senderIdentity: m.author.username,
      workspaceId: m.guildWorkspaceId,
      kind: 'mensaje',
      text: texto(m.content),
      imageUrl: imagen?.url,
      audioUrl: audio?.url,
      meta: audio?.transcripcionDemo ? { transcripcionDemo: audio.transcripcionDemo } : undefined,
      receivedAt: new Date(),
    };
  },
  send: (to, msg) => envioSimulado('discord', to, msg),
};
