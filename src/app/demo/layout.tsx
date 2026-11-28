import type { ReactNode } from 'react';
import { exigirSesion } from '@/server/acceso';

export default async function Layout({ children }: { children: ReactNode }) {
  await exigirSesion();
  return children;
}
