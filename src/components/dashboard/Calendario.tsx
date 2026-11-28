'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { EstadoApp } from '@/server/estado';
import { Boton, cx } from '../ui';
import type { Navegar } from './comun';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function inicioSemana(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  r.setDate(r.getDate() - ((r.getDay() + 6) % 7));
  return r;
}

function clave(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

const PUNTO: Record<string, string> = { rojo: 'bg-rojo', amarillo: 'bg-ambar', verde: 'bg-verde', gris: 'bg-tenue' };

export function Calendario({ data, navegar }: { data: EstadoApp; navegar: Navegar }) {
  const [modo, setModo] = useState<'mes' | 'semana'>('mes');
  const [desplazamiento, setDesplazamiento] = useState(0);
  const hoy = new Date(data.now);

  let inicio: Date;
  let semanas: number;
  let titulo: string;
  if (modo === 'mes') {
    const mes = new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento, 1);
    inicio = inicioSemana(mes);
    const fin = new Date(mes.getFullYear(), mes.getMonth() + 1, 0);
    semanas = Math.ceil(((fin.getTime() - inicio.getTime()) / 864e5 + 1) / 7);
    titulo = mes.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  } else {
    inicio = inicioSemana(new Date(hoy.getTime() + desplazamiento * 7 * 864e5));
    semanas = 1;
    titulo = `Semana del ${inicio.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}`;
  }

  const porDia = new Map<string, typeof data.proyectos>();
  for (const p of data.proyectos) {
    const k = clave(new Date(p.project.fechaEntrega));
    porDia.set(k, [...(porDia.get(k) ?? []), p]);
  }
  const dias = Array.from({ length: semanas * 7 }, (_, i) => new Date(inicio.getTime() + i * 864e5));
  const mesActual = modo === 'mes' ? new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento, 1).getMonth() : null;

  return (
    <div className="overflow-hidden rounded-xl border border-linea bg-superficie">
      <header className="flex flex-wrap items-center gap-2 border-b border-linea px-4 py-2.5">
        <h2 className="mr-auto text-sm font-semibold first-letter:uppercase">{titulo}</h2>
        <div className="flex rounded-lg border border-linea p-0.5 text-sm">
          {(['semana', 'mes'] as const).map((m) => (
            <button key={m} className={cx('rounded px-2.5 py-0.5', modo === m ? 'bg-tinta text-white' : 'text-tenue')} onClick={() => { setModo(m); setDesplazamiento(0); }}>
              {m === 'mes' ? 'Mes' : 'Semana'}
            </button>
          ))}
        </div>
        <Boton aria-label="Anterior" onClick={() => setDesplazamiento((d) => d - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </Boton>
        <Boton onClick={() => setDesplazamiento(0)}>Hoy</Boton>
        <Boton aria-label="Siguiente" onClick={() => setDesplazamiento((d) => d + 1)}>
          <ChevronRight className="h-4 w-4" />
        </Boton>
      </header>
      <div className="grid grid-cols-7 border-b border-linea text-center text-xs text-tenue">
        {DIAS.map((d) => (
          <div key={d} className="py-1.5">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dias.map((d) => {
          const entregas = porDia.get(clave(d)) ?? [];
          const esHoy = clave(d) === clave(hoy);
          return (
            <div key={d.toISOString()} className={cx('border-b border-r border-linea p-1 sm:p-1.5', modo === 'mes' ? 'min-h-[84px]' : 'min-h-[180px]', mesActual !== null && d.getMonth() !== mesActual && 'bg-fondo/60 text-tenue')}>
              <span className={cx('inline-flex h-6 w-6 items-center justify-center rounded-full text-xs', esHoy && 'bg-marca font-semibold text-white')}>{d.getDate()}</span>
              <ul className="mt-1 space-y-1">
                {entregas.map((p) => (
                  <li key={p.project.id}>
                    <button className="flex w-full items-center gap-1 rounded bg-fondo px-1 py-0.5 text-left text-[11px] leading-tight hover:bg-marca-suave" onClick={() => navegar({ nombre: 'proyecto', id: p.project.id })} title={`${p.project.nombre}: ${p.etiquetaEstado}`}>
                      <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', PUNTO[p.color])} aria-hidden />
                      <span className="truncate">{p.project.nombre}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
