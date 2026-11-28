/**
 * Cómo se guarda cada parte de la base en colecciones de MongoDB y cómo se
 * calculan los cambios entre la versión leída y la versión modificada.
 * Funciones puras: no tocan la red.
 */
import type { Db } from '@/core/types';

type Lista = 'workspaces' | 'people' | 'projects' | 'items' | 'progress' | 'events' | 'notifications' | 'chat' | 'acciones' | 'progressLog';

type Definicion = { lista: Lista; coleccion: string; clave: (doc: never) => string };

const def = <K extends Lista>(lista: K, coleccion: string, clave: (doc: Db[K][number]) => string): Definicion => ({ lista, coleccion, clave: clave as (doc: never) => string });

/** Una colección por entidad; `clave` es el _id del documento en Mongo. */
export const COLECCIONES: Definicion[] = [
  def('workspaces', 'espacios', (w) => w.id),
  def('people', 'personas', (p) => p.id),
  def('projects', 'proyectos', (p) => p.id),
  def('items', 'elementos', (i) => i.id),
  def('progress', 'progreso', (p) => `${p.itemId}|${p.etapa}`),
  def('events', 'eventos', (e) => e.id),
  def('notifications', 'notificaciones', (n) => n.id),
  def('chat', 'mensajes', (c) => c.id),
  def('acciones', 'acciones_pendientes', (a) => a.id),
  def('progressLog', 'historial_avance', (l) => `${l.projectId}|${l.at}`),
];

/** Documento único con lo que no es una lista. */
export const COLECCION_META = 'meta';
export const ID_META = 'estado';

export type Meta = { version: number; creadoEn: string; alertasNotificadas: string[]; revision: number };

export type CambiosColeccion = { coleccion: string; upserts: { _id: string; doc: unknown }[]; borrados: string[] };
export type Cambios = { colecciones: CambiosColeccion[]; meta: Omit<Meta, 'revision'> | null };

function porClave(lista: unknown[], clave: (doc: never) => string): Map<string, string> {
  return new Map(lista.map((doc) => [clave(doc as never), JSON.stringify(doc)]));
}

/** Compara dos versiones de la base y devuelve solo lo que cambió. */
export function calcularCambios(antes: Db, despues: Db): Cambios {
  const colecciones: CambiosColeccion[] = [];
  for (const d of COLECCIONES) {
    const viejo = porClave(antes[d.lista], d.clave);
    const nuevo = porClave(despues[d.lista], d.clave);
    const upserts: CambiosColeccion['upserts'] = [];
    for (const [id, json] of nuevo) if (viejo.get(id) !== json) upserts.push({ _id: id, doc: JSON.parse(json) });
    const borrados = [...viejo.keys()].filter((id) => !nuevo.has(id));
    if (upserts.length || borrados.length) colecciones.push({ coleccion: d.coleccion, upserts, borrados });
  }
  const metaAntes = JSON.stringify([antes.version, antes.creadoEn, antes.alertasNotificadas]);
  const metaDespues = JSON.stringify([despues.version, despues.creadoEn, despues.alertasNotificadas]);
  const meta = metaAntes === metaDespues ? null : { version: despues.version, creadoEn: despues.creadoEn, alertasNotificadas: despues.alertasNotificadas };
  return { colecciones, meta };
}

export function hayCambios(c: Cambios): boolean {
  return c.meta !== null || c.colecciones.length > 0;
}

/** Arma la base a partir de los documentos leídos de cada colección. */
export function armarDb(meta: Partial<Meta> | null, docs: Record<string, Record<string, unknown>[]>, version: number): Db {
  const db = {
    version: meta?.version ?? version,
    creadoEn: meta?.creadoEn ?? new Date().toISOString(),
    alertasNotificadas: meta?.alertasNotificadas ?? [],
  } as Db;
  for (const d of COLECCIONES) {
    (db as Record<Lista, unknown[]>)[d.lista] = (docs[d.coleccion] ?? []).map(({ _id: _omitido, ...resto }) => resto);
  }
  return db;
}
