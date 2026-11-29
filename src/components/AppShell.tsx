'use client';
/**
 * Armazón de la app: barra lateral negra con el logo (escritorio) y, en el
 * celular, barra superior y navegación abajo, al alcance del pulgar.
 */
import { UserButton } from '@clerk/nextjs';
import { CalendarDays, LayoutGrid, Plus, Settings, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Vista } from './dashboard/comun';
import { useApp } from './estado-app';
import { Logo, cx } from './ui';

type Destino = { vista: Vista; etiqueta: string; corta: string; icono: typeof LayoutGrid };

function SelectorEspacio({ oscuro }: { oscuro: boolean }) {
  const { data, setWsId } = useApp();
  if (!data) return null;
  if (data.workspaces.length === 1) {
    return <p className={cx('truncate text-sm font-medium', oscuro ? 'text-white' : '')}>{data.workspace.nombre}</p>;
  }
  return (
    <select
      aria-label="Espacio de trabajo"
      className={cx(
        'w-full truncate rounded-lg px-2.5 py-2 text-sm font-medium',
        oscuro ? 'border border-noche-linea bg-noche-2 text-white' : 'border border-linea bg-superficie',
      )}
      value={data.workspace.id}
      onChange={(e) => setWsId(e.target.value)}
    >
      {data.workspaces.map((w) => (
        <option key={w.id} value={w.id}>
          {w.nombre}
        </option>
      ))}
    </select>
  );
}

export function AppShell({ vista, navegar, children }: { vista: Vista; navegar: (v: Vista) => void; children: ReactNode }) {
  const { data } = useApp();
  const v = data?.tpl.vocabulario;
  const yo = data?.personas.find((p) => p.id === data.yo);
  const esPm = !data?.login || yo?.rol === 'pm';
  const activa = vista.nombre === 'proyecto' ? 'general' : vista.nombre;

  const destinos: Destino[] = [
    { vista: { nombre: 'general' }, etiqueta: 'Resumen', corta: 'Resumen', icono: LayoutGrid },
    { vista: { nombre: 'integrantes' }, etiqueta: v ? `${v.integrantes}` : 'Equipo', corta: 'Equipo', icono: Users },
    { vista: { nombre: 'calendario' }, etiqueta: 'Calendario', corta: 'Calendario', icono: CalendarDays },
    ...(esPm ? [{ vista: { nombre: 'configuracion' } as Vista, etiqueta: 'Configuración', corta: 'Ajustes', icono: Settings }] : []),
  ];

  return (
    <div className="min-h-screen lg:flex">
      {/* Escritorio */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-noche px-4 py-6 text-white lg:flex">
        <button onClick={() => navegar({ nombre: 'general' })} className="px-2" aria-label="Ir al resumen">
          <Logo fondo="oscuro" className="h-9 w-auto" />
        </button>
        <div className="mt-8 px-2">
          <p className="mb-1.5 text-xs text-noche-tenue">Espacio de trabajo</p>
          <SelectorEspacio oscuro />
          {esPm && (
            <button onClick={() => navegar({ nombre: 'configuracion' })} className="mt-2 inline-flex items-center gap-1 text-xs text-noche-tenue hover:text-marca">
              <Plus className="h-3.5 w-3.5" aria-hidden /> Nuevo espacio
            </button>
          )}
        </div>
        <nav className="mt-6 space-y-1" aria-label="Secciones">
          {destinos.map((d) => {
            const Icono = d.icono;
            const actual = activa === d.vista.nombre;
            return (
              <button
                key={d.vista.nombre}
                onClick={() => navegar(d.vista)}
                aria-current={actual ? 'page' : undefined}
                className={cx(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
                  actual ? 'bg-noche-3 font-medium text-white' : 'text-noche-tenue hover:bg-noche-2 hover:text-white',
                )}
              >
                <Icono className={cx('h-[18px] w-[18px]', actual && 'text-marca')} aria-hidden />
                {d.etiqueta}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-3 border-t border-noche-linea px-2 pt-4">
          {data?.login && <UserButton />}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{yo?.nombre ?? 'Over Teams'}</p>
            <p className="truncate text-xs text-noche-tenue">{yo?.rol === 'pm' ? 'Project manager' : yo ? v?.integrante : ''}</p>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Celular: barra superior */}
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-noche px-4 py-3 text-white lg:hidden">
          <Logo fondo="oscuro" simbolo className="h-8 w-8" />
          <div className="min-w-0 flex-1">
            <SelectorEspacio oscuro />
          </div>
          {data?.login && <UserButton />}
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>
      </div>

      {/* Celular: navegación inferior */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid border-t border-linea bg-superficie pb-[env(safe-area-inset-bottom)] lg:hidden" style={{ gridTemplateColumns: `repeat(${destinos.length}, minmax(0, 1fr))` }} aria-label="Secciones">
        {destinos.map((d) => {
          const Icono = d.icono;
          const actual = activa === d.vista.nombre;
          return (
            <button key={d.vista.nombre} onClick={() => navegar(d.vista)} aria-current={actual ? 'page' : undefined} className={cx('flex flex-col items-center gap-0.5 py-2.5 text-[11px]', actual ? 'font-medium text-tinta' : 'text-tenue')}>
              <Icono className={cx('h-5 w-5', actual && 'text-marca')} aria-hidden />
              {d.corta}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
