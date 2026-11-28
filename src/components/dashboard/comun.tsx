'use client';
import { useState } from 'react';
import { NOMBRE_CANAL } from '@/core/canales';
import { fechaCorta, hace } from '@/core/fechas';
import type { StoredEvent } from '@/core/types';
import type { EstadoApp } from '@/server/estado';
import { useApp } from '../estado-app';
import { Boton, IconoCanal, cx } from '../ui';

export type Vista =
  | { nombre: 'general' }
  | { nombre: 'proyecto'; id: string }
  | { nombre: 'integrantes' }
  | { nombre: 'calendario' }
  | { nombre: 'configuracion' };

export type Navegar = (v: Vista) => void;

const ETIQUETA_TIPO: Record<string, string> = { avance: 'Avance', problema: 'Problema', duda: 'Duda', info: 'Info' };
const COLOR_TIPO: Record<string, string> = {
  avance: 'text-verde',
  problema: 'text-rojo',
  duda: 'text-ambar',
  info: 'text-tenue',
};

/** Una fila de actividad: sirve para el feed general y para la línea de tiempo del proyecto. */
export function FilaEvento({ ev, data, onCorregir }: { ev: StoredEvent; data: EstadoApp; onCorregir?: (ev: StoredEvent) => void }) {
  const persona = data.todasLasPersonas.find((p) => p.id === ev.personId);
  const tipo = ev.si?.type ?? 'info';
  const pendiente = ev.estado === 'pendiente_aclaracion';
  return (
    <li className="flex gap-3 px-5 py-3.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fondo" title={NOMBRE_CANAL[ev.channel]}>
        <IconoCanal canal={ev.channel} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className={cx('mr-1.5 text-xs font-semibold', COLOR_TIPO[tipo])}>{ETIQUETA_TIPO[tipo]}</span>
          {ev.si?.summary ?? `${persona?.nombre ?? 'Remitente desconocido'}: ${ev.text ?? ''}`}
        </p>
        {(ev.text || ev.transcripcion) && ev.channel !== 'repo' && (
          <p className="mt-0.5 truncate text-xs text-tenue">
            {ev.transcripcion ? '🎤 ' : ''}“{ev.transcripcion ?? ev.text}”
          </p>
        )}
        {ev.channel === 'repo' && ev.text && <p className="mt-0.5 truncate font-mono text-xs text-tenue">{ev.text}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-tenue">
          <span>{persona?.nombre}</span>
          <span title={ev.receivedAt}>{hace(ev.receivedAt, new Date(data.now))}</span>
          {ev.si && ev.si.confidence < 0.6 && !pendiente && <span className="text-ambar" title={`Confianza de la Súper Inteligencia (SI): ${Math.round(ev.si.confidence * 100)}%`}>Revisar clasificación</span>}
          {ev.corregidoPorPm && <span className="text-marca-texto">Corregido por PM</span>}
          {pendiente && <span className="text-ambar">Esperando aclaración</span>}
          {onCorregir && (
            <button className="font-medium text-marca-texto hover:underline" onClick={() => onCorregir(ev)}>
              {pendiente || !ev.si?.itemId ? 'Clasificar' : 'Corregir'}
            </button>
          )}
        </div>
      </div>
      {ev.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ev.imageUrl} alt="Foto del reporte" className="h-14 w-20 shrink-0 rounded-lg border border-linea object-cover" />
      )}
    </li>
  );
}

/** Diálogo para reasignar un evento mal clasificado a otro elemento/etapa. */
export function DialogoCorregir({ ev, onCerrar }: { ev: StoredEvent; onCerrar: () => void }) {
  const { data, enviar } = useApp();
  const [itemId, setItemId] = useState(ev.si?.itemId ?? '');
  const [etapa, setEtapa] = useState(ev.si?.stage ?? '');
  if (!data) return null;
  const v = data.tpl.vocabulario;
  const vistaItem = data.proyectos.flatMap((p) => p.items).find((i) => i.item.id === itemId);

  async function guardar() {
    if (!itemId) return;
    await enviar('/api/acciones', { tipo: 'corregir_evento', eventId: ev.id, itemId, etapa: etapa || null });
    onCerrar();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 sm:items-center" role="dialog" aria-modal aria-labelledby="titulo-corregir">
      <div className="w-full max-w-md rounded-lg bg-superficie p-5 shadow-xl">
        <h3 id="titulo-corregir" className="font-semibold">
          Reasignar evento
        </h3>
        <p className="mt-1 text-sm text-tenue">“{ev.transcripcion ?? ev.text ?? 'Foto sin texto'}”</p>
        <label className="mt-4 block text-sm">
          <span className="font-medium">{v.elemento}</span>
          <select className="mt-1 w-full rounded-lg border border-linea px-2 py-1.5" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">Elige…</option>
            {data.proyectos.map((p) => (
              <optgroup key={p.project.id} label={`${p.project.codigo} ${p.project.nombre}`}>
                {p.items.map((i) => (
                  <option key={i.item.id} value={i.item.id}>
                    {i.item.nombre}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          <span className="font-medium">Etapa que se terminó</span>
          <select className="mt-1 w-full rounded-lg border border-linea px-2 py-1.5" value={etapa} onChange={(e) => setEtapa(e.target.value)}>
            <option value="">Solo adjuntar (no cambia etapas)</option>
            {(vistaItem?.etapas ?? data.tpl.etapasDefault).map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-3 text-xs text-tenue">Se deshace lo que el evento había cambiado y se recalcula el avance.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primario" onClick={guardar} disabled={!itemId}>
            Reasignar
          </Boton>
        </div>
      </div>
    </div>
  );
}

export function FechasProyecto({ entrega, estimada }: { entrega: string; estimada: string | null }) {
  const tarde = estimada && estimada > entrega;
  return (
    <span className="text-xs text-tenue">
      Entrega {fechaCorta(entrega)} · <span className={cx(tarde && 'font-medium text-ambar')}>estimada {estimada ? fechaCorta(estimada) : 'sin ritmo'}</span>
    </span>
  );
}
