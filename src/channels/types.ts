import type { Boton, ChannelId, ChatChannelId, IncomingEvent } from '@/core/types';

export type { IncomingEvent };

/** A quién se le manda un mensaje en una plataforma. */
export type ChannelIdentity = { personId: string; channel: ChatChannelId; address: string };

export type OutgoingMessage = {
  text: string;
  imageUrl?: string;
  imagenes?: string[];
  botones?: Boton[];
  workspaceId?: string;
  notificationId?: string;
};

/**
 * Interfaz única de las fuentes. Cada plataforma convierte sus mensajes o
 * eventos a IncomingEvent y sabe enviar respuestas (el repositorio no envía).
 */
export interface ChannelAdapter {
  channel: ChannelId;
  toIncoming(raw: unknown): IncomingEvent;
  send?(to: ChannelIdentity, msg: OutgoingMessage): Promise<void>;
}
