/** Mensaje del PM al bot por su chat (consulta, acción o respuesta a una notificación). */
import { NextResponse } from 'next/server';
import { atenderPm } from '@/core/pmChat';
import { conDb } from '@/data/store';
import { obtenerSesion, rechazarSinSesion, prohibido, respuestaSinAcceso } from '@/server/sesion';

/** Con Claude, interpretar un mensaje puede tardar varios segundos. */
export const maxDuration = 60;

export async function POST(req: Request) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const body = (await req.json()) as { pmId: string; text: string; replyToNotificationId?: string };
  if (!body.text?.trim()) return NextResponse.json({ error: 'Mensaje vacío' }, { status: 400 });
  return conDb(async (db) => {
    const sesion = await obtenerSesion(db);
    let pmId = body.pmId;
    if (sesion.tipo !== 'demo') {
      if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
      pmId = sesion.persona.id; // con login, el PM siempre es quien inició sesión
      const notif = body.replyToNotificationId ? db.notifications.find((n) => n.id === body.replyToNotificationId) : undefined;
      if (body.replyToNotificationId && notif?.destinatarioId !== pmId) return prohibido();
    }
    try {
      const r = await atenderPm(db, pmId, body.text.trim(), { replyToNotificationId: body.replyToNotificationId });
      return NextResponse.json({ ok: true, respuesta: r.text });
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 400 });
    }
  });
}
