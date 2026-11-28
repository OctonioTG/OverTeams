/**
 * Cambios de etapa sobre el progreso de un elemento. Solo avanzan (nunca
 * retroceden, salvo `fijarEtapa` que usa el PM) y devuelven los cambios para
 * poder deshacerlos si el PM corrige un evento mal clasificado.
 */
import { evaluarProyecto } from './estado';
import { etapasDeItem } from './progress';
import { resolveTemplate } from './templates';
import type { CambioProgreso, Db, Item, ItemProgress, StageStatus, WorkspaceTemplate } from './types';

function fila(db: Db, itemId: string, etapa: string): ItemProgress {
  return db.progress.find((p) => p.itemId === itemId && p.etapa === etapa) ?? { itemId, etapa, status: 'pending', doneCount: 0 };
}

function escribir(db: Db, nueva: ItemProgress, cambios: CambioProgreso[]) {
  const antes = fila(db, nueva.itemId, nueva.etapa);
  if (antes.status === nueva.status && antes.doneCount === nueva.doneCount) return;
  const i = db.progress.findIndex((p) => p.itemId === nueva.itemId && p.etapa === nueva.etapa);
  if (i >= 0) db.progress[i] = nueva;
  else db.progress.push(nueva);
  cambios.push({ antes: { ...antes }, despues: { ...nueva } });
}

function marcar(db: Db, item: Item, etapa: string, status: StageStatus, nowIso: string, cambios: CambioProgreso[]) {
  const actual = fila(db, item.id, etapa);
  if (actual.status === status) return;
  escribir(
    db,
    {
      ...actual,
      status,
      doneCount: status === 'done' ? item.quantity : actual.doneCount,
      startedAt: actual.startedAt ?? nowIso,
      completedAt: status === 'done' ? nowIso : undefined,
      updatedAt: nowIso,
    },
    cambios,
  );
}

/** Si la siguiente etapa está pendiente, la pone en curso (o la termina si es la final automática). */
function arrancarSiguiente(db: Db, item: Item, etapas: string[], indice: number, tpl: WorkspaceTemplate, nowIso: string, cambios: CambioProgreso[]) {
  const siguiente = etapas[indice + 1];
  if (!siguiente || fila(db, item.id, siguiente).status !== 'pending') return;
  const esFinal = indice + 1 === etapas.length - 1;
  marcar(db, item, siguiente, esFinal && tpl.etapaFinalAutomatica ? 'done' : 'in_progress', nowIso, cambios);
}

export function completarEtapa(db: Db, item: Item, etapa: string, tpl: WorkspaceTemplate, now: Date): CambioProgreso[] {
  const etapas = etapasDeItem(item, tpl);
  const indice = etapas.indexOf(etapa);
  if (indice < 0) return [];
  const cambios: CambioProgreso[] = [];
  const nowIso = now.toISOString();
  for (let i = 0; i <= indice; i++) {
    if (item.quantity > 1 && i < indice) continue; // con cantidades, cada etapa lleva su propio conteo
    marcar(db, item, etapas[i], 'done', nowIso, cambios);
  }
  arrancarSiguiente(db, item, etapas, indice, tpl, nowIso, cambios);
  return cambios;
}

export function iniciarEtapa(db: Db, item: Item, etapa: string, tpl: WorkspaceTemplate, now: Date): CambioProgreso[] {
  const etapas = etapasDeItem(item, tpl);
  const indice = etapas.indexOf(etapa);
  if (indice < 0) return [];
  const esFinal = indice === etapas.length - 1;
  if (esFinal && tpl.etapaFinalAutomatica) return completarEtapa(db, item, etapa, tpl, now);
  const cambios: CambioProgreso[] = [];
  const nowIso = now.toISOString();
  if (fila(db, item.id, etapa).status !== 'pending') return cambios;
  for (let i = 0; i < indice; i++) marcar(db, item, etapas[i], 'done', nowIso, cambios);
  marcar(db, item, etapa, 'in_progress', nowIso, cambios);
  return cambios;
}

/** Para elementos iguales (quantity > 1): suma piezas terminadas en una etapa. */
export function sumarCantidad(db: Db, item: Item, etapa: string, delta: number, tpl: WorkspaceTemplate, now: Date): CambioProgreso[] {
  const etapas = etapasDeItem(item, tpl);
  const indice = etapas.indexOf(etapa);
  if (indice < 0 || delta === 0) return [];
  const cambios: CambioProgreso[] = [];
  const nowIso = now.toISOString();
  const actual = fila(db, item.id, etapa);
  const base = actual.status === 'done' ? item.quantity : actual.doneCount;
  const doneCount = Math.min(Math.max(base + delta, 0), item.quantity);
  const status: StageStatus = doneCount >= item.quantity ? 'done' : doneCount > 0 ? 'in_progress' : 'pending';
  escribir(
    db,
    { ...actual, doneCount, status, startedAt: actual.startedAt ?? nowIso, completedAt: status === 'done' ? nowIso : undefined, updatedAt: nowIso },
    cambios,
  );
  if (status === 'done') arrancarSiguiente(db, item, etapas, indice, tpl, nowIso, cambios);
  return cambios;
}

/**
 * Lo usa el PM desde el dashboard: deja el elemento exactamente en `etapa`
 * (anteriores terminadas, esa en curso, posteriores pendientes). Puede retroceder.
 * Con `etapa = null` marca todo como terminado.
 */
export function fijarEtapa(db: Db, item: Item, etapa: string | null, tpl: WorkspaceTemplate, now: Date): CambioProgreso[] {
  const etapas = etapasDeItem(item, tpl);
  const indice = etapa === null ? etapas.length : etapas.indexOf(etapa);
  if (indice < 0) return [];
  const cambios: CambioProgreso[] = [];
  const nowIso = now.toISOString();
  etapas.forEach((e, i) => {
    const actual = fila(db, item.id, e);
    const status: StageStatus = i < indice ? 'done' : i === indice ? 'in_progress' : 'pending';
    if (actual.status === status && (status !== 'pending' || actual.doneCount === 0)) return;
    escribir(
      db,
      {
        ...actual,
        status,
        doneCount: status === 'done' ? item.quantity : status === 'pending' ? 0 : Math.min(actual.doneCount, item.quantity - 1),
        startedAt: status === 'pending' ? undefined : (actual.startedAt ?? nowIso),
        completedAt: status === 'done' ? (actual.completedAt ?? nowIso) : undefined,
        updatedAt: nowIso,
      },
      cambios,
    );
  });
  return cambios;
}

/** Deshace cambios en orden inverso. */
export function revertirCambios(db: Db, cambios: CambioProgreso[]): void {
  for (const c of [...cambios].reverse()) {
    const i = db.progress.findIndex((p) => p.itemId === c.antes.itemId && p.etapa === c.antes.etapa);
    if (i >= 0) db.progress[i] = { ...c.antes };
    else db.progress.push({ ...c.antes });
  }
}

/** Guarda una foto del avance del proyecto para calcular el ritmo y la fecha estimada. */
export function registrarAvance(db: Db, projectId: string, now: Date): void {
  const project = db.projects.find((p) => p.id === projectId);
  const ws = project && db.workspaces.find((w) => w.id === project.workspaceId);
  if (!project || !ws) return;
  const vista = evaluarProyecto(project, db.items, resolveTemplate(ws), db.progress, [], now);
  db.progressLog.push({ projectId, at: now.toISOString(), avance: vista.avance });
}
