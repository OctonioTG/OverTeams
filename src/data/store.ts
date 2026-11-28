/**
 * Acceso a los datos. Dos modos, según las variables de entorno:
 *  - "archivo" (sin MONGODB_URI): todo en memoria, guardado en data/db.json, con datos de ejemplo.
 *  - "mongo" (con MONGODB_URI): cada petición lee la base, trabaja sobre esa copia
 *    y al final escribe solo lo que cambió (unidad de trabajo).
 *
 * El núcleo no cambia: siempre recibe un objeto Db. Las rutas de la API usan conDb().
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Db } from '@/core/types';
import { calcularCambios, hayCambios } from './colecciones';
import { ConflictoDeRevision, escribirCambios, leerDb, marcarExternos } from './mongo';
import { buildSeed, SEED_VERSION } from './seed';

const RUTA_DB = path.join(process.cwd(), 'data', 'db.json');
const INTENTOS = 3;

type Estado = { db: Db | null; persistir: boolean; cola: Promise<unknown> };

/** Algo que debe pasar solo si los cambios se guardaron (por ejemplo, mandar un WhatsApp). */
export type Pendiente = () => Promise<{ chatId: string; externoId: string } | void>;
type Contexto = { db: Db; pendientes: Pendiente[] };

const g = globalThis as unknown as { __overTeamsStore?: Estado; __overTeamsCtx?: AsyncLocalStorage<Contexto> };
const estado: Estado = (g.__overTeamsStore ??= { db: null, persistir: !process.env.VITEST, cola: Promise.resolve() });
/** Base y envíos pendientes de la petición en curso. */
const contexto: AsyncLocalStorage<Contexto> = (g.__overTeamsCtx ??= new AsyncLocalStorage<Contexto>());

export function modoDatos(): 'archivo' | 'mongo' {
  return process.env.MONGODB_URI && !process.env.VITEST ? 'mongo' : 'archivo';
}

/* ───────── Modo archivo ───────── */

function cargarArchivo(): Db {
  if (estado.persistir && existsSync(RUTA_DB)) {
    try {
      const db = JSON.parse(readFileSync(RUTA_DB, 'utf8')) as Db;
      if (db.version === SEED_VERSION) return db;
    } catch {
      // Archivo dañado: se vuelve a generar.
    }
  }
  const db = buildSeed(new Date());
  guardarArchivo(db);
  return db;
}

function guardarArchivo(db: Db) {
  if (!estado.persistir) return;
  try {
    mkdirSync(path.dirname(RUTA_DB), { recursive: true });
    writeFileSync(RUTA_DB, JSON.stringify(db, null, 2));
  } catch {
    // Hosting de solo lectura (por ejemplo, Vercel sin MONGODB_URI): la demo sigue en memoria.
    estado.persistir = false;
    console.warn('[datos] No se puede escribir data/db.json; la demo seguirá solo en memoria. Configura MONGODB_URI para guardar los datos.');
  }
}

/** Las peticiones se atienden una a la vez para que no se pisen. */
function enCola<T>(fn: () => Promise<T>): Promise<T> {
  const r = estado.cola.then(fn, fn);
  estado.cola = r.catch(() => undefined);
  return r;
}

/* ───────── API común ───────── */

/**
 * Registra algo que debe ejecutarse solo después de guardar (mandar mensajes a
 * plataformas reales). Así, si la petición se repite por un conflicto, no se
 * manda dos veces. Fuera de conDb() (pruebas, scripts) se ejecuta de inmediato.
 */
export async function alConfirmar(fn: Pendiente): Promise<void> {
  const ctx = contexto.getStore();
  if (ctx) ctx.pendientes.push(fn);
  else await fn();
}

/** Ejecuta los envíos pendientes; un fallo no detiene a los demás. Devuelve los ids externos. */
async function ejecutarPendientes(pendientes: Pendiente[]): Promise<{ chatId: string; externoId: string }[]> {
  const externos: { chatId: string; externoId: string }[] = [];
  for (const p of pendientes) {
    try {
      const r = await p();
      if (r) externos.push(r);
    } catch (e) {
      console.error('[envío] Falló un envío a una plataforma:', (e as Error).message);
    }
  }
  return externos;
}

/**
 * Ejecuta `fn` con la base y guarda lo que cambie. Es la forma de acceder a los
 * datos desde las rutas de la API. En modo mongo reintenta si otra petición
 * escribió al mismo tiempo (por eso `fn` debe poder repetirse). Los envíos a
 * plataformas se hacen después de guardar.
 */
export async function conDb<T>(fn: (db: Db) => Promise<T> | T): Promise<T> {
  if (modoDatos() === 'archivo') {
    return enCola(async () => {
      const ctx: Contexto = { db: getDb(), pendientes: [] };
      const r = await contexto.run(ctx, () => fn(ctx.db));
      guardarArchivo(ctx.db);
      const externos = await ejecutarPendientes(ctx.pendientes);
      if (externos.length) {
        for (const x of externos) {
          const m = ctx.db.chat.find((c) => c.id === x.chatId);
          if (m) m.externoId = x.externoId;
        }
        guardarArchivo(ctx.db);
      }
      return r;
    });
  }
  for (let intento = 1; ; intento++) {
    const { db, revision } = await leerDb(SEED_VERSION);
    const antes = structuredClone(db);
    const ctx: Contexto = { db, pendientes: [] };
    const r = await contexto.run(ctx, () => fn(db));
    const cambios = calcularCambios(antes, db);
    try {
      if (hayCambios(cambios)) await escribirCambios(cambios, revision);
    } catch (e) {
      if (!(e instanceof ConflictoDeRevision) || intento >= INTENTOS) throw e;
      continue;
    }
    const externos = await ejecutarPendientes(ctx.pendientes);
    if (externos.length) await marcarExternos(externos);
    return r;
  }
}

/** Base actual: la de la petición en curso o, en modo archivo, la de memoria. */
export function getDb(): Db {
  const enCurso = contexto.getStore();
  if (enCurso) return enCurso.db;
  if (modoDatos() === 'mongo') throw new Error('En modo mongo los datos se usan dentro de conDb()');
  if (!estado.db) estado.db = cargarArchivo();
  return estado.db;
}

/** En modo archivo guarda en disco; dentro de conDb() no hace nada (se guarda al terminar). */
export function saveDb(): void {
  if (contexto.getStore()) return;
  if (modoDatos() === 'archivo' && estado.db) guardarArchivo(estado.db);
}

/** Ejecuta un cambio y lo persiste. */
export function mutate<T>(fn: (db: Db) => T): T {
  const resultado = fn(getDb());
  saveDb();
  return resultado;
}

/** Restaura los datos de ejemplo con fechas relativas a hoy (solo modo archivo). */
export function resetDb(now = new Date()): Db {
  if (modoDatos() === 'mongo') throw new Error('Con MongoDB usa npm run db:ejemplos');
  estado.db = buildSeed(now);
  saveDb();
  return estado.db;
}

/** Para pruebas: usa una base dada, sin tocar disco. */
export function useTestDb(db: Db): void {
  estado.persistir = false;
  estado.db = db;
}

/** ¿Están cargados los espacios de ejemplo? */
export function usaDatosDeEjemplo(db: Db): boolean {
  return db.workspaces.some((w) => w.id === 'ws-roble');
}
