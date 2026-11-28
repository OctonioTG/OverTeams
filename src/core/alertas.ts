/**
 * Detecta alertas nuevas (un proyecto pasa a "en riesgo", un elemento se
 * detiene, PR estancado…) y avisa al PM solo una vez por alerta.
 */
import type { ProjectView } from './estado';
import { notificarPMs } from './notificaciones';
import type { Db } from './types';
import { vistasDeEspacio } from './vistas';
import { nombreProyecto } from './vocab';

type AlertaActual = { clave: string; texto: string; projectId: string };

const ICONO: Record<string, string> = { atrasado: '🔴', detenido: '⏸️', en_riesgo: '🟡' };

export function alertasActuales(db: Db, workspaceId: string, now: Date): AlertaActual[] {
  const { tpl, proyectos } = vistasDeEspacio(db, workspaceId, now);
  const v = tpl.vocabulario;
  return proyectos.flatMap((pv: ProjectView) =>
    pv.banderas.map((b) => {
      const item = b.itemId ? pv.items.find((i) => i.item.id === b.itemId)?.item : undefined;
      const sujeto = item ? `${item.nombre} (${nombreProyecto(v, pv.project)})` : nombreProyecto(v, pv.project);
      return {
        clave: `${workspaceId}:${pv.project.id}:${b.itemId ?? ''}:${b.estado}`,
        projectId: pv.project.id,
        texto: `${ICONO[b.estado] ?? '🟡'} ${sujeto} está *${b.etiqueta}*: ${b.detalle}.`,
      };
    }),
  );
}

/** Marca como ya conocidas las alertas existentes (al crear la demo). */
export function sembrarAlertasConocidas(db: Db, now: Date): void {
  db.alertasNotificadas = db.workspaces.flatMap((w) => alertasActuales(db, w.id, now).map((a) => a.clave));
}

export async function revisarAlertas(db: Db, workspaceId: string, now: Date): Promise<number> {
  const actuales = alertasActuales(db, workspaceId, now);
  const conocidas = new Set(db.alertasNotificadas);
  const nuevas = actuales.filter((a) => !conocidas.has(a.clave));
  for (const a of nuevas) {
    await notificarPMs(db, { workspaceId, texto: a.texto, nivel: 'instant', projectId: a.projectId }, now);
  }
  // Las alertas que ya no aplican se olvidan, para avisar de nuevo si regresan.
  const otras = db.alertasNotificadas.filter((c) => !c.startsWith(`${workspaceId}:`));
  db.alertasNotificadas = [...otras, ...actuales.map((a) => a.clave)];
  return nuevas.length;
}
