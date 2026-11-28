'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback } from 'react';
import { AppShell } from '@/components/AppShell';
import type { Vista } from '@/components/dashboard/comun';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { AppProvider } from '@/components/estado-app';

function vistaDesdeUrl(params: URLSearchParams): Vista {
  const nombre = params.get('vista');
  if (nombre === 'proyecto' && params.get('id')) return { nombre: 'proyecto', id: params.get('id')! };
  if (nombre === 'integrantes' || nombre === 'calendario' || nombre === 'configuracion') return { nombre };
  return { nombre: 'general' };
}

function Contenido() {
  const params = useSearchParams();
  const router = useRouter();
  const vista = vistaDesdeUrl(new URLSearchParams(params.toString()));
  const navegar = useCallback(
    (v: Vista) => {
      const q = new URLSearchParams();
      if (v.nombre !== 'general') q.set('vista', v.nombre);
      if (v.nombre === 'proyecto') q.set('id', v.id);
      router.push(`/dashboard${q.size ? `?${q}` : ''}`);
      window.scrollTo({ top: 0 });
    },
    [router],
  );
  return (
    <AppShell vista={vista} navegar={navegar}>
      <Dashboard vista={vista} navegar={navegar} />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <AppProvider>
      <Suspense>
        <Contenido />
      </Suspense>
    </AppProvider>
  );
}
