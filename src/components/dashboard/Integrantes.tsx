'use client';
import { NOMBRE_CANAL } from '@/core/canales';
import { hace } from '@/core/fechas';
import type { EstadoDemo } from '@/server/estado';
import { Avatar, ChipEstado, IconoCanal, Panel, RielEtapas } from '../ui';
import type { Navegar } from './comun';

export function Integrantes({ data, navegar }: { data: EstadoDemo; navegar: Navegar }) {
  const v = data.tpl.vocabulario;
  const integrantes = data.personas.filter((p) => p.rol === 'integrante');
  const elementos = data.proyectos.flatMap((p) => p.items.map((i) => ({ ...i, proyecto: p })));

  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {integrantes.map((p) => {
        const suyos = elementos.filter((e) => e.item.responsableId === p.id);
        const activos = suyos.filter((e) => e.etapaActual);
        const ultimo = data.eventos.find((e) => e.personId === p.id);
        const puntos = activos.reduce((a, e) => a + Number(e.item.campos.puntos ?? 0), 0);
        return (
          <Panel key={p.id}>
            <div className="flex items-center gap-3 border-b border-linea px-4 py-3">
              <Avatar nombre={p.nombre} color={p.color} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{p.nombre}</p>
                <p className="flex items-center gap-1 text-xs text-tenue">
                  <IconoCanal canal={p.canal} className="h-3.5 w-3.5" /> {NOMBRE_CANAL[p.canal]}
                  {p.identidades.repo && <span className="ml-1">· repo: {p.identidades.repo}</span>}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold">{activos.length}</p>
                <p className="text-xs text-tenue">
                  {v.elementos.toLowerCase()} activ{v.generoElemento === 'f' ? 'as' : 'os'}
                  {puntos ? ` · ${puntos} pts` : ''}
                </p>
              </div>
            </div>
            <ul className="divide-y divide-linea">
              {suyos.length === 0 && <li className="px-4 py-3 text-sm text-tenue">Sin {v.elementos.toLowerCase()} asignad{v.generoElemento === 'f' ? 'as' : 'os'}.</li>}
              {suyos.map((e) => (
                <li key={e.item.id}>
                  <button className="w-full px-4 py-2.5 text-left hover:bg-fondo" onClick={() => navegar({ nombre: 'proyecto', id: e.proyecto.project.id })}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">
                        {e.item.nombre} <span className="text-tenue">· {e.proyecto.project.nombre}</span>
                      </span>
                      {e.banderas[0] && <ChipEstado color="amarillo">{e.banderas[0].etiqueta}</ChipEstado>}
                    </div>
                    <div className="mt-1.5">
                      <RielEtapas vista={e} compacto />
                    </div>
                    <p className="mt-1 text-xs text-tenue">{e.etapaActual ?? 'Terminado'}</p>
                  </button>
                </li>
              ))}
            </ul>
            <p className="border-t border-linea px-4 py-2.5 text-xs text-tenue">
              {ultimo ? (
                <>
                  Último reporte {hace(ultimo.receivedAt, new Date(data.now))}: {ultimo.si?.summary ?? ultimo.text}
                </>
              ) : (
                'Sin reportes todavía.'
              )}
            </p>
          </Panel>
        );
      })}
    </div>
  );
}
