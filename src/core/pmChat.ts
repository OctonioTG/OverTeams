/**
 * Chat del PM con el bot: consultas en lenguaje natural y acciones con
 * confirmación. Las respuestas son cortas y usan el vocabulario del espacio.
 */
import { NOMBRE_CANAL } from './canales';
import type { ProjectView } from './estado';
import { fechaCorta, hace } from './fechas';
import { canalDe, miembrosDe, rolEn } from './identity';
import { nuevoId } from './ids';
import { enviarAPersona } from './mensajeria';
import { entregasEnDias } from './metricas';
import { generarResumen, responderNotificacion } from './notificaciones';
import { getPmAssistant } from './si';
import type { PmContext, PmInterpretacion } from './si/pmAssistant';
import { resolveTemplate } from './templates';
import type { AccionPendiente, Boton, ChatChannelId, Db, Person, Vocabulario } from './types';
import { vistasDeEspacio } from './vistas';
import { atrasados, conArticulo, nombreProyecto } from './vocab';

export type RespuestaPm = { text: string; imagenes?: string[]; botones?: Boton[]; workspaceId?: string };

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function contextoPm(db: Db, pm: Person, now: Date): PmContext {
  const espacios = pm.membresias
    .filter((m) => m.rol === 'pm')
    .map((m) => {
      const workspace = db.workspaces.find((w) => w.id === m.workspaceId)!;
      const projects = db.projects.filter((p) => p.workspaceId === workspace.id);
      const ids = new Set(projects.map((p) => p.id));
      return {
        workspace,
        tpl: resolveTemplate(workspace),
        projects,
        items: db.items.filter((i) => ids.has(i.projectId)),
        people: miembrosDe(db, workspace.id),
      };
    });
  return { pm, espacios, now };
}

function lineaItem(iv: ProjectView['items'][number]): string {
  if (iv.item.quantity > 1) {
    const enCurso = iv.filas.filter((f) => f.status === 'in_progress').map((f) => `${f.etapa} ${f.doneCount}/${iv.item.quantity}`);
    return `• ${iv.item.nombre}: ${enCurso.join(' · ') || (iv.etapaActual ?? 'Terminado')}`;
  }
  return `• ${iv.item.nombre}: ${iv.etapaActual ?? 'Terminado ✔'} (${pct(iv.avance)})`;
}

function estadoProyecto(v: Vocabulario, pv: ProjectView, db: Db): string {
  const responsables = (id: string | null) => db.people.find((p) => p.id === id)?.nombre;
  const lineas = [
    `📋 *${nombreProyecto(v, pv.project)}* — ${pct(pv.avance)} · ${pv.etiquetaEstado}`,
    ...pv.items.map((iv) => `${lineaItem(iv)}${responsables(iv.item.responsableId) ? ` — ${responsables(iv.item.responsableId)}` : ''}`),
    `📅 Entrega: ${fechaCorta(pv.project.fechaEntrega)} · Estimada: ${pv.estimada ? fechaCorta(pv.estimada) : 'sin ritmo suficiente'}`,
  ];
  for (const b of pv.banderas.slice(0, 3)) lineas.push(`⚠️ ${b.etiqueta}: ${b.detalle}`);
  return lineas.join('\n');
}

function ayuda(v: Vocabulario, motivo?: string): string {
  return [
    motivo ?? 'No entendí la pregunta. Puedes pedirme, por ejemplo:',
    `• ¿cómo va ${conArticulo(v, 'proyecto').toLowerCase()} …?`,
    '• ¿qué se entrega esta semana?',
    '• ¿qué hizo Juan hoy?',
    '• ¿qué está atrasado? / ¿quién está bloqueado?',
    `• pásale ${conArticulo(v, 'elemento').toLowerCase()} … a …`,
    '• cambia la entrega de … al 5 de diciembre',
  ].join('\n');
}

