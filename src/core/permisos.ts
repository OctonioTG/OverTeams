/** Quién puede hacer qué: los PM administran sus espacios; los integrantes solo consultan. */
import type { AccionDashboard } from './acciones';
import type { Db, Person } from './types';

export function esMiembro(p: Person, workspaceId: string): boolean {
  return p.membresias.some((m) => m.workspaceId === workspaceId);
}

export function esPmDe(p: Person, workspaceId: string): boolean {
  return p.membresias.some((m) => m.workspaceId === workspaceId && m.rol === 'pm');
}

function wsDeItem(db: Db, itemId: string): string | null {
  const item = db.items.find((i) => i.id === itemId);
  return db.projects.find((p) => p.id === item?.projectId)?.workspaceId ?? null;
}

/** Espacio de trabajo sobre el que actúa una acción del dashboard (null = no aplica). */
export function workspaceDeAccion(db: Db, a: AccionDashboard): string | null {
  switch (a.tipo) {
    case 'mover_etapa':
    case 'reasignar':
      return wsDeItem(db, a.itemId);
    case 'cambiar_fecha':
    case 'campos_proyecto':
    case 'crear_elemento':
      return db.projects.find((p) => p.id === a.projectId)?.workspaceId ?? null;
    case 'corregir_evento':
    case 'resolver_evento':
      return db.events.find((e) => e.id === a.eventId)?.workspaceId ?? null;
    case 'guardar_config':
    case 'crear_proyecto':
    case 'guardar_persona':
    case 'quitar_persona':
      return a.workspaceId;
    case 'crear_espacio':
      return null;
  }
}

/** ¿Puede esta persona ejecutar la acción? Corregir un evento también exige que el elemento destino sea del mismo espacio. */
export function puedeEjecutar(db: Db, p: Person, a: AccionDashboard): boolean {
  if (a.tipo === 'crear_espacio') return true;
  const ws = workspaceDeAccion(db, a);
  if (!ws || !esPmDe(p, ws)) return false;
  if (a.tipo === 'corregir_evento' || a.tipo === 'reasignar') {
    if (wsDeItem(db, a.itemId) !== ws) return false;
  }
  if (a.tipo === 'reasignar' && a.personId) {
    const destino = db.people.find((x) => x.id === a.personId);
    if (!destino || !esMiembro(destino, ws)) return false;
  }
  return true;
}
