import { NextResponse } from 'next/server';
import { getDb, saveDb } from '@/data/store';
import { construirEstado } from '@/server/estado';
import { obtenerSesion, respuestaSinAcceso } from '@/server/sesion';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const ws = new URL(req.url).searchParams.get('ws');
  const db = getDb();
  const sesion = await obtenerSesion(db);
  if (sesion.tipo === 'demo') return NextResponse.json(construirEstado(db, ws));
  if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
  if (sesion.persona.membresias.length === 0) return respuestaSinAcceso({ tipo: 'sin_persona', usuario: { clerkUserId: '', correos: [], nombre: '' } });
  saveDb(); // por si se ligó la cuenta en esta petición
  return NextResponse.json(construirEstado(db, ws, new Date(), sesion.persona));
}
