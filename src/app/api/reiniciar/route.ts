import { NextResponse } from 'next/server';
import { resetDb } from '@/data/store';
import { loginActivo } from '@/server/config';

/** Restaura los datos de ejemplo (fechas relativas a hoy). Solo en la demo abierta. */
export function POST() {
  if (loginActivo()) return NextResponse.json({ error: 'No disponible con login activo.' }, { status: 403 });
  resetDb();
  return NextResponse.json({ ok: true });
}
