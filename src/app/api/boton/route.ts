/** Un botón del bot fue presionado desde el dashboard (por ejemplo, confirmar una acción del PM). */
import { NextResponse } from 'next/server';
import { esAclaracion, presionarBoton } from '@/core/botones';
import { esPmDe } from '@/core/permisos';
import type { BotonPayload } from '@/core/types';
import { conDb } from '@/data/store';
import { obtenerSesion, prohibido, rechazarSinSesion, respuestaSinAcceso } from '@/server/sesion';

/** Con Claude, interpretar un mensaje puede tardar varios segundos. */
export const maxDuration = 60;

export async function POST(req: Request) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const { messageId, personId, payload } = (await req.json()) as { messageId: string; personId: string; payload: BotonPayload };
  return conDb(async (db) => {
    const mensaje = db.chat.find((c) => c.id === messageId);
    const sesion = await obtenerSesion(db);
    if (sesion.tipo !== 'demo') {
      if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
      const yo = sesion.persona;
      if (!mensaje || mensaje.personId !== personId) return prohibido();
      if (!esAclaracion(payload) && personId !== yo.id) return prohibido();
      if (esAclaracion(payload) && !(mensaje.workspaceId && esPmDe(yo, mensaje.workspaceId))) return prohibido();
    }
    const r = await presionarBoton(db, mensaje, personId, payload);
    if (r === 'ya_respondido') return NextResponse.json({ ok: false, error: 'Ya se respondió' }, { status: 409 });
    return NextResponse.json({ ok: r === 'ok' });
  });
}
