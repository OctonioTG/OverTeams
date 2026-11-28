/**
 * Telegram (simulado). El formato imita un Update de la Bot API.
 *
 * CONECTAR AQUÍ (bot de Telegram):
 *  - Crear el bot con @BotFather y registrar el webhook con setWebhook → POST /api/webhooks/telegram.
 *  - Fotos: message.photo[] (getFile para descargar); notas de voz: message.voice.
 *  - send: sendMessage con reply_markup.inline_keyboard para los botones.
 */
import { nuevoId } from '@/core/ids';
import { envioSimulado, texto } from './simulado';
import type { ChannelAdapter, IncomingEvent } from './types';

export type TelegramRaw = {
  workspaceId: string;
  message: { from: { username: string }; text?: string; caption?: string; photoUrl?: string; voiceUrl?: string; transcripcionDemo?: string };
};

export const telegramAdapter: ChannelAdapter = {
  channel: 'telegram',
  toIncoming(raw): IncomingEvent {
    const u = raw as TelegramRaw;
    const m = u.message;
    return {
      id: nuevoId('ev'),
      channel: 'telegram',
      senderIdentity: m.from.username,
      workspaceId: u.workspaceId,
      kind: 'mensaje',
      text: texto(m.text) ?? texto(m.caption),
      imageUrl: m.photoUrl,
      audioUrl: m.voiceUrl,
      meta: m.transcripcionDemo ? { transcripcionDemo: m.transcripcionDemo } : undefined,
      receivedAt: new Date(),
    };
  },
  send: (to, msg) => envioSimulado('telegram', to, msg),
};
