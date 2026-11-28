/**
 * Cálculo genérico de avance, ritmo y fecha estimada. Funciones puras.
 */
import type { Item, ItemProgress, ProgressLog, Project, WorkspaceTemplate } from './types';

const DIA_MS = 24 * 60 * 60 * 1000;

export function diasEntre(a: Date | string, b: Date | string): number {
  return (new Date(b).getTime() - new Date(a).getTime()) / DIA_MS;
}

export function sumarDias(fecha: Date | string, dias: number): Date {
  return new Date(new Date(fecha).getTime() + dias * DIA_MS);
}

export function etapasDeItem(item: Item, tpl: WorkspaceTemplate): string[] {
  return item.etapas?.length ? item.etapas : tpl.etapasDefault;
}

export function filasDeItem(item: Item, progress: ItemProgress[]): Map<string, ItemProgress> {
  const mapa = new Map<string, ItemProgress>();
  for (const p of progress) if (p.itemId === item.id) mapa.set(p.etapa, p);
  return mapa;
}

/** Fracción terminada de una etapa (0–1). Con quantity > 1 usa doneCount. */
export function fraccionEtapa(fila: ItemProgress | undefined, quantity: number): number {
  if (!fila) return 0;
  if (fila.status === 'done') return 1;
  if (quantity <= 1) return 0;
  return Math.min(fila.doneCount, quantity) / quantity;
}

/**
 * Avance de un elemento: etapas terminadas / total.
 * Con quantity > 1: promedio de doneCount/quantity por etapa.
 */
export function avanceItem(item: Item, etapas: string[], progress: ItemProgress[]): number {
  if (etapas.length === 0) return 0;
  const filas = filasDeItem(item, progress);
  const suma = etapas.reduce((acc, etapa) => acc + fraccionEtapa(filas.get(etapa), item.quantity), 0);
  return suma / etapas.length;
}

/** Primera etapa no terminada; null si ya terminó todas. */
export function etapaActual(item: Item, etapas: string[], progress: ItemProgress[]): string | null {
  const filas = filasDeItem(item, progress);
  return etapas.find((e) => filas.get(e)?.status !== 'done') ?? null;
}

/** Promedio ponderado por `peso`. */
export function avanceProyecto(items: { peso: number; avance: number }[]): number {
  const pesoTotal = items.reduce((a, i) => a + i.peso, 0);
  if (pesoTotal === 0) return 0;
  return items.reduce((a, i) => a + i.peso * i.avance, 0) / pesoTotal;
}

/** Última vez que cambió el progreso del elemento. */
export function ultimaActividadItem(item: Item, progress: ItemProgress[]): string | null {
  let ultima: string | null = null;
  for (const p of progress) {
    if (p.itemId !== item.id || !p.updatedAt) continue;
    if (!ultima || p.updatedAt > ultima) ultima = p.updatedAt;
  }
  return ultima;
}

/**
 * Ritmo de avance (fracción por día) en la ventana reciente.
 * Compara el avance actual con la última foto anterior al inicio de la ventana
 * (o la más antigua disponible).
 */
export function ritmoAvance(logs: ProgressLog[], avanceActual: number, now: Date, ventanaDias = 14): number {
  if (logs.length === 0) return 0;
  const ordenados = [...logs].sort((a, b) => a.at.localeCompare(b.at));
  const inicioVentana = sumarDias(now, -ventanaDias).toISOString();
  const antes = ordenados.filter((l) => l.at <= inicioVentana);
  const base = antes.length ? antes[antes.length - 1] : ordenados[0];
  const dias = Math.max(diasEntre(base.at, now), 1);
  return Math.max(avanceActual - base.avance, 0) / dias;
}

/** Proyección de la fecha de término según el ritmo. null si no hay ritmo. */
export function fechaEstimada(avance: number, ritmo: number, now: Date): Date | null {
  if (avance >= 1) return now;
  if (ritmo <= 0) return null;
  return sumarDias(now, (1 - avance) / ritmo);
}

/** Avance que "debería" llevar el proyecto si avanzara parejo desde su creación hasta la entrega. */
export function avanceEsperado(project: Project, now: Date): number {
  const total = diasEntre(project.creadoEn, project.fechaEntrega);
  if (total <= 0) return 1;
  return Math.min(Math.max(diasEntre(project.creadoEn, now) / total, 0), 1);
}
