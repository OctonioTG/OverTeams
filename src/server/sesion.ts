/**
 * Sesión del usuario que hace la petición.
 * Sin claves de Clerk la app es una demo abierta ("demo").
 */
import { auth, currentUser } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { personaDeUsuario, type DatosUsuario } from '@/core/cuentas';
import type { Db, Person } from '@/core/types';
import { loginActivo } from './config';

export type Sesion =
  | { tipo: 'demo' }
  | { tipo: 'persona'; persona: Person }
  | { tipo: 'sin_persona'; usuario: DatosUsuario }
  | { tipo: 'sin_sesion' };

export async function datosUsuarioActual(): Promise<DatosUsuario | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const u = await currentUser();
  const correos = (u?.emailAddresses ?? []).filter((e) => e.verification?.status === 'verified').map((e) => e.emailAddress);
  const nombre = [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.username || '';
  return { clerkUserId: userId, correos, nombre };
}

/** Resuelve la sesión y, si es la primera vez que entra, liga su cuenta (modifica db). */
export async function obtenerSesion(db: Db): Promise<Sesion> {
  if (!loginActivo()) return { tipo: 'demo' };
  const { userId } = await auth();
  if (!userId) return { tipo: 'sin_sesion' };
  const ligada = db.people.find((p) => p.clerkUserId === userId);
  if (ligada) return { tipo: 'persona', persona: ligada };
  const usuario = await datosUsuarioActual();
  if (!usuario) return { tipo: 'sin_sesion' };
  const persona = personaDeUsuario(db, usuario);
  return persona ? { tipo: 'persona', persona } : { tipo: 'sin_persona', usuario };
}

export function respuestaSinAcceso(s: Sesion): NextResponse {
  if (s.tipo === 'sin_persona') return NextResponse.json({ error: 'Tu cuenta todavía no está dada de alta en ningún espacio.', codigo: 'sin_persona' }, { status: 403 });
  return NextResponse.json({ error: 'Inicia sesión para continuar.', codigo: 'sin_sesion' }, { status: 401 });
}

export const prohibido = (mensaje = 'No tienes permiso para esta acción.') => NextResponse.json({ error: mensaje, codigo: 'prohibido' }, { status: 403 });

/**
 * Rechaza de inmediato, sin leer la base, a quien no inició sesión.
 * Devuelve null si puede continuar (hay sesión o es la demo abierta).
 */
export async function rechazarSinSesion(): Promise<NextResponse | null> {
  if (!loginActivo()) return null;
  const { userId } = await auth();
  return userId ? null : respuestaSinAcceso({ tipo: 'sin_sesion' });
}
