/** Un botón del bot fue presionado (aclaraciones del integrante o confirmaciones del PM). */
import { NextResponse } from 'next/server';
import { esPmDe } from '@/core/permisos';
import { resolverAclaracion } from '@/core/pipeline';
import { botonPm } from '@/core/pmChat';
import type { BotonPayload } from '@/core/types';
import { conDb } from '@/data/store';
import { obtenerSesion, rechazarSinSesion, prohibido, respuestaSinAcceso } from '@/server/sesion';

/** Con Claude, interpretar un mensaje puede tardar varios segundos. */
export const maxDuration = 60;

export async function POST(req: Request) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const { messageId, personId, payload } = (await req.json()) as { messageId: string; personId: string; payload: BotonPayload };
  return conDb(async (db) => {
    const mensaje = db.chat.find((c) => c.id === messageId);
    const esAclaracion = payload.tipo === 'aclarar_proyecto' || payload.tipo === 'aclarar_elemento';

    const sesion = await obtenerSesion(db);
    if (sesion.tipo !== 'demo') {
      if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
      const yo = sesion.persona;
      // Los botones del PM son suyos; las aclaraciones de integrantes solo las simula un PM de ese espacio.
      if (!mensaje || mensaje.personId !== personId) return prohibido();
      if (!esAclaracion && personId !== yo.id) return prohibido();
      if (esAclaracion && !(mensaje.workspaceId && esPmDe(yo, mensaje.workspaceId))) return prohibido();
    }

    if (mensaje?.botonesUsados) return NextResponse.json({ ok: false, error: 'Ya se respondió' }, { status: 409 });
    if (mensaje) mensaje.botonesUsados = true;
    const etiqueta = mensaje?.botones?.find((b) => JSON.stringify(b.payload) === JSON.stringify(payload))?.label;
    // La elección aparece en la conversación como respuesta de la persona.
    if (mensaje && etiqueta) {
      db.chat.push({ id: `${messageId}-r`, personId, channel: mensaje.channel, direction: 'in', text: etiqueta, workspaceId: mensaje.workspaceId, createdAt: new Date().toISOString() });
    }
    if (esAclaracion) await resolverAclaracion(db, payload);
    else await botonPm(db, personId, payload);
    return NextResponse.json({ ok: true });
  });
}
