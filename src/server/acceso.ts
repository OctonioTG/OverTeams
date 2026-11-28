import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { loginActivo } from './config';

/** En páginas protegidas: sin sesión, manda a /entrar. En la demo abierta no hace nada. */
export async function exigirSesion(): Promise<void> {
  if (!loginActivo()) return;
  const { userId } = await auth();
  if (!userId) redirect('/entrar');
}

/** Pantallas que solo existen con login (entrar, registro, bienvenida): sin Clerk, al dashboard. */
export function exigirLoginActivo(): void {
  if (!loginActivo()) redirect('/dashboard');
}
