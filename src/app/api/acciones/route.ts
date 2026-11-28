import { NextResponse } from 'next/server';
import { revisarAlertas } from '@/core/alertas';
import { ejecutarAccion, type AccionDashboard } from '@/core/acciones';
import { puedeEjecutar } from '@/core/permisos';
import { conDb } from '@/data/store';
import { obtenerSesion, rechazarSinSesion, prohibido, respuestaSinAcceso } from '@/server/sesion';

export async function POST(req: Request) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const accion = (await req.json()) as AccionDashboard;
  return conDb(async (db) => {
    const sesion = await obtenerSesion(db);
    if (sesion.tipo !== 'demo') {
      if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
      if (!puedeEjecutar(db, sesion.persona, accion)) return prohibido('Solo un PM del espacio puede hacer este cambio.');
      // Al crear un espacio, quien lo crea queda como PM.
      if (accion.tipo === 'crear_espacio') accion.pmId = sesion.persona.id;
    }
    try {
      const r = ejecutarAccion(db, accion);
      for (const ws of db.workspaces) await revisarAlertas(db, ws.id, new Date());
      return NextResponse.json(r);
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 400 });
    }
  });
}
