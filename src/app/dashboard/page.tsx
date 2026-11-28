'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback } from 'react';
import { ChatPm } from '@/components/chat/ChatPm';
import type { Vista } from '@/components/dashboard/comun';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Encabezado } from '@/components/Encabezado';
import { DemoProvider } from '@/components/estado-demo';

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
    <main className="mx-auto grid max-w-[1600px] gap-5 px-4 py-4 2xl:grid-cols-[minmax(0,1fr)_400px]">
      <Dashboard vista={vista} navegar={navegar} />
      <aside className="hidden 2xl:block" aria-label="Chat del PM">
        <ChatPm alto="h-[640px]" />
      </aside>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <DemoProvider>
      <Encabezado />
      <Suspense>
        <Contenido />
      </Suspense>
    </DemoProvider>
  );
}
