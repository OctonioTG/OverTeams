/**
 * Flujo principal del núcleo:
 *   evento normalizado → ¿quién es? → SI con contexto del espacio → actualizar
 *   avance → responder al integrante → notificar al PM → revisar alertas.
 *
 * No sabe de qué plataforma viene el evento ni qué tipo de equipo es.
 */
import { revisarAlertas } from './alertas';
import { buildSiContext } from './contexto';
import { completarEtapa, iniciarEtapa, registrarAvance, revertirCambios, sumarCantidad } from './etapas';
import { resolverPersona } from './identity';
import { nuevoId } from './ids';
import { enviarAPersona } from './mensajeria';
import { etapasTerminadas, nivelPara, notificarPMs } from './notificaciones';
import { etapaActual, etapasDeItem } from './progress';
import { getSiInterpreter } from './si';
import { UMBRAL_CONFIANZA } from './si/interpreter';
import { transcribirAudio } from './si/transcripcion';
import { resolveTemplate } from './templates';
import type { Boton, BotonPayload, CambioProgreso, ChatChannelId, Db, IncomingEvent, Person, SiResult, StoredEvent } from './types';
import { nombreProyecto, preguntaElemento, preguntaProyecto, todos } from './vocab';

export type ResultadoProceso = { evento: StoredEvent; respuesta?: string };

function persona(db: Db, id: string | null): Person | undefined {
  return id ? db.people.find((p) => p.id === id) : undefined;
}

/**
 * Espacio de trabajo de un mensaje que no dice a cuál va: el único del remitente o,
 * si tiene varios, donde reportó por última vez (prefiriendo donde es integrante).
 */
export function espacioDelRemitente(db: Db, persona: Person): string | null {
  const ids = persona.membresias.map((m) => m.workspaceId);
  if (ids.length <= 1) return ids[0] ?? null;
  const ultimo = db.events
    .filter((e) => e.personId === persona.id && ids.includes(e.workspaceId))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
  if (ultimo) return ultimo.workspaceId;
  return persona.membresias.find((m) => m.rol === 'integrante')?.workspaceId ?? ids[0];
}

/** Guarda el mensaje entrante en la bitácora de conversación (lo que se ve en el simulador). */
function registrarEntrante(db: Db, ev: IncomingEvent, personId: string, transcripcion?: string) {
  if (ev.channel === 'repo') return;
  db.chat.push({
    id: nuevoId('ch'),
    personId,
    channel: ev.channel as ChatChannelId,
    direction: 'in',
    text: ev.text,
    imageUrl: ev.imageUrl,
    audioUrl: ev.audioUrl,
    transcripcion,
    workspaceId: ev.workspaceId,
    externoId: typeof ev.meta?.wamid === 'string' ? ev.meta.wamid : undefined,
    createdAt: ev.receivedAt.toISOString(),
  });
}

/** Aplica el resultado de la SI al progreso. Devuelve los cambios hechos. */
export function aplicarResultado(db: Db, workspaceId: string, si: SiResult, now: Date): CambioProgreso[] {
  if (si.type !== 'avance' || !si.itemId) return [];
  const item = db.items.find((i) => i.id === si.itemId);
  const ws = db.workspaces.find((w) => w.id === workspaceId);
  if (!item || !ws) return [];
  const tpl = resolveTemplate(ws);
  const etapa = si.stage ?? etapaActual(item, etapasDeItem(item, tpl), db.progress);
  if (!etapa) return [];
  let cambios: CambioProgreso[];
  if (item.quantity > 1 && si.quantityDelta !== undefined) cambios = sumarCantidad(db, item, etapa, si.quantityDelta, tpl, now);
  else if (si.stageAction === 'iniciar') cambios = iniciarEtapa(db, item, etapa, tpl, now);
  else cambios = completarEtapa(db, item, etapa, tpl, now);
  if (cambios.length) registrarAvance(db, item.projectId, now);
  return cambios;
}

