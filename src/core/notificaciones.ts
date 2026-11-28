/**
 * Notificaciones al PM: instantáneas (problemas, dudas, etapas terminadas,
 * alertas nuevas) o en resumen del día (todo lo demás).
 */
import { vistasDeEspacio } from './vistas';
import { canalDe, pmsDe } from './identity';
import { nuevoId } from './ids';
import { enviarAPersona } from './mensajeria';
import { resolveTemplate } from './templates';
import type { CambioProgreso, Db, NivelNotificacion, Notification, SiResult } from './types';
import { nombreProyecto } from './vocab';

export type NuevaNotificacion = {
  workspaceId: string;
  texto: string;
  nivel: NivelNotificacion;
  eventId?: string;
  projectId?: string;
  origenPersonId?: string;
  imageUrl?: string;
};

/** Crea una notificación por cada PM del espacio y manda de inmediato las instantáneas. */
export async function notificarPMs(db: Db, n: NuevaNotificacion, now: Date): Promise<Notification[]> {
  const creadas: Notification[] = [];
  for (const pm of pmsDe(db, n.workspaceId)) {
    if (pm.id === n.origenPersonId) continue;
    const notif: Notification = {
      id: nuevoId('nt'),
      destinatarioId: pm.id,
      channel: canalDe(pm, n.workspaceId),
      enviada: false,
      creadaEn: now.toISOString(),
      ...n,
    };
    db.notifications.push(notif);
    if (n.nivel === 'instant') {
      await enviarAPersona(db, pm.id, { text: n.texto, imageUrl: n.imageUrl, workspaceId: n.workspaceId, notificationId: notif.id });
      notif.enviada = true;
    }
    creadas.push(notif);
  }
  return creadas;
}

export function etapasTerminadas(cambios: CambioProgreso[]): string[] {
  return cambios.filter((c) => c.antes.status !== 'done' && c.despues.status === 'done').map((c) => c.despues.etapa);
}

/** Instantánea: problemas, dudas, urgencias y etapas terminadas. Lo demás va al resumen. */
export function nivelPara(si: SiResult, cambios: CambioProgreso[]): NivelNotificacion {
  if (si.type === 'problema' || si.type === 'duda' || si.urgency === 'alta') return 'instant';
  return etapasTerminadas(cambios).length ? 'instant' : 'digest';
}

/** El PM contesta una notificación: la respuesta le llega al integrante por SU canal. */
export async function responderNotificacion(db: Db, pmId: string, notificationId: string, texto: string): Promise<string | null> {
  const notif = db.notifications.find((n) => n.id === notificationId);
  const pm = db.people.find((p) => p.id === pmId);
  if (!notif?.origenPersonId || !pm) return null;
  const canal = await enviarAPersona(db, notif.origenPersonId, { text: `💬 ${pm.nombre}: ${texto}`, workspaceId: notif.workspaceId });
  const evento = notif.eventId ? db.events.find((e) => e.id === notif.eventId) : undefined;
  if (evento && (evento.si?.type === 'problema' || evento.si?.type === 'duda')) evento.resuelto = true;
  return canal;
}

function porcentaje(n: number): string {
  return `${Math.round(n * 100)}%`;
}

/** "Generar resumen del día": agrupa lo pendiente por proyecto y lo manda al PM. */
export async function generarResumen(db: Db, workspaceId: string, pmId: string, now: Date): Promise<string> {
  const ws = db.workspaces.find((w) => w.id === workspaceId)!;
  const tpl = resolveTemplate(ws);
  const v = tpl.vocabulario;
  const { proyectos } = vistasDeEspacio(db, workspaceId, now);
  const inicioDia = new Date(now);
  inicioDia.setHours(0, 0, 0, 0);

  const pendientes = db.notifications.filter((n) => n.workspaceId === workspaceId && n.destinatarioId === pmId && n.nivel === 'digest' && !n.enviada);
  const eventosHoy = db.events.filter((e) => e.workspaceId === workspaceId && e.receivedAt >= inicioDia.toISOString() && e.si);

  const lineas: string[] = [`🗒️ *Resumen del día* · ${ws.nombre}`];
  for (const pv of proyectos) {
    const delProyecto = eventosHoy.filter((e) => e.si?.projectId === pv.project.id);
    const notas = pendientes.filter((n) => n.projectId === pv.project.id && !delProyecto.some((e) => e.id === n.eventId));
    if (!delProyecto.length && !notas.length) continue;
    lineas.push('', `*${nombreProyecto(v, pv.project)}* · ${porcentaje(pv.avance)} · ${pv.etiquetaEstado}`);
    for (const e of delProyecto) lineas.push(`• ${e.si!.summary}`);
    for (const n of notas) lineas.push(`• ${n.texto}`);
  }
  if (lineas.length === 1) lineas.push('', 'Sin novedades hoy.');

  const enRiesgo = proyectos.filter((p) => p.color === 'rojo' || p.color === 'amarillo');
  if (enRiesgo.length) {
    lineas.push('', '*Pendientes de atención*');
    for (const p of enRiesgo) lineas.push(`• ${p.project.nombre}: ${p.etiquetaEstado}`);
  }

  const texto = lineas.join('\n');
  await enviarAPersona(db, pmId, { text: texto, workspaceId });
  for (const n of pendientes) n.enviada = true;
  return texto;
}
