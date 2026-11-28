import { buildSiContext } from '@/core/contexto';
import type { Db } from '@/core/types';
import { buildSeed } from '@/data/seed';
import { useTestDb } from '@/data/store';

export const AHORA = new Date('2026-11-28T18:00:00.000Z');

export function dbDePrueba(now = AHORA): Db {
  const db = buildSeed(now);
  useTestDb(db);
  return db;
}

export function contexto(db: Db, workspaceId: string, personId: string, now = AHORA) {
  return buildSiContext(db, workspaceId, db.people.find((p) => p.id === personId)!, now);
}

export function fila(db: Db, itemId: string, etapa: string) {
  return db.progress.find((p) => p.itemId === itemId && p.etapa === etapa);
}

export function ultimoChat(db: Db, personId: string) {
  return db.chat.filter((c) => c.personId === personId).at(-1);
}