/** Texto de confirmación para el integrante. */
function acuse(db: Db, ev: StoredEvent, cambios: CambioProgreso[]): string | null {
  const si = ev.si!;
  const item = db.items.find((i) => i.id === si.itemId);
  const project = db.projects.find((p) => p.id === (item?.projectId ?? si.projectId));
  const pms = db.people.filter((p) => p.membresias.some((m) => m.workspaceId === ev.workspaceId && m.rol === 'pm'));
  const nombrePm = pms.map((p) => p.nombre).join(' y ') || 'el PM';
  const donde = item ? `${item.nombre}${project ? ` (${project.nombre})` : ''}` : (project?.nombre ?? '');

  if (si.type === 'problema') return `⚠️ Avisé a ${nombrePm} del problema${donde ? ` en ${donde}` : ''}. Te escribo cuando responda.`;
  if (si.type === 'duda') return `❓ Le pasé tu duda a ${nombrePm}${donde ? ` sobre ${donde}` : ''}.`;
  if (cambios.length && item) {
    const ultimo = cambios[cambios.length - 1].despues;
    const terminadas = etapasTerminadas(cambios);
    if (item.quantity > 1) {
      const fila = cambios.find((c) => c.despues.etapa === si.stage)?.despues ?? ultimo;
      return `✅ Registrado: ${fila.etapa} ${fila.status === 'done' ? item.quantity : fila.doneCount}/${item.quantity} en ${donde}.`;
    }
    const sigue = cambios.find((c) => c.despues.status === 'in_progress')?.despues.etapa;
    if (terminadas.length) return `✅ Registrado: ${terminadas[terminadas.length - 1]} terminado en ${donde}.${sigue ? ` Sigue: ${sigue}.` : ''}`;
    return `✅ Registrado: ${donde} pasó a ${ultimo.etapa}.`;
  }
  if (ev.imageUrl && donde) return `📎 Guardé tu foto en ${donde}.`;
  if (si.type === 'avance' && item) return `👍 Anotado en ${donde}.`;
  if (donde) return `📝 Anotado en ${donde}.`;
  return null;
}

function textoNotificacion(db: Db, ev: StoredEvent, cambios: CambioProgreso[]): string {
  const si = ev.si!;
  const ws = db.workspaces.find((w) => w.id === ev.workspaceId)!;
  const v = resolveTemplate(ws).vocabulario;
  const quien = persona(db, ev.personId)?.nombre ?? 'Alguien';
  const item = db.items.find((i) => i.id === si.itemId);
  const project = db.projects.find((p) => p.id === (item?.projectId ?? si.projectId));
  const proyecto = project ? ` (${nombreProyecto(v, project)})` : '';
  const cita = ev.transcripcion ?? ev.text;
  if (si.type === 'problema') return `⚠️ *Problema* · ${quien}${item ? ` en ${item.nombre}` : ''}${proyecto}: “${cita}”\nResponde a este mensaje para contestarle a ${quien}.`;
  if (si.type === 'duda') return `❓ *Duda* · ${quien}${item ? ` sobre ${item.nombre}` : ''}${proyecto}: “${cita}”\nResponde a este mensaje para contestarle a ${quien}.`;
  const terminadas = etapasTerminadas(cambios);
  if (terminadas.length && item) return `✅ ${quien} terminó *${terminadas.join(', ')}* en ${item.nombre}${proyecto}.`;
  return si.summary;
}

/** Notifica al PM y revisa si alguna alerta cambió. */
async function despuesDeAplicar(db: Db, ev: StoredEvent, cambios: CambioProgreso[], now: Date) {
  const si = ev.si!;
  await notificarPMs(
    db,
    {
      workspaceId: ev.workspaceId,
      texto: textoNotificacion(db, ev, cambios),
      nivel: nivelPara(si, cambios),
      eventId: ev.id,
      projectId: si.projectId ?? undefined,
      origenPersonId: ev.personId ?? undefined,
      imageUrl: ev.imageUrl,
    },
    now,
  );
  await revisarAlertas(db, ev.workspaceId, now);
}

async function responder(db: Db, ev: StoredEvent, texto: string | null, botones?: Boton[]) {
  if (!texto || !ev.personId || ev.channel === 'repo') return;
  await enviarAPersona(db, ev.personId, { text: texto, botones, workspaceId: ev.workspaceId }, ev.channel as ChatChannelId);
}

/** Si la SI no está segura, el bot pregunta con botones usando el vocabulario de la plantilla. */
async function preguntarAclaracion(db: Db, ev: StoredEvent): Promise<string> {
  const si = ev.si!;
  const ws = db.workspaces.find((w) => w.id === ev.workspaceId)!;
  const v = resolveTemplate(ws).vocabulario;
  const projectIds = si.candidatos?.projectIds ?? [];
  const intro = ev.imageUrl && !ev.text && !ev.transcripcion ? '📷 Recibí tu foto. ' : '';

  if (!si.projectId && projectIds.length > 1) {
    const botones: Boton[] = projectIds.map((id) => ({
      label: db.projects.find((p) => p.id === id)!.nombre,
      payload: { tipo: 'aclarar_proyecto', eventId: ev.id, projectId: id },
    }));
    const texto = `${intro}${preguntaProyecto(v)}`;
    await responder(db, ev, texto, botones);
    return texto;
  }
  const projectId = si.projectId ?? projectIds[0];
  return preguntarElemento(db, ev, projectId, intro);
}

