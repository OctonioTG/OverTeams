/**
 * Transcripción de audios.
 * En la demo el audio simulado ya trae su texto de ejemplo en `meta.transcripcionDemo`.
 * CONECTAR AQUÍ: un servicio de voz a texto real (descargar el audio del canal y transcribirlo).
 */
import type { IncomingEvent } from '../types';

export async function transcribirAudio(ev: IncomingEvent): Promise<string | undefined> {
  if (!ev.audioUrl) return undefined;
  const demo = ev.meta?.transcripcionDemo;
  return typeof demo === 'string' ? demo : undefined;
}
