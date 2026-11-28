/**
 * Store en memoria con persistencia en data/db.json.
 * Toda lectura/escritura de datos pasa por aquí; para cambiar a una base de
 * datos real (Prisma, Postgres…) solo hay que reemplazar este módulo.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Db } from '@/core/types';
import { buildSeed, SEED_VERSION } from './seed';

const RUTA_DB = path.join(process.cwd(), 'data', 'db.json');

type Estado = { db: Db | null; persistir: boolean };

const g = globalThis as unknown as { __overTeamsStore?: Estado };
const estado: Estado = (g.__overTeamsStore ??= {
  db: null,
  persistir: !process.env.VITEST,
});

function cargar(): Db {
  if (estado.persistir && existsSync(RUTA_DB)) {
    try {
      const db = JSON.parse(readFileSync(RUTA_DB, 'utf8')) as Db;
      if (db.version === SEED_VERSION) return db;
    } catch {
      // Archivo dañado: se vuelve a generar.
    }
  }
  const db = buildSeed(new Date());
  guardarEn(db);
  return db;
}

function guardarEn(db: Db) {
  if (!estado.persistir) return;
  mkdirSync(path.dirname(RUTA_DB), { recursive: true });
  writeFileSync(RUTA_DB, JSON.stringify(db, null, 2));
}

export function getDb(): Db {
  if (!estado.db) estado.db = cargar();
  return estado.db;
}

export function saveDb(): void {
  if (estado.db) guardarEn(estado.db);
}

/** Ejecuta un cambio y lo persiste. */
export function mutate<T>(fn: (db: Db) => T): T {
  const resultado = fn(getDb());
  saveDb();
  return resultado;
}

/** Restaura los datos de ejemplo con fechas relativas a hoy. */
export function resetDb(now = new Date()): Db {
  estado.db = buildSeed(now);
  saveDb();
  return estado.db;
}

/** Para pruebas: usa una base dada, sin tocar disco. */
export function useTestDb(db: Db): void {
  estado.persistir = false;
  estado.db = db;
}

/** true mientras los datos vengan del archivo local con los datos de ejemplo. */
export function usaDatosDeEjemplo(): boolean {
  return true;
}