async function preguntarElemento(db: Db, ev: StoredEvent, projectId: string, intro = ''): Promise<string> {
  const ws = db.workspaces.find((w) => w.id === ev.workspaceId)!;
  const v = resolveTemplate(ws).vocabulario;
  const candidatos = ev.si?.candidatos?.itemIds ?? [];
  let items = db.items.filter((i) => i.projectId === projectId && candidatos.includes(i.id));
  if (items.length === 0) items = db.items.filter((i) => i.projectId === projectId);
  const botones: Boton[] = items.map((i) => ({ label: i.nombre, payload: { tipo: 'aclarar_elemento', eventId: ev.id, itemId: i.id, projectId } }));
  if (items.length > 1) botones.push({ label: todos(v), payload: { tipo: 'aclarar_elemento', eventId: ev.id, itemId: 'todos', projectId } });
  const texto = `${intro}${preguntaElemento(v)}`;
  await responder(db, ev, texto, botones);
  return texto;
}

/** Punto de entrada: cualquier evento de cualquier canal. */
export async function procesarEvento(db: Db, ev: IncomingEvent): Promise<ResultadoProceso> {
  const now = ev.receivedAt;
  const remitente = resolverPersona(db, ev.channel, ev.senderIdentity);
  const transcripcion = await transcribirAudio(ev);
  const base: StoredEvent = {
    ...ev,
    receivedAt: now.toISOString(),
    personId: remitente?.id ?? null,
    transcripcion,
    si: null,
    estado: 'sin_remitente',
    corregidoPorPm: false,
  };

  if (!remitente) {
    db.events.push(base);
    return { evento: base, respuesta: 'Remitente no registrado' };
  }
  // Canales compartidos (un solo número de WhatsApp para todos): el espacio se deduce del remitente.
  if (!remitente.membresias.some((m) => m.workspaceId === ev.workspaceId)) {
    const deducido = espacioDelRemitente(db, remitente);
    if (!deducido) {
      db.events.push(base);
      return { evento: base, respuesta: 'Remitente sin espacio de trabajo' };
    }
    base.workspaceId = deducido;
  }
  registrarEntrante(db, { ...ev, workspaceId: base.workspaceId }, remitente.id, transcripcion);

  const ctx = buildSiContext(db, base.workspaceId, remitente, now);
  const si = await getSiInterpreter().interpret(
    { channel: ev.channel, kind: ev.kind, text: transcripcion ?? ev.text, imageUrl: ev.imageUrl, meta: ev.meta },
    ctx,
  );
  const evento: StoredEvent = { ...base, si, estado: 'registrado' };
  db.events.push(evento);

  const dudoso = si.confidence < UMBRAL_CONFIANZA;
  if (dudoso && ev.channel !== 'repo' && (si.candidatos?.itemIds.length || si.candidatos?.projectIds.length)) {
    evento.estado = 'pendiente_aclaracion';
    // Un problema no espera: se avisa al PM aunque aún no sepamos de qué elemento es.
    if (si.type === 'problema' || si.type === 'duda') await despuesDeAplicar(db, evento, [], now);
    const respuesta = await preguntarAclaracion(db, evento);
    return { evento, respuesta };
  }
  if (dudoso) {
    // Repositorio sin elemento identificado: queda para que el PM lo clasifique.
    evento.estado = 'pendiente_aclaracion';
    return { evento };
  }

  const cambios = aplicarResultado(db, evento.workspaceId, si, now);
  if (cambios.length) {
    evento.estado = 'aplicado';
    evento.aplicado = { itemId: si.itemId!, cambios };
  }
  const respuesta = acuse(db, evento, cambios);
  await responder(db, evento, respuesta);
  await despuesDeAplicar(db, evento, cambios, now);
  return { evento, respuesta: respuesta ?? undefined };
}

