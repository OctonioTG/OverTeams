/**
 * Resuelve quién es la persona a partir de su cuenta en cualquier canal.
 * Una persona puede tener varias cuentas ligadas (WhatsApp, Discord, Teams, repo…).
 */
import type { ChannelId, ChatChannelId, Db, Person, Rol } from './types';

function normalizarIdentidad(valor: string): string {
  return valor.replace(/[\s()-]/g, '').toLowerCase();
}

/**
 * Compara teléfonos aunque estén escritos distinto: "+52 55 1234 5678",
 * "5215512345678" (México agrega un 1 en WhatsApp) o solo los últimos 10 dígitos.
 */
export function mismoTelefono(a: string, b: string): boolean {
  const da = a.replace(/\D/g, '');
  const dbb = b.replace(/\D/g, '');
  if (!da || !dbb) return false;
  if (da === dbb) return true;
  const sinUnoMx = (n: string) => (n.length === 13 && n.startsWith('521') ? `52${n.slice(3)}` : n);
  if (sinUnoMx(da) === sinUnoMx(dbb)) return true;
  return da.length >= 10 && dbb.length >= 10 && da.slice(-10) === dbb.slice(-10);
}

const CANALES_TELEFONO: ChannelId[] = ['whatsapp'];

export function resolverPersona(db: Db, channel: ChannelId, identidad: string): Person | null {
  const buscada = normalizarIdentidad(identidad);
  return db.people.find((p) => {
    const propia = p.identidades[channel];
    if (propia === undefined) return false;
    if (CANALES_TELEFONO.includes(channel)) return mismoTelefono(propia, identidad);
    return normalizarIdentidad(propia) === buscada;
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
