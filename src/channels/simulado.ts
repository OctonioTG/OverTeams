/**
 * Envío simulado: en la demo, "mandar" un mensaje es guardarlo en la bitácora
 * de conversación que muestran los simuladores. Cada adaptador real
 * reemplazará esta función por la llamada a la API de su plataforma.
 */
import { nuevoId } from '@/core/ids';
import type { ChatChannelId } from '@/core/types';
import { mutate } from '@/data/store';
import type { ChannelIdentity, OutgoingMessage } from './types';

export async function envioSimulado(channel: ChatChannelId, to: ChannelIdentity, msg: OutgoingMessage): Promise<void> {
  mutate((db) => {
    db.chat.push({
      id: nuevoId('ch'),
      personId: to.personId,
      channel,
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
}

export function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() ? valor : undefined;
}
