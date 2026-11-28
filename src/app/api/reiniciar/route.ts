import { NextResponse } from 'next/server';
import { resetDb } from '@/data/store';

/** Restaura los datos de ejemplo (fechas relativas a hoy). */
export function POST() {
  resetDb();
  return NextResponse.json({ ok: true });
}
