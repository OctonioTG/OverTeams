'use client';
import { AlertTriangle, CheckCircle2, CircleHelp, FileText } from 'lucide-react';
import { useState } from 'react';
import { NOMBRE_CANAL } from '@/core/canales';
import { hace } from '@/core/fechas';
import type { StoredEvent } from '@/core/types';
import { activos, atrasados } from '@/core/vocab';
import type { AlertaVista, EstadoDemo } from '@/server/estado';
import { useDemo } from '../estado-demo';
import { Avatar, Barra, Boton, ChipEstado, Panel, TextoChat, moneda, pct } from '../ui';
import { DialogoCorregir, FechasProyecto, FilaEvento, type Navegar } from './comun';

function Tarjetas({ data }: { data: EstadoDemo }) {
  const v = data.tpl.vocabulario;
  const { tarjetas: t } = data;
  const items = [
    { etiqueta: activos(v), valor: String(t.activos) },
    { etiqueta: atrasados(v), valor: String(t.atrasados), alerta: t.atrasados > 0 },
    { etiqueta: 'Entregas esta semana', valor: String(t.entregasSemana) },
    { etiqueta: t.metrica.etiqueta, valor: t.metrica.formato === 'moneda' ? moneda(t.metrica.valor) : String(t.metrica.valor) },
  ];
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-linea bg-linea lg:grid-cols-4">
      {items.map((i) => (
        <div key={i.etiqueta} className="bg-superficie px-4 py-3">
          <p className="text-xs text-tenue">{i.etiqueta}</p>
          <p className={`mt-0.5 text-2xl font-semibold ${i.alerta ? 'text-rojo' : ''}`}>{i.valor}</p>
        </div>
      ))}
    </div>
  );
}

