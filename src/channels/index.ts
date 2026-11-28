import type { ChannelId } from '@/core/types';
import { discordAdapter } from './discord';
import { emailAdapter } from './email';
import { repoAdapter } from './repo';
import { teamsAdapter } from './teams';
import { telegramAdapter } from './telegram';
import type { ChannelAdapter } from './types';
import { webAdapter } from './web';
import { whatsappAdapter } from './whatsapp';

/** Se arma al llamarse (no al importar) para evitar problemas de orden de carga entre módulos. */
export function getAdapter(channel: ChannelId): ChannelAdapter {
  const adapters: Record<ChannelId, ChannelAdapter> = {
    whatsapp: whatsappAdapter,
    discord: discordAdapter,
    teams: teamsAdapter,
    telegram: telegramAdapter,
    email: emailAdapter,
    web: webAdapter,
    repo: repoAdapter,
  };
  return adapters[channel];
}

export const NOMBRE_CANAL: Record<ChannelId, string> = {
  whatsapp: 'WhatsApp',
  discord: 'Discord',
  teams: 'Teams',
  telegram: 'Telegram',
  email: 'Correo',
  web: 'Web',
  repo: 'Repositorio',
};