/** Ejecuta la intención y arma la respuesta. */
async function ejecutar(db: Db, pm: Person, interp: PmInterpretacion, now: Date): Promise<RespuestaPm> {
  const ws = db.workspaces.find((w) => w.id === interp.workspaceId)!;
  const { tpl, proyectos } = vistasDeEspacio(db, ws.id, now);
  const v = tpl.vocabulario;
  const intent = interp.intent;
  const base = { workspaceId: ws.id };

  switch (intent.tipo) {
    case 'estado_proyecto': {
      const pv = proyectos.find((p) => p.project.id === intent.projectId)!;
      return { ...base, text: estadoProyecto(v, pv, db) };
    }
    case 'panorama': {
      const lineas = [`📊 *${ws.nombre}*`, ...proyectos.map((p) => `• ${p.project.nombre}: ${pct(p.avance)} · ${p.etiquetaEstado}`)];
      return { ...base, text: lineas.join('\n') };
    }
    case 'entregas_semana': {
      const lista = entregasEnDias(proyectos, now, 7);
      if (!lista.length) return { ...base, text: `No hay entregas en los próximos 7 días en ${ws.nombre}.` };
      return {
        ...base,
        text: [`📦 *Entregas de esta semana* (${ws.nombre})`, ...lista.map((p) => `• ${fechaCorta(p.project.fechaEntrega)} — ${p.project.nombre}: ${pct(p.avance)} · ${p.etiquetaEstado}`)].join('\n'),
      };
    }
    case 'actividad_persona': {
      const persona = db.people.find((p) => p.id === intent.personId)!;
      const inicio = new Date(now);
      inicio.setHours(0, 0, 0, 0);
      const suyos = db.events.filter((e) => e.personId === persona.id && e.workspaceId === ws.id && e.si).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      const hoy = suyos.filter((e) => e.receivedAt >= inicio.toISOString());
      if (hoy.length) return { ...base, text: [`👷 *${persona.nombre} hoy*`, ...hoy.map((e) => `• ${e.si!.summary}`)].join('\n') };
      const ultimo = suyos[0];
      return { ...base, text: ultimo ? `${persona.nombre} no ha reportado hoy. Su último reporte fue ${hace(ultimo.receivedAt, now)}: ${ultimo.si!.summary}.` : `${persona.nombre} no tiene reportes todavía.` };
    }
    case 'fotos': {
      const fotos = db.events
        .filter((e) => e.workspaceId === ws.id && e.imageUrl && (!intent.itemId || e.si?.itemId === intent.itemId) && (!intent.projectId || e.si?.projectId === intent.projectId))
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
        .slice(0, 4);
      const nombre = intent.projectId ? db.projects.find((p) => p.id === intent.projectId)?.nombre : ws.nombre;
      if (!fotos.length) return { ...base, text: `No hay fotos de ${nombre}.` };
      return { ...base, text: `📷 Fotos de ${nombre} (${fotos.length}):`, imagenes: fotos.map((f) => f.imageUrl!) };
    }
    case 'atrasados': {
      const lista = proyectos.filter((p) => p.color === 'rojo' || p.color === 'amarillo');
      if (!lista.length) return { ...base, text: `Todo va a tiempo en ${ws.nombre}. 🎉` };
      return {
        ...base,
        text: [`🚦 *${atrasados(v)} o en riesgo* (${ws.nombre})`, ...lista.map((p) => `• ${p.color === 'rojo' ? '🔴' : '🟡'} ${p.project.nombre}: ${p.etiquetaEstado} — ${p.banderas[0]?.detalle ?? ''}`)].join('\n'),
      };
    }
    case 'bloqueados': {
      const desde = new Date(now.getTime() - 3 * 864e5).toISOString();
      const problemas = db.events.filter((e) => e.workspaceId === ws.id && e.si?.type === 'problema' && !e.resuelto && e.receivedAt >= desde);
      if (!problemas.length) return { ...base, text: 'Nadie ha reportado bloqueos en los últimos 3 días.' };
      return {
        ...base,
        text: ['⛔ *Bloqueos sin resolver*', ...problemas.map((e) => `• ${db.people.find((p) => p.id === e.personId)?.nombre}: “${e.transcripcion ?? e.text}” (${hace(e.receivedAt, now)})`)].join('\n'),
      };
    }
    case 'reasignar': {
      const item = db.items.find((i) => i.id === intent.itemId)!;
      const de = db.people.find((p) => p.id === item.responsableId);
      const a = db.people.find((p) => p.id === intent.personId)!;
      const accion: AccionPendiente = { id: nuevoId('ac'), tipo: 'reasignar', workspaceId: ws.id, itemId: item.id, deId: de?.id ?? null, aId: a.id, pmId: pm.id };
      db.acciones.push(accion);
      return {
        ...base,
        text: `¿Reasigno *${item.nombre}*${de ? ` de ${de.nombre}` : ''} a ${a.nombre}?`,
        botones: [
          { label: 'Sí', payload: { tipo: 'confirmar_accion', accionId: accion.id } },
          { label: 'No', payload: { tipo: 'cancelar_accion', accionId: accion.id } },
        ],
      };
    }
    case 'cambiar_fecha': {
      const project = db.projects.find((p) => p.id === intent.projectId)!;
      const accion: AccionPendiente = { id: nuevoId('ac'), tipo: 'cambiar_fecha', workspaceId: ws.id, projectId: project.id, fecha: intent.fecha, pmId: pm.id };
      db.acciones.push(accion);
      return {
        ...base,
        text: `¿Cambio la entrega de ${conArticulo(v, 'proyecto').toLowerCase()} ${project.codigo} ${project.nombre} del ${fechaCorta(project.fechaEntrega)} al ${fechaCorta(intent.fecha)}?`,
        botones: [
          { label: 'Sí', payload: { tipo: 'confirmar_accion', accionId: accion.id } },
          { label: 'No', payload: { tipo: 'cancelar_accion', accionId: accion.id } },
        ],
      };
    }
    case 'resumen': {
      await generarResumen(db, ws.id, pm.id, now);
      return { ...base, text: '' };
    }
    case 'ayuda':
      return { ...base, text: ayuda(v, intent.motivo) };
  }
}