function AlertaEvento({ a, data }: { a: Extract<AlertaVista, { tipo: 'evento' }>; data: EstadoDemo }) {
  const { enviar, usuarioId } = useDemo();
  const [respuesta, setRespuesta] = useState('');
  const [abierto, setAbierto] = useState(false);
  const ev = a.evento;
  const persona = data.todasLasPersonas.find((p) => p.id === ev.personId);
  const Icono = ev.si?.type === 'problema' ? AlertTriangle : CircleHelp;

  async function responder() {
    if (!respuesta.trim() || !a.notificationId) return;
    await enviar('/api/pm', { pmId: usuarioId, text: respuesta, replyToNotificationId: a.notificationId });
    setRespuesta('');
    setAbierto(false);
  }

  return (
    <li className="px-4 py-3">
      <div className="flex gap-2.5">
        <Icono className={`mt-0.5 h-4 w-4 shrink-0 ${ev.si?.type === 'problema' ? 'text-rojo' : 'text-ambar'}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <strong>{persona?.nombre}</strong>: “{ev.transcripcion ?? ev.text ?? 'Foto'}”
          </p>
          <p className="text-xs text-tenue">
            {ev.si?.summary.split(':')[0]} · {hace(ev.receivedAt, new Date(data.now))}
          </p>
          <div className="mt-1.5 flex gap-3 text-xs">
            {a.notificationId && (
              <button className="font-medium text-pino hover:underline" onClick={() => setAbierto((x) => !x)}>
                Responder a {persona?.nombre}
              </button>
            )}
            <button className="text-tenue hover:text-tinta hover:underline" onClick={() => enviar('/api/acciones', { tipo: 'resolver_evento', eventId: ev.id })}>
              Marcar resuelto
            </button>
          </div>
          {abierto && (
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                responder();
              }}
            >
              <input
                autoFocus
                className="min-w-0 flex-1 rounded-md border border-linea px-2 py-1 text-sm"
                placeholder={persona ? `Le llega por ${NOMBRE_CANAL[persona.canal]}` : 'Respuesta'}
                value={respuesta}
                onChange={(e) => setRespuesta(e.target.value)}
              />
              <Boton variante="primario" type="submit">
                Enviar
              </Boton>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

function Alertas({ data, navegar }: { data: EstadoDemo; navegar: Navegar }) {
  return (
    <Panel titulo={`Alertas (${data.alertas.length})`}>
      {data.alertas.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-6 text-sm text-tenue">
          <CheckCircle2 className="h-4 w-4 text-verde" aria-hidden /> Sin alertas. Todo va según lo previsto.
        </p>
      ) : (
        <ul className="divide-y divide-linea">
          {data.alertas.map((a) =>
            a.tipo === 'evento' ? (
              <AlertaEvento key={a.evento.id} a={a} data={data} />
            ) : (
              <li key={a.clave}>
                <button className="w-full px-4 py-2.5 text-left text-sm hover:bg-fondo" onClick={() => navegar({ nombre: 'proyecto', id: a.projectId })}>
                  <TextoChat texto={a.texto} />
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </Panel>
  );
}

function ListaProyectos({ data, navegar }: { data: EstadoDemo; navegar: Navegar }) {
  const v = data.tpl.vocabulario;
  return (
    <Panel titulo={v.proyectos}>
      {data.proyectos.length === 0 && <p className="px-4 py-6 text-sm text-tenue">Aún no hay {v.proyectos.toLowerCase()}. Créalas desde Configuración.</p>}
      <ul className="divide-y divide-linea">
        {data.proyectos.map((p) => {
          const responsables = [...new Set(p.items.map((i) => i.item.responsableId).filter(Boolean))].map((id) => data.todasLasPersonas.find((x) => x.id === id)!).filter(Boolean);
          return (
            <li key={p.project.id}>
              <button className="grid w-full grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 px-4 py-3 text-left hover:bg-fondo sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]" onClick={() => navegar({ nombre: 'proyecto', id: p.project.id })}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    <span className="mr-1.5 text-tenue">{p.project.codigo}</span>
                    {p.project.nombre}
                  </p>
                  <p className="truncate text-xs text-tenue">
                    {p.etapasEnCurso.length ? p.etapasEnCurso.join(', ') : 'Terminado'}
                    {p.project.cliente ? ` · ${p.project.cliente}` : ''}
                  </p>
                </div>
                <div className="order-last col-span-2 flex items-center gap-2 sm:order-none sm:col-span-1">
                  <Barra valor={p.avance} color={p.color === 'verde' ? 'pino' : p.color} />
                  <span className="w-9 text-right text-xs font-medium">{pct(p.avance)}</span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <ChipEstado color={p.color}>{p.etiquetaEstado}</ChipEstado>
                  <div className="flex -space-x-1.5">
                    {responsables.map((r) => (
                      <span key={r.id} title={r.nombre} className="rounded-full ring-2 ring-superficie">
                        <Avatar nombre={r.nombre} color={r.color} size="sm" />
                      </span>
                    ))}
                  </div>
                </div>
                <div className="col-span-2 -mt-1 sm:col-span-3">
                  <FechasProyecto entrega={p.project.fechaEntrega} estimada={p.estimada} />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export function General({ data, navegar }: { data: EstadoDemo; navegar: Navegar }) {
  const { enviar, usuarioId } = useDemo();
  const [corrigiendo, setCorrigiendo] = useState<StoredEvent | null>(null);
  const [generando, setGenerando] = useState(false);

  async function resumen() {
    setGenerando(true);
    try {
      await enviar('/api/resumen', { workspaceId: data.workspace.id, pmId: usuarioId });
    } finally {
      setGenerando(false);
    }
  }

  return (
    <div className="space-y-4">
      <Tarjetas data={data} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <ListaProyectos data={data} navegar={navegar} />
        </div>
        <div className="space-y-4">
          <Alertas data={data} navegar={navegar} />
          <Panel
            titulo="Actividad reciente"
            accion={
              <Boton variante="suave" onClick={resumen} disabled={generando || !usuarioId} title="Manda al PM el resumen agrupado por proyecto">
                <FileText className="h-4 w-4" aria-hidden /> Generar resumen del día
              </Boton>
            }
          >
            <ul className="max-h-[560px] divide-y divide-linea overflow-y-auto">
              {data.eventos.slice(0, 40).map((ev) => (
                <FilaEvento key={ev.id} ev={ev} data={data} onCorregir={setCorrigiendo} />
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      {corrigiendo && <DialogoCorregir ev={corrigiendo} onCerrar={() => setCorrigiendo(null)} />}
    </div>
  );
}
