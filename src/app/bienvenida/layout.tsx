import type { ReactNode } from 'react';
import { exigirLoginActivo, exigirSesion } from '@/server/acceso';

export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: ReactNode }) {
  exigirLoginActivo();
  await exigirSesion();
  return children;
}
