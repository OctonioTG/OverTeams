'use client';
import { useDemo } from '../estado-demo';
import { cx } from '../ui';
import { Calendario } from './Calendario';
import type { Navegar, Vista } from './comun';
import { Configuracion } from './Configuracion';
import { General } from './General';
import { Integrantes } from './Integrantes';
import { Proyecto } from './Proyecto';

export function Dashboard({ vista, navegar }: { vista: Vista; navegar: Navegar }) {
  const { data, error } = useDemo();
  if (!data) return <p className="p-6 text-sm text-tenue">{error ? `No se pudo cargar: ${error}` : 'Cargando…'}</p>;
  const v = data.tpl.vocabulario;
  const pestañas: { vista: Vista; label: string }[] = [
    { vista: { nombre: 'general' }, label: 'General' },
    { vista: { nombre: 'integrantes' }, label: `Por ${v.integrante.toLowerCase()}` },
    { vista: { nombre: 'calendario' }, label: 'Calendario' },
    { vista: { nombre: 'configuracion' }, label: 'Configuración' },
  ];
  const activa = vista.nombre === 'proyecto' ? 'general' : vista.nombre;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">{data.workspace.nombre}</h1>
          <p className="text-xs text-tenue">
            {data.tpl.nombre} · {v.proyectos} → {v.elementos} · clasificado por la Súper Inteligencia (SI)
          </p>
        </div>
        <nav className="flex gap-1 overflow-x-auto rounded-lg border border-linea bg-superficie p-1 text-sm" aria-label="Vistas del dashboard">
          {pestañas.map((p) => (
            <button
              key={p.vista.nombre}
              onClick={() => navegar(p.vista)}
              className={cx('whitespace-nowrap rounded-md px-3 py-1', activa === p.vista.nombre ? 'bg-pino text-white' : 'text-tenue hover:text-tinta')}
              aria-current={activa === p.vista.nombre ? 'page' : undefined}
            >
              {p.label}
            </button>
          ))}
        </nav>
      </div>
      {vista.nombre === 'general' && <General data={data} navegar={navegar} />}
      {vista.nombre === 'proyecto' && <Proyecto id={vista.id} data={data} navegar={navegar} />}
      {vista.nombre === 'integrantes' && <Integrantes data={data} navegar={navegar} />}
      {vista.nombre === 'calendario' && <Calendario data={data} navegar={navegar} />}
      {vista.nombre === 'configuracion' && <Configuracion data={data} />}
    </div>
  );
}
