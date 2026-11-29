'use client';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { ItemView, ProjectView } from '@/core/estado';
import { fechaCorta } from '@/core/fechas';
import type { StoredEvent } from '@/core/types';
import { nombreProyecto } from '@/core/vocab';
import type { EstadoApp } from '@/server/estado';
import { useApp } from '../estado-app';
import { Avatar, Barra, ChipEstado, Panel, RielEtapas, cx, moneda, pct } from '../ui';
import { DialogoCorregir, FilaEvento, type Navegar } from './comun';

function BarrasCantidad({ vista }: { vista: ItemView }) {
  const q = vista.item.quantity;
  return (
    <div className="space-y-1.5">
      {vista.filas.map((f) => {
        const n = f.status === 'done' ? q : f.doneCount;
        return (
          <div key={f.etapa} className="grid grid-cols-[120px_1fr_48px] items-center gap-2 text-xs sm:grid-cols-[150px_1fr_48px]">
            <span className={cx('truncate', n === 0 && 'text-tenue')}>{f.etapa}</span>
            <Barra valor={n / q} />
            <span className="text-right font-medium">
              {n}/{q}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Elemento({ vista, data }: { vista: ItemView; data: EstadoApp }) {
  const { enviar } = useApp();
  const [abierto, setAbierto] = useState(false);
  const responsable = data.todasLasPersonas.find((p) => p.id === vista.item.responsableId);
  const campos = data.tpl.camposExtra.filter((c) => c.nivel === 'elemento' && vista.item.campos[c.key] !== undefined);

  return (
    <li>
      <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-fondo" onClick={() => setAbierto((x) => !x)} aria-expanded={abierto}>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium">
              {vista.item.nombre}
              {vista.item.quantity > 1 && <span className="ml-1.5 text-tenue">×{vista.item.quantity}</span>}
            </p>
            {vista.banderas.map((b) => (
              <ChipEstado key={b.estado} color="amarillo">
                {b.etiqueta}
              </ChipEstado>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-3">
            <RielEtapas vista={vista} />
            <span className="w-9 text-right text-xs font-medium">{pct(vista.avance)}</span>
          </div>
          <p className="mt-1 text-xs text-tenue">{vista.etapaActual ?? 'Terminado ✓'}</p>
        </div>
        {responsable && <Avatar nombre={responsable.nombre} color={responsable.color} size="sm" />}
        <ChevronDown className={cx('h-4 w-4 text-tenue transition-transform', abierto && 'rotate-180')} aria-hidden />
      </button>
      {abierto && (
        <div className="space-y-4 border-t border-dashed border-linea bg-fondo px-4 py-4">
          {vista.item.quantity > 1 ? (
            <BarrasCantidad vista={vista} />
          ) : (
            <ol className="flex flex-wrap gap-1.5 text-xs">
              {vista.filas.map((f) => (
                <li
                  key={f.etapa}
                  className={cx(
                    'rounded-full border px-2 py-0.5',
                    f.status === 'done' && 'border-tinta bg-tinta text-white',
                    f.status === 'in_progress' && 'border-marca bg-marca-suave font-medium text-marca-texto',
                    f.status === 'pending' && 'border-linea text-tenue',
                  )}
                >
                  {f.etapa}
                </li>
              ))}
            </ol>
          )}
          {campos.length > 0 && (
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
              {campos.map((c) => (
                <div key={c.key}>
                  <dt className="inline text-tenue">{c.label}: </dt>
                  <dd className="inline font-medium">{String(vista.item.campos[c.key])}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-1.5">
              <span className="text-tenue">Mover a</span>
              <select
                className="rounded-lg border border-linea bg-superficie px-2 py-1"
                value={vista.etapaActual ?? '__fin'}
                onChange={(e) => enviar('/api/acciones', { tipo: 'mover_etapa', itemId: vista.item.id, etapa: e.target.value === '__fin' ? null : e.target.value })}
              >
                {vista.etapas.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
                <option value="__fin">Terminado</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-tenue">Responsable</span>
              <select
                className="rounded-lg border border-linea bg-superficie px-2 py-1"
                value={vista.item.responsableId ?? ''}
                onChange={(e) => enviar('/api/acciones', { tipo: 'reasignar', itemId: vista.item.id, personId: e.target.value })}
              >
                <option value="">Sin asignar</option>
                {data.personas
                  .filter((p) => p.rol === 'integrante')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </div>
      )}
    </li>
  );
}

function CamposProyecto({ pv, data }: { pv: ProjectView; data: EstadoApp }) {
  const campos = data.tpl.camposExtra.filter((c) => c.nivel === 'proyecto');
  if (!campos.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-linea bg-linea sm:grid-cols-4">
      {campos.map((c) => {
        const valor = pv.project.campos[c.key];
        return (
          <div key={c.key} className="bg-superficie px-3 py-2">
            <dt className="text-xs text-tenue">{c.label}</dt>
            <dd className={cx('text-sm font-semibold', c.key === 'anticipo' && !Number(valor) && 'text-ambar')}>
              {valor === undefined || valor === '' ? '—' : c.tipo === 'moneda' ? moneda(Number(valor)) : String(valor)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function Proyecto({ id, data, navegar }: { id: string; data: EstadoApp; navegar: Navegar }) {
  const { enviar } = useApp();
  const [corrigiendo, setCorrigiendo] = useState<StoredEvent | null>(null);
  const pv = data.proyectos.find((p) => p.project.id === id);
  const v = data.tpl.vocabulario;
  if (!pv) {
    return (
      <div className="py-10 text-center text-sm text-tenue">
        {v.proyecto} no encontrada en este espacio. <button className="text-marca-texto underline" onClick={() => navegar({ nombre: 'general' })}>Volver</button>
      </div>
    );
  }
  const linea = data.eventos.filter((e) => e.si?.projectId === id);
  const tarde = pv.estimada && pv.estimada > pv.project.fechaEntrega;

  return (
    <div className="space-y-4">
      <button className="inline-flex items-center gap-1 text-sm text-tenue hover:text-tinta" onClick={() => navegar({ nombre: 'general' })}>
        <ArrowLeft className="h-4 w-4" aria-hidden /> {v.proyectos}
      </button>

      <div className="rounded-xl border border-linea bg-superficie p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{nombreProyecto(v, pv.project)}</h1>
            {pv.project.cliente && <p className="text-sm text-tenue">{pv.project.cliente}</p>}
          </div>
          <ChipEstado color={pv.color}>{pv.etiquetaEstado}</ChipEstado>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Barra valor={pv.avance} className="h-2.5" color={pv.color === 'rojo' ? 'rojo' : 'tinta'} />
          <span className="text-lg font-semibold">{pct(pv.avance)}</span>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-tenue">Entrega prometida</dt>
            <dd className="mt-1 font-medium">
              <input
                type="date"
                aria-label="Fecha de entrega prometida"
                className="rounded-lg border border-linea bg-superficie px-2 py-1 text-sm"
                value={pv.project.fechaEntrega.slice(0, 10)}
                onChange={(e) => e.target.value && enviar('/api/acciones', { tipo: 'cambiar_fecha', projectId: id, fecha: `${e.target.value}T18:00:00` })}
              />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-tenue">Entrega estimada</dt>
            <dd className={cx('mt-1.5 font-medium', tarde && 'text-ambar')}>
              {pv.estimada ? fechaCorta(pv.estimada) : 'Falta avance para estimarla'}
              {tarde && <span className="ml-1 text-xs">(después de lo prometido)</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-tenue">Debería llevar</dt>
            <dd className="mt-1.5 font-medium">
              {pct(pv.esperado)} <span className="text-xs font-normal text-tenue">para esta fecha</span>
            </dd>
          </div>
        </dl>
        {pv.banderas.length > 0 && (
          <ul className="mt-4 space-y-1 text-sm">
            {pv.banderas.map((b, i) => (
              <li key={i} className="text-ambar">
                ⚠️ <strong>{b.etiqueta}</strong>
                {b.itemId ? ` (${pv.items.find((x) => x.item.id === b.itemId)?.item.nombre})` : ''}: {b.detalle}
              </li>
            ))}
          </ul>
        )}
      </div>

      <CamposProyecto pv={pv} data={data} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel titulo={`${v.elementos} (${pv.items.length})`}>
          <ul className="divide-y divide-linea border-t border-linea">
            {pv.items.map((i) => (
              <Elemento key={i.item.id} vista={i} data={data} />
            ))}
          </ul>
        </Panel>
        <Panel titulo="Línea de tiempo">
          {linea.length === 0 ? (
            <p className="border-t border-linea px-5 py-6 text-sm text-tenue">Todavía no hay reportes de {pv.project.nombre}.</p>
          ) : (
            <ul className="max-h-[640px] divide-y divide-linea overflow-y-auto border-t border-linea">
              {linea.map((ev) => (
                <FilaEvento key={ev.id} ev={ev} data={data} onCorregir={setCorrigiendo} />
              ))}
            </ul>
          )}
        </Panel>
      </div>
      {corrigiendo && <DialogoCorregir ev={corrigiendo} onCerrar={() => setCorrigiendo(null)} />}
    </div>
  );
}
