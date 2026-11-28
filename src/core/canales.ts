import type { ChannelId } from './types';

/** Nombre visible de cada canal (seguro para usarse en el navegador). */
export const NOMBRE_CANAL: Record<ChannelId, string> = {
  whatsapp: 'WhatsApp',
  discord: 'Discord',
  teams: 'Teams',
  telegram: 'Telegram',
  email: 'Correo',
  web: 'Web',
  repo: 'Repositorio',
};
