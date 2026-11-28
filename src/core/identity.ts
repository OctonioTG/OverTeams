/**
 * Resuelve quién es la persona a partir de su cuenta en cualquier canal.
 * Una persona puede tener varias cuentas ligadas (WhatsApp, Discord, Teams, repo…).
 */
import type { ChannelId, ChatChannelId, Db, Person, Rol } from './types';

function normalizarIdentidad(valor: string): string {
  return valor.replace(/[\s()-]/g, '').toLowerCase();
}

export function resolverPersona(db: Db, channel: ChannelId, identidad: string): Person | null {
  const buscada = normalizarIdentidad(identidad);
  return db.people.find((p) => {
    const propia = p.identidades[channel];
    return propia !== undefined && normalizarIdentidad(propia) === buscada;
  }) ?? null;
}

export function rolEn(persona: Person, workspaceId: string): Rol | null {
  return persona.membresias.find((m) => m.workspaceId === workspaceId)?.rol ?? null;
}

/** Canal por el que se le escribe a la persona en ese espacio de trabajo. */
export function canalDe(persona: Person, workspaceId?: string): ChatChannelId {
  const m = workspaceId ? persona.membresias.find((x) => x.workspaceId === workspaceId) : undefined;
  return m?.canal ?? persona.canalPreferido;
}

export function pmsDe(db: Db, workspaceId: string): Person[] {
  return db.people.filter((p) => rolEn(p, workspaceId) === 'pm');
}

export function miembrosDe(db: Db, workspaceId: string): Person[] {
  return db.people.filter((p) => p.membresias.some((m) => m.workspaceId === workspaceId));
}