async function enviar(db: Db, pm: Person, r: RespuestaPm) {
  if (!r.text) return;
  await enviarAPersona(db, pm.id, { text: r.text, imagenes: r.imagenes, botones: r.botones, workspaceId: r.workspaceId }, canalDe(pm, r.workspaceId));
}

/** Guarda el mensaje del PM en su conversación. */
function registrarMensajePm(db: Db, pm: Person, texto: string, now: Date, replyToNotificationId?: string, externoId?: string) {
  const ws = pm.membresias.find((m) => m.rol === 'pm')?.workspaceId;
  db.chat.push({
    id: nuevoId('ch'),
    personId: pm.id,
    channel: canalDe(pm, ws),
    direction: 'in',
    text: texto,
    replyToNotificationId,
    workspaceId: ws,
    externoId,
    createdAt: now.toISOString(),
  });
}

/** Mensaje del PM al bot (consulta, acción o respuesta a una notificación). */
export async function atenderPm(db: Db, pmId: string, texto: string, opts: { replyToNotificationId?: string; workspaceId?: string; registrar?: boolean; externoId?: string } = {}, now = new Date()): Promise<RespuestaPm> {
  const pm = db.people.find((p) => p.id === pmId);
  if (!pm || !pm.membresias.some((m) => m.rol === 'pm')) throw new Error('La persona no es PM de ningún espacio');
  if (opts.registrar !== false) registrarMensajePm(db, pm, texto, now, opts.replyToNotificationId, opts.externoId);

  if (opts.replyToNotificationId) {
    const notif = db.notifications.find((n) => n.id === opts.replyToNotificationId);
    const destinatario = db.people.find((p) => p.id === notif?.origenPersonId);
    const canal = await responderNotificacion(db, pm.id, opts.replyToNotificationId, texto);
    const r: RespuestaPm = { text: canal && destinatario ? `↪️ Le mandé tu respuesta a ${destinatario.nombre} por ${NOMBRE_CANAL[canal as ChatChannelId]}.` : 'No encontré a quién responderle.', workspaceId: notif?.workspaceId };
    await enviar(db, pm, r);
    return r;
  }

  const ctx = contextoPm(db, pm, now);
  const interp = await getPmAssistant().interpretar(texto, ctx, opts.workspaceId);
  if (!interp.workspaceId) {
    const r: RespuestaPm = {
      text: '¿De qué espacio de trabajo hablas?',
      botones: (interp.candidatosEspacio ?? []).map((id) => ({
        label: db.workspaces.find((w) => w.id === id)!.nombre,
        payload: { tipo: 'elegir_espacio', workspaceId: id, consulta: texto },
      })),
    };
    await enviar(db, pm, r);
    return r;
  }
  const r = await ejecutar(db, pm, interp, now);
  await enviar(db, pm, r);
  return r;
}

/** Botones del chat del PM: confirmar/cancelar acciones y elegir espacio. */
export async function botonPm(db: Db, pmId: string, payload: Boton['payload'], now = new Date()): Promise<void> {
  const pm = db.people.find((p) => p.id === pmId)!;
  if (payload.tipo === 'elegir_espacio') {
    await atenderPm(db, pmId, payload.consulta, { workspaceId: payload.workspaceId, registrar: false }, now);
    return;
  }
  if (payload.tipo !== 'confirmar_accion' && payload.tipo !== 'cancelar_accion') return;
  const accion = db.acciones.find((a) => a.id === payload.accionId);
  if (!accion) return;
  db.acciones = db.acciones.filter((a) => a.id !== accion.id);
  if (payload.tipo === 'cancelar_accion') {
    await enviar(db, pm, { text: 'Listo, no cambié nada.', workspaceId: accion.workspaceId });
    return;
  }
  const texto = aplicarAccion(db, accion);
  await enviar(db, pm, { text: texto, workspaceId: accion.workspaceId });
  if (accion.tipo === 'reasignar') {
    const item = db.items.find((i) => i.id === accion.itemId)!;
    const project = db.projects.find((p) => p.id === item.projectId)!;
    await enviarAPersona(db, accion.aId, { text: `📌 ${pm.nombre} te asignó ${item.nombre} (${project.nombre}).`, workspaceId: accion.workspaceId });
  }
}

export function aplicarAccion(db: Db, accion: AccionPendiente): string {
  if (accion.tipo === 'reasignar') {
    const item = db.items.find((i) => i.id === accion.itemId)!;
    item.responsableId = accion.aId;
    const a = db.people.find((p) => p.id === accion.aId)!;
    return `✅ Listo: ${item.nombre} ahora es de ${a.nombre}.`;
  }
  const project = db.projects.find((p) => p.id === accion.projectId)!;
  project.fechaEntrega = accion.fecha;
  return `✅ Listo: la entrega de ${project.nombre} quedó para el ${fechaCorta(accion.fecha)}.`;
}

export function esPm(db: Db, personId: string, workspaceId: string): boolean {
  const p = db.people.find((x) => x.id === personId);
  return !!p && rolEn(p, workspaceId) === 'pm';
}
