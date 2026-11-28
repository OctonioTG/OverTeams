import { NextResponse } from 'next/server';
import { revisarAlertas } from '@/core/alertas';
import { ejecutarAccion, type AccionDashboard } from '@/core/acciones';
import { getDb, saveDb } from '@/data/store';

export async function POST(req: Request) {
  const accion = (await req.json()) as AccionDashboard;
  const db = getDb();
  try {
    const r = ejecutarAccion(db, accion);
    for (const ws of db.workspaces) await revisarAlertas(db, ws.id, new Date());
    saveDb();
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
