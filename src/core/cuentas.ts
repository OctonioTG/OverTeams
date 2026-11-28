/**
 * Cuentas de acceso al dashboard: liga cada usuario de Clerk con su persona de
 * Over Teams (por correo la primera vez) y crea espacios para usuarios nuevos.
 */
import { nuevoId } from './ids';
import { getTemplate } from './templates';
import type { Db, Person, Rol } from './types';

export type DatosUsuario = { clerkUserId: string; correos: string[]; nombre: string };

const COLORES = ['#2563eb', '#7c3aed', '#0d9488', '#c2410c', '#be185d', '#4f46e5', '#16a34a', '#ca8a04'];

function normalizarCorreo(c: string): string {
  return c.trim().toLowerCase();
}

/**
 * Busca a la persona del usuario. Si aún no está ligada pero su correo coincide
 * con una persona dada de alta, la liga. Devuelve null si no existe.
 */
export function personaDeUsuario(db: Db, u: DatosUsuario): Person | null {
  const ligada = db.people.find((p) => p.clerkUserId === u.clerkUserId);
  if (ligada) return ligada;
  const correos = new Set(u.correos.map(normalizarCorreo));
  const porCorreo = db.people.find((p) => !p.clerkUserId && p.correo && correos.has(normalizarCorreo(p.correo)));
  if (!porCorreo) return null;
  porCorreo.clerkUserId = u.clerkUserId;
  return porCorreo;
}

function nuevaPersona(db: Db, u: DatosUsuario): Person {
  const persona: Person = {
    id: nuevoId('p'),
    nombre: u.nombre || u.correos[0]?.split('@')[0] || 'PM',
    canalPreferido: 'web',
    identidades: {},
    membresias: [],
    color: COLORES[db.people.length % COLORES.length],
    correo: u.correos[0],
    clerkUserId: u.clerkUserId,
  };
  db.people.push(persona);
  return persona;
}

/** Usuario nuevo sin invitación: crea su propio espacio y lo deja como PM. */
export function crearEspacioPropio(db: Db, u: DatosUsuario, espacio: { nombre: string; templateId: string }): { persona: Person; workspaceId: string } {
  const persona = personaDeUsuario(db, u) ?? nuevaPersona(db, u);
  const workspaceId = nuevoId('ws');
  db.workspaces.push({ id: workspaceId, nombre: espacio.nombre.trim() || 'Mi espacio', templateId: getTemplate(espacio.templateId).id, config: {} });
  persona.membresias.push({ workspaceId, rol: 'pm' });
  return { persona, workspaceId };
}

/** Solo con los datos de ejemplo: entra como PM a todos los espacios de ejemplo. */
export function unirseAEjemplos(db: Db, u: DatosUsuario): Person {
  const persona = personaDeUsuario(db, u) ?? nuevaPersona(db, u);
  for (const ws of db.workspaces) {
    if (!persona.membresias.some((m) => m.workspaceId === ws.id)) persona.membresias.push({ workspaceId: ws.id, rol: 'pm' });
  }
  return persona;
}

export type DatosPersona = {
  workspaceId: string;
  personId?: string;
  nombre: string;
  correo?: string;
  rol: Rol;
  canal: Person['canalPreferido'];
  identidades: Person['identidades'];
};

/**
 * Alta o edición de una persona dentro de un espacio. Si el correo ya pertenece
 * a alguien (por ejemplo, de otro espacio), se agrega la membresía a esa persona.
 */
export function guardarPersona(db: Db, d: DatosPersona): Person {
  const correo = d.correo?.trim() ? normalizarCorreo(d.correo) : undefined;
  let persona = d.personId ? db.people.find((p) => p.id === d.personId) : undefined;
  if (!persona && correo) persona = db.people.find((p) => p.correo && normalizarCorreo(p.correo) === correo);
  if (!persona) {
    persona = { id: nuevoId('p'), nombre: d.nombre.trim(), canalPreferido: d.canal, identidades: {}, membresias: [], color: COLORES[db.people.length % COLORES.length] };
    db.people.push(persona);
  }
  persona.nombre = d.nombre.trim() || persona.nombre;
  if (correo) persona.correo = correo;
  persona.canalPreferido = d.canal;
  const identidades = Object.fromEntries(Object.entries(d.identidades).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, (v as string).trim()]));
  persona.identidades = { ...persona.identidades, ...identidades };
  const m = persona.membresias.find((x) => x.workspaceId === d.workspaceId);
  if (m) m.rol = d.rol;
  else persona.membresias.push({ workspaceId: d.workspaceId, rol: d.rol });
  return persona;
}

/** Quita a la persona del espacio (no borra su historial). */
export function quitarDeEspacio(db: Db, personId: string, workspaceId: string): void {
  const p = db.people.find((x) => x.id === personId);
  if (p) p.membresias = p.membresias.filter((m) => m.workspaceId !== workspaceId);
  for (const it of db.items) {
    const project = db.projects.find((pr) => pr.id === it.projectId);
    if (it.responsableId === personId && project?.workspaceId === workspaceId) it.responsableId = null;
  }
}
