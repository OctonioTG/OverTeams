import { NextResponse } from 'next/server';
import { generarResumen } from '@/core/notificaciones';
import { esPmDe } from '@/core/permisos';
import { getDb, saveDb } from '@/data/store';
import { obtenerSesion, prohibido, respuestaSinAcceso } from '@/server/sesion';

export async function POST(req: Request) {
  const body = (await req.json()) as { workspaceId: string; pmId: string };
  const db = getDb();
  const sesion = await obtenerSesion(db);
  let pmId = body.pmId;
  if (sesion.tipo !== 'demo') {
    if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
    if (!esPmDe(sesion.persona, body.workspaceId)) return prohibido();
    pmId = sesion.persona.id;
  }
  const texto = await generarResumen(db, body.workspaceId, pmId, new Date());
  saveDb();
  return NextResponse.json({ ok: true, texto });
}
