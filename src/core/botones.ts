/** Alguien tocó un botón del bot, desde el dashboard o desde WhatsApp. */
import { resolverAclaracion } from './pipeline';
import { botonPm } from './pmChat';
import type { BotonPayload, ChatMessage, Db } from './types';

export type ResultadoBoton = 'ok' | 'ya_respondido' | 'no_existe';

export function esAclaracion(p: BotonPayload): boolean {
  return p.tipo === 'aclarar_proyecto' || p.tipo === 'aclarar_elemento';
}

export async function presionarBoton(db: Db, mensaje: ChatMessage | undefined, personId: string, payload: BotonPayload, externoId?: string): Promise<ResultadoBoton> {
  if (!mensaje) return 'no_existe';
  if (mensaje.botonesUsados) return 'ya_respondido';
  mensaje.botonesUsados = true;
  const etiqueta = mensaje.botones?.find((b) => JSON.stringify(b.payload) === JSON.stringify(payload))?.label;
  // La elección queda en la conversación como respuesta de la persona.
  if (etiqueta) {
    db.chat.push({ id: `${mensaje.id}-r`, personId, channel: mensaje.channel, direction: 'in', text: etiqueta, workspaceId: mensaje.workspaceId, externoId, createdAt: new Date().toISOString() });
  }
  if (esAclaracion(payload)) await resolverAclaracion(db, payload);
  else await botonPm(db, personId, payload);
  return 'ok';
}
