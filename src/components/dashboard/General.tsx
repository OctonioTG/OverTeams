'use client';
import { AlertTriangle, ArrowRight, CalendarClock, Check, CheckCircle2, CircleHelp, Layers, Package, Send, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { NOMBRE_CANAL } from '@/core/canales';
import { hace } from '@/core/fechas';
import type { StoredEvent } from '@/core/types';
import { activos, atrasados } from '@/core/vocab';
import type { AlertaVista, EstadoApp } from '@/server/estado';
import { useApp } from '../estado-app';
import { Avatar, Barra, Boton, ChipEstado, Panel, TextoChat, cx, moneda, pct } from '../ui';
import { DialogoCorregir, FechasProyecto, FilaEvento, type Navegar } from './comun';

/** Guía para un espacio recién creado: qué falta para que empiece a funcionar. */
function PrimerosPasos({ data, navegar }: { data: EstadoApp; navegar: Navegar }) {
  const v = data.tpl.vocabulario;
  const pasos = [
    { hecho: data.personas.some((p) => p.rol === 'integrante'), texto: `Agrega a tu equipo con su número de WhatsApp`, accion: 'Agregar personas' },
    { hecho: data.proyectos.length > 0, texto: `Crea ${v.generoProyecto === 'f' ? 'tu primera' : 'tu primer'} ${v.proyecto.toLowerCase()} y sus ${v.elementos.toLowerCase()}`, accion: `Crear ${v.proyecto.toLowerCase()}` },
    { hecho: data.eventos.length > 0, texto: 'Pide a tu equipo que mande su avance al WhatsApp de Over Teams', accion: null },
  ];
  if (pasos.every((p) => p.hecho)) return null;
  return (
    <section className="mb-6 overflow-hidden rounded-xl bg-noche text-white">
      <div className="px-5 pb-2 pt-5 sm:px-6">
        <h2 className="text-lg font-semibold">Pon a andar {data.workspace.nombre}</h2>
        <p className="mt-1 text-sm text-noche-tenue">Tu equipo reporta por WhatsApp como siempre; Over Teams arma el avance solo.</p>
      </div>
      <ol className="divide-y divide-noche-linea">
        {pasos.map((p, i) => (
          <li key={i} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
            <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold', p.hecho ? 'bg-marca text-white' : 'border border-noche-linea text-noche-tenue')}>
              {p.hecho ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
            </span>
            <span className={cx('flex-1 text-sm', p.hecho && 'text-noche-tenue line-through')}>{p.texto}</span>
            {!p.hecho && p.accion && (
              <button onClick={() => navegar({ nombre: 'configuracion' })} className="hidden items-center gap-1 rounded-lg bg-marca px-3 py-1.5 text-sm font-medium hover:bg-marca-oscuro sm:inline-flex">
                {p.accion} <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Cifras({ data }: { data: EstadoApp }) {
  const v = data.tpl.vocabulario;
  const t = data.tarjetas;
  const cifras: { etiqueta: string; valor: string; icono: LucideIcon; alerta?: boolean }[] = [
    { etiqueta: activos(v), valor: String(t.activos), icono: Package },
    { etiqueta: atrasados(v), valor: String(t.atrasados), icono: AlertTriangle, alerta: t.atrasados > 0 },
    { etiqueta: 'Entregas en 7 días', valor: String(t.entregasSemana), icono: CalendarClock },
    { etiqueta: t.metrica.etiqueta, valor: t.metrica.formato === 'moneda' ? moneda(t.metrica.valor) : String(t.metrica.valor), icono: t.metrica.formato === 'moneda' ? Wallet : Layers },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cifras.map((c) => {
        const Icono = c.icono;
        return (
          <div key={c.etiqueta} className={cx('rounded-xl border px-4 py-4', c.alerta ? 'border-rojo/30 bg-rojo-suave/50' : 'border-linea bg-superficie')}>
            <div className={cx('flex items-center gap-2', c.alerta ? 'text-rojo' : 'text-tenue')}>
              <Icono className="h-4 w-4" aria-hidden />
              <span className="text-xs font-medium">{c.etiqueta}</span>
            </div>
            <p className={cx('mt-2 text-3xl font-semibold tracking-tight', c.alerta && 'text-rojo')}>{c.valor}</p>
          </div>
        );
      })}
    </div>
  );
}

function AlertaEvento({ a, data }: { a: Extract<AlertaVista, { tipo: 'evento' }>; data: EstadoApp }) {
  const { enviar, usuarioId } = useApp();
  const [respuesta, setRespuesta] = useState('');
  const [abierto, setAbierto] = useState(false);
  const ev = a.evento;
  const persona = data.todasLasPersonas.find((p) => p.id === ev.personId);
  const problema = ev.si?.type === 'problema';
  const Icono = problema ? AlertTriangle : CircleHelp;

  async function responder() {
    if (!respuesta.trim() || !a.notificationId) return;
    await enviar('/api/pm', { pmId: usuarioId, text: respuesta, replyToNotificationId: a.notificationId });
    setRespuesta('');
    setAbierto(false);
  }

  return (
    <li className="px-5 py-3.5">
      <div className="flex gap-3">
        <span className={cx('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', problema ? 'bg-rojo-suave text-rojo' : 'bg-ambar-suave text-ambar')}>
          <Icono className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-medium">{persona?.nombre}</span> <span className="text-tenue">{problema ? 'reportó un problema' : 'tiene una duda'} · {hace(ev.receivedAt, new Date(data.now))}</span>
          </p>
          <p className="mt-0.5 text-sm">“{ev.transcripcion ?? ev.text ?? 'Foto'}”</p>
          <div className="mt-2 flex gap-4 text-xs font-medium">
            {a.notificationId && (
              <button className="text-marca-texto hover:underline" onClick={() => setAbierto((x) => !x)}>
                Responder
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
                className="min-w-0 flex-1 rounded-lg border border-linea px-3 py-2 text-sm"
                placeholder={persona ? `Le llega a ${persona.nombre} por ${NOMBRE_CANAL[persona.canal]}` : 'Respuesta'}
                value={respuesta}
                onChange={(e) => setRespuesta(e.target.value)}
              />
              <Boton variante="primario" type="submit" aria-label="Enviar respuesta">
                <Send className="h-4 w-4" aria-hidden />
              </Boton>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

function Atencion({ data, navegar }: { data: EstadoApp; navegar: Navegar }) {
  return (
    <Panel titulo="Necesitan tu atención" descripcion={data.alertas.length ? `${data.alertas.length} pendiente${data.alertas.length === 1 ? '' : 's'}` : undefined}>
      {data.alertas.length === 0 ? (
        <p className="flex items-center gap-2 px-5 pb-5 text-sm text-tenue">
          <CheckCircle2 className="h-4 w-4 text-verde" aria-hidden /> Nada pendiente. Todo va según lo previsto.
        </p>
      ) : (
        <ul className="divide-y divide-linea border-t border-linea">
          {data.alertas.map((a) =>
            a.tipo === 'evento' ? (
              <AlertaEvento key={a.evento.id} a={a} data={data} />
            ) : (
              <li key={a.clave}>
                <button className="flex w-full gap-3 px-5 py-3.5 text-left text-sm hover:bg-fondo" onClick={() => navegar({ nombre: 'proyecto', id: a.projectId })}>
                  <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', a.texto.startsWith('🔴') ? 'bg-rojo' : 'bg-ambar-punto')} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <TextoChat texto={a.texto.replace(/^\S+\s/, '')} />
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </Panel>
  );
}

function ListaProyectos({ data, navegar }: { data: EstadoApp; navegar: Navegar }) {
  const v = data.tpl.vocabulario;
  return (
    <Panel titulo={v.proyectos} descripcion={`Ordenad${v.generoProyecto === 'f' ? 'as' : 'os'} por fecha de entrega`}>
      {data.proyectos.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-tenue">
          Todavía no hay {v.proyectos.toLowerCase()}. Créal{v.generoProyecto === 'f' ? 'as' : 'os'} en Configuración.
        </p>
      ) : (
        <ul className="divide-y divide-linea border-t border-linea">
          {[...data.proyectos]
            .sort((a, b) => a.project.fechaEntrega.localeCompare(b.project.fechaEntrega))
            .map((p) => {
              const responsables = [...new Set(p.items.map((i) => i.item.responsableId).filter(Boolean))].map((id) => data.todasLasPersonas.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
              return (
                <li key={p.project.id}>
                  <button className="w-full px-5 py-4 text-left transition-colors hover:bg-fondo" onClick={() => navegar({ nombre: 'proyecto', id: p.project.id })}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {p.project.nombre}
                          <span className="ml-2 text-xs font-normal text-tenue">{p.project.codigo}</span>
                        </p>
                        <p className="truncate text-xs text-tenue">{p.etapasEnCurso.length ? p.etapasEnCurso.join(' · ') : 'Terminado ✓'}</p>
                      </div>
                      <ChipEstado color={p.color}>{p.etiquetaEstado}</ChipEstado>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <Barra valor={p.avance} color={p.color === 'rojo' ? 'rojo' : 'tinta'} />
                      <span className="w-10 shrink-0 text-right text-sm font-semibold">{pct(p.avance)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <FechasProyecto entrega={p.project.fechaEntrega} estimada={p.estimada} />
                      <div className="flex -space-x-1.5">
                        {responsables.map((r) => (
                          <span key={r.id} title={r.nombre} className="rounded-full ring-2 ring-superficie">
                            <Avatar nombre={r.nombre} color={r.color} size="sm" />
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
        </ul>
      )}
    </Panel>
  );
}

export function General({ data, navegar }: { data: EstadoApp; navegar: Navegar }) {
  const { enviar, usuarioId } = useApp();
  const [corrigiendo, setCorrigiendo] = useState<StoredEvent | null>(null);
  const [generando, setGenerando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const yo = data.personas.find((p) => p.id === data.yo);
  const esPm = !data.login || yo?.rol === 'pm';

  async function resumen() {
    setGenerando(true);
    try {
      await enviar('/api/resumen', { workspaceId: data.workspace.id, pmId: usuarioId });
      setEnviado(true);
      setTimeout(() => setEnviado(false), 3000);
    } finally {
      setGenerando(false);
    }
  }

  return (
    <div className="space-y-6">
      {esPm && <PrimerosPasos data={data} navegar={navegar} />}
      <Cifras data={data} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="order-2 space-y-6 xl:order-1">
          <ListaProyectos data={data} navegar={navegar} />
        </div>
        <div className="order-1 space-y-6 xl:order-2">
          <Atencion data={data} navegar={navegar} />
          <Panel
            titulo="Actividad reciente"
            descripcion="Lo que el equipo reportó por sus canales"
            accion={
              esPm && (
                <Boton variante="suave" className="shrink-0 whitespace-nowrap" onClick={resumen} disabled={generando || !usuarioId} title="Te manda por tu canal el resumen agrupado por proyecto">
                  {enviado ? "Enviado" : "Enviarme resumen"}
                </Boton>
              )
            }
          >
            {data.eventos.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-tenue">Aún no llegan reportes. Cuando tu equipo escriba al WhatsApp de Over Teams, aparecerán aquí.</p>
            ) : (
              <ul className="max-h-[620px] divide-y divide-linea overflow-y-auto border-t border-linea">
                {data.eventos.slice(0, 40).map((ev) => (
                  <FilaEvento key={ev.id} ev={ev} data={data} onCorregir={esPm ? setCorrigiendo : undefined} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      {corrigiendo && <DialogoCorregir ev={corrigiendo} onCerrar={() => setCorrigiendo(null)} />}
    </div>
  );
}
