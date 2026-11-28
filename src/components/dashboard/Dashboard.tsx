'use client';
import { useApp } from '../estado-app';
import { Calendario } from './Calendario';
import type { Navegar, Vista } from './comun';
import { Configuracion } from './Configuracion';
import { General } from './General';
import { Integrantes } from './Integrantes';
import { Proyecto } from './Proyecto';

function Titulo({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{titulo}</h1>
      {subtitulo && <p className="mt-1 text-sm text-tenue">{subtitulo}</p>}
    </div>
  );
}

export function Dashboard({ vista, navegar }: { vista: Vista; navegar: Navegar }) {
  const { data, error } = useApp();
  if (!data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-tenue">
        {error ? `No se pudo cargar: ${error}` : 'Cargando…'}
      </div>
    );
  }
  const v = data.tpl.vocabulario;
  const hoy = new Date(data.now).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      {vista.nombre === 'general' && (
        <>
          <Titulo titulo={data.workspace.nombre} subtitulo={hoy.charAt(0).toUpperCase() + hoy.slice(1)} />
          <General data={data} navegar={navegar} />
        </>
      )}
      {vista.nombre === 'proyecto' && <Proyecto id={vista.id} data={data} navegar={navegar} />}
      {vista.nombre === 'integrantes' && (
        <>
          <Titulo titulo={v.integrantes} subtitulo={`Qué tiene asignado cada quien y cuándo reportó por última vez.`} />
          <Integrantes data={data} navegar={navegar} />
        </>
      )}
      {vista.nombre === 'calendario' && (
        <>
          <Titulo titulo="Calendario" subtitulo={`Fechas de entrega de ${v.proyectos.toLowerCase()}.`} />
          <Calendario data={data} navegar={navegar} />
        </>
      )}
      {vista.nombre === 'configuracion' && (
        <>
          <Titulo titulo="Configuración" subtitulo={`Tu equipo, ${v.proyectos.toLowerCase()} y cómo se trabaja en ${data.workspace.nombre}.`} />
          <Configuracion data={data} />
        </>
      )}
    </>
  );
}