/** Termina un evento que estaba esperando aclaración. */
async function finalizarAclaracion(db: Db, evento: StoredEvent, projectId: string, itemId: string | null, now: Date) {
  const si = evento.si!;
  const item = itemId ? db.items.find((i) => i.id === itemId) : undefined;
  const ws = db.workspaces.find((w) => w.id === evento.workspaceId)!;
  const tpl = resolveTemplate(ws);
  const nuevo: SiResult = { ...si, projectId, itemId, confidence: 1, candidatos: undefined };
  if (item && nuevo.type === 'avance' && nuevo.stage === null && !evento.imageUrl) {
    nuevo.stage = etapaActual(item, etapasDeItem(item, tpl), db.progress);
  }
  // Una foto sin texto solo se adjunta a la línea de tiempo.
  if (!evento.text && !evento.transcripcion) nuevo.type = 'info';
  const project = db.projects.find((p) => p.id === projectId);
  nuevo.summary = `${persona(db, evento.personId)?.nombre ?? 'Alguien'} ${evento.imageUrl ? 'mandó una foto de' : 'reportó en'} ${item?.nombre ?? project?.nombre ?? ''}${item && project ? ` (${project.nombre})` : ''}`;
  if (si.type === 'problema' || si.type === 'duda') nuevo.summary = si.summary;
  evento.si = nuevo;
  const cambios = aplicarResultado(db, evento.workspaceId, nuevo, now);
  evento.estado = cambios.length ? 'aplicado' : 'registrado';
  if (cambios.length) evento.aplicado = { itemId: itemId!, cambios };
  await responder(db, evento, acuse(db, evento, cambios));
  // Los problemas y dudas ya se notificaron al llegar.
  if (si.type !== 'problema' && si.type !== 'duda') await despuesDeAplicar(db, evento, cambios, now);
}

/** El integrante tocó un botón de aclaración. */
export async function resolverAclaracion(db: Db, payload: BotonPayload, now = new Date()): Promise<void> {
  if (payload.tipo !== 'aclarar_proyecto' && payload.tipo !== 'aclarar_elemento') return;
  const evento = db.events.find((e) => e.id === payload.eventId);
  if (!evento?.si || evento.estado !== 'pendiente_aclaracion') return;

  if (payload.tipo === 'aclarar_proyecto') {
    const candidatos = (evento.si.candidatos?.itemIds ?? []).filter((id) => db.items.find((i) => i.id === id)?.projectId === payload.projectId);
    evento.si = { ...evento.si, projectId: payload.projectId, candidatos: { projectIds: [payload.projectId], itemIds: candidatos } };
    const delProyecto = db.items.filter((i) => i.projectId === payload.projectId);
    const opciones = candidatos.length ? candidatos : delProyecto.map((i) => i.id);
    if (opciones.length === 1) return finalizarAclaracion(db, evento, payload.projectId, opciones[0], now);
    await preguntarElemento(db, evento, payload.projectId);
    return;
  }
  await finalizarAclaracion(db, evento, payload.projectId, payload.itemId === 'todos' ? null : payload.itemId, now);
}

/**
 * El PM corrige un evento mal clasificado: se deshace lo que aplicó y se
 * aplica al elemento (y etapa) correctos. Los avances se recalculan solos.
 */
export function corregirEvento(db: Db, eventId: string, itemId: string, stage: string | null, now = new Date()): StoredEvent | null {
  const evento = db.events.find((e) => e.id === eventId);
  const item = db.items.find((i) => i.id === itemId);
  if (!evento || !item) return null;
  const anterior = evento.aplicado;
  if (anterior?.cambios.length) {
    revertirCambios(db, anterior.cambios);
    const previo = db.items.find((i) => i.id === anterior.itemId);
    if (previo) registrarAvance(db, previo.projectId, now);
  }
  const si: SiResult = {
    ...(evento.si ?? { type: 'avance', urgency: 'normal', summary: '' }),
    projectId: item.projectId,
    itemId,
    stage: stage ?? evento.si?.stage ?? null,
    confidence: 1,
    candidatos: undefined,
  } as SiResult;
  if (si.type === 'info' && stage) si.type = 'avance';
  // La etapa original pudo no existir en el nuevo elemento: se deja en la actual.
  const ws = db.workspaces.find((w) => w.id === evento.workspaceId)!;
  if (si.stage && !etapasDeItem(item, resolveTemplate(ws)).includes(si.stage)) si.stage = null;
  const quien = persona(db, evento.personId)?.nombre ?? 'Alguien';
  si.summary = `${quien}: ${si.stage ?? 'avance'} en ${item.nombre} (corregido por PM)`;
  const cambios = aplicarResultado(db, evento.workspaceId, si, now);
  evento.si = si;
  evento.corregidoPorPm = true;
  evento.estado = cambios.length ? 'aplicado' : 'registrado';
  evento.aplicado = cambios.length ? { itemId, cambios } : undefined;
  return evento;
}
