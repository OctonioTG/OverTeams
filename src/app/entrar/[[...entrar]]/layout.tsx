import type { ReactNode } from 'react';
import { exigirLoginActivo } from '@/server/acceso';

export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: ReactNode }) {
  exigirLoginActivo();
  return children;
}
