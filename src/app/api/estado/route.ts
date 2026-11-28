import { NextResponse } from 'next/server';
import { conDb } from '@/data/store';
import { construirEstado } from '@/server/estado';
import { obtenerSesion, rechazarSinSesion, respuestaSinAcceso } from '@/server/sesion';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const ws = new URL(req.url).searchParams.get('ws');
  return conDb(async (db) => {
    const sesion = await obtenerSesion(db);
    if (sesion.tipo === 'demo') {
      if (!db.workspaces.length) return NextResponse.json({ error: 'La base está vacía. Carga datos con npm run db:ejemplos.' }, { status: 404 });
      return NextResponse.json(construirEstado(db, ws));
    }
    if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
    if (sesion.persona.membresias.length === 0) return NextResponse.json({ error: 'Todavía no perteneces a ningún espacio.', codigo: 'sin_persona' }, { status: 403 });
    return NextResponse.json(construirEstado(db, ws, new Date(), sesion.persona));
  });
}
