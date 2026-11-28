'use client';
import { useState } from 'react';
import { ChatPm } from '@/components/chat/ChatPm';
import { Simuladores } from '@/components/chat/Simuladores';
import type { Vista } from '@/components/dashboard/comun';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Encabezado } from '@/components/Encabezado';
import { DemoProvider } from '@/components/estado-demo';
import { cx } from '@/components/ui';

function PanelPm() {
  const [pestaña, setPestaña] = useState<'dashboard' | 'chat'>('dashboard');
  const [vista, setVista] = useState<Vista>({ nombre: 'general' });
  return (
    <div className="space-y-3">
      <div role="tablist" className="flex gap-1 rounded-lg border border-linea bg-superficie p-1 text-sm">
        {(
          [
            ['dashboard', 'Dashboard del PM'],
            ['chat', 'Chat del PM con el bot'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={pestaña === id} onClick={() => setPestaña(id)} className={cx('flex-1 rounded-md px-3 py-1.5', pestaña === id ? 'bg-pino font-medium text-white' : 'text-tenue hover:text-tinta')}>
            {label}
          </button>
        ))}
      </div>
      {pestaña === 'dashboard' ? <Dashboard vista={vista} navegar={setVista} /> : <ChatPm alto="h-[600px]" />}
    </div>
  );
}

export default function DemoPage() {
  const [lado, setLado] = useState<'simuladores' | 'pm'>('simuladores');
  return (
    <DemoProvider>
      <Encabezado />
      {/* En el celular se muestra un lado a la vez. */}
      <div className="mx-4 mt-3 flex gap-1 rounded-lg border border-linea bg-superficie p-1 text-sm lg:hidden">
        {(
          [
            ['simuladores', 'Integrantes'],
            ['pm', 'PM'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setLado(id)} className={cx('flex-1 rounded-md py-1.5', lado === id ? 'bg-pino-suave font-medium text-pino' : 'text-tenue')}>
            {label}
          </button>
        ))}
      </div>
      <main className="mx-auto grid max-w-[1600px] gap-5 px-4 py-4 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)]">
        <section aria-label="Simuladores de canales" className={cx(lado !== 'simuladores' && 'hidden lg:block')}>
          <h2 className="mb-2 text-sm font-semibold">Lo que mandan los integrantes</h2>
          <Simuladores />
        </section>
        <section aria-label="Vista del PM" className={cx('min-w-0', lado !== 'pm' && 'hidden lg:block')}>
          <h2 className="mb-2 text-sm font-semibold">Lo que ve el PM</h2>
          <PanelPm />
        </section>
      </main>
    </DemoProvider>
  );
}
