import { NextResponse } from 'next/server';
import { modoDatos, resetDb } from '@/data/store';
import { loginActivo } from '@/server/config';

/** Restaura los datos de ejemplo (fechas relativas a hoy). Solo en la demo abierta. */
export function POST() {
  if (loginActivo() || modoDatos() === 'mongo') return NextResponse.json({ error: 'Solo disponible en la demo abierta.' }, { status: 403 });
  resetDb();
  return NextResponse.json({ ok: true });
}
