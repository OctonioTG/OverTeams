import { NextResponse } from 'next/server';
import { generarResumen } from '@/core/notificaciones';
import { esPmDe } from '@/core/permisos';
import { conDb } from '@/data/store';
import { obtenerSesion, rechazarSinSesion, prohibido, respuestaSinAcceso } from '@/server/sesion';

export async function POST(req: Request) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const body = (await req.json()) as { workspaceId: string; pmId: string };
  return conDb(async (db) => {
    const sesion = await obtenerSesion(db);
    let pmId = body.pmId;
    if (sesion.tipo !== 'demo') {
      if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
      if (!esPmDe(sesion.persona, body.workspaceId)) return prohibido();
      pmId = sesion.persona.id;
    }
    const texto = await generarResumen(db, body.workspaceId, pmId, new Date());
    return NextResponse.json({ ok: true, texto });
  });
}
