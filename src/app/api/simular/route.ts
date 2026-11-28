/**
 * Entrada simulada de cualquier canal. En producción, cada plataforma tendrá
 * su propio webhook (/api/webhooks/<canal>) que hará exactamente esto mismo:
 * adapter.toIncoming(raw) → procesarEvento.
 * Con login, solo un PM puede simular mensajes de su propio espacio (para probar).
 */
import { NextResponse } from 'next/server';
import { getAdapter } from '@/channels';
import { esPmDe } from '@/core/permisos';
import { procesarEvento } from '@/core/pipeline';
import type { ChannelId } from '@/core/types';
import { conDb } from '@/data/store';
import { obtenerSesion, rechazarSinSesion, prohibido, respuestaSinAcceso } from '@/server/sesion';

/** Con Claude, interpretar un mensaje puede tardar varios segundos. */
export const maxDuration = 60;

export async function POST(req: Request) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const { channel, raw } = (await req.json()) as { channel: ChannelId; raw: unknown };
  const adapter = getAdapter(channel);
  if (!adapter) return NextResponse.json({ error: `Canal desconocido: ${channel}` }, { status: 400 });
  return conDb(async (db) => {
    const sesion = await obtenerSesion(db);
    const evento = adapter.toIncoming(raw);
    if (sesion.tipo !== 'demo') {
      if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
      if (!esPmDe(sesion.persona, evento.workspaceId)) return prohibido('Solo un PM del espacio puede usar los simuladores.');
    }
    const resultado = await procesarEvento(db, evento);
    return NextResponse.json({ ok: true, estado: resultado.evento.estado, respuesta: resultado.respuesta });
  });
}
