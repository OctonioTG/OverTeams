/** Primer acceso de un usuario sin invitación: crea su espacio o entra a los de ejemplo. */
import { NextResponse } from 'next/server';
import { crearEspacioPropio, unirseAEjemplos } from '@/core/cuentas';
import { conDb, usaDatosDeEjemplo } from '@/data/store';
import { datosUsuarioActual } from '@/server/sesion';

export async function POST(req: Request) {
  const usuario = await datosUsuarioActual();
  if (!usuario) return NextResponse.json({ error: 'Inicia sesión para continuar.' }, { status: 401 });
  if (!usuario.correos.length) return NextResponse.json({ error: 'Verifica tu correo en Clerk antes de continuar.' }, { status: 400 });
  const body = (await req.json()) as { tipo: 'crear_espacio'; nombre: string; templateId: string } | { tipo: 'ejemplos' };
  return conDb(async (db) => {
    if (body.tipo === 'ejemplos') {
      if (!usaDatosDeEjemplo(db)) return NextResponse.json({ error: 'No hay datos de ejemplo en esta instalación.' }, { status: 400 });
      unirseAEjemplos(db, usuario);
    } else {
      crearEspacioPropio(db, usuario, { nombre: body.nombre, templateId: body.templateId });
    }
    return NextResponse.json({ ok: true });
  });
}
