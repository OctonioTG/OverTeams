/**
 * Envío de mensajes a personas por SU canal. El núcleo no sabe de plataformas:
 * pide el adaptador del canal y le entrega el mensaje.
 */
import { getAdapter } from '@/channels';
import type { OutgoingMessage } from '@/channels/types';
import { canalDe } from './identity';
import type { ChatChannelId, Db } from './types';

export async function enviarAPersona(db: Db, personId: string, msg: OutgoingMessage, canal?: ChatChannelId): Promise<ChatChannelId | null> {
  const persona = db.people.find((p) => p.id === personId);
  if (!persona) return null;
  const channel = canal ?? canalDe(persona, msg.workspaceId);
  const adapter = getAdapter(channel);
  if (!adapter.send) return null;
  await adapter.send({ personId, channel, address: persona.direccionesEnvio?.[channel] ?? persona.identidades[channel] ?? persona.id }, msg);
  return channel;
}
