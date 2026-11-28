/**
 * Estado de proyectos y elementos: combina el cálculo de avance con las
 * reglas de alerta de la plantilla. No sabe de qué tipo de equipo se trata.
 */
import {
  avanceEsperado,
  avanceItem,
  avanceProyecto,
  diasEntre,
  etapaActual,
  etapasDeItem,
  fechaEstimada,
  filasDeItem,
  ritmoAvance,
  ultimaActividadItem,
} from './progress';
import type { Item, ItemProgress, ProgressLog, Project, ReglaAlerta, WorkspaceTemplate } from './types';

export type Color = 'rojo' | 'amarillo' | 'verde' | 'gris';

export type Bandera = {
  estado: string;
  etiqueta: string;
  detalle: string;
  itemId?: string;
};

export type ItemView = {
  item: Item;
  etapas: string[];
  filas: ItemProgress[];
  avance: number;
  etapaActual: string | null;
  ultimaActividad: string | null;
  banderas: Bandera[];
};

export type ProjectView = {
  project: Project;
  items: ItemView[];
  avance: number;
  esperado: number;
  ritmo: number;
  estimada: string | null;
  estado: string;
  etiquetaEstado: string;
  color: Color;
  banderas: Bandera[];
  ultimaActividad: string | null;
  etapaActual: string | null;
  /** Etapas en curso de sus elementos activos, de la más avanzada a la menos. */
  etapasEnCurso: string[];
};

/** Diferencia (avance esperado − real) a partir de la cual se considera atrasado. */
export const UMBRAL_ATRASO = 0.25;

export const ESTADOS_BASE: Record<string, string> = {
  a_tiempo: 'A tiempo',
  en_riesgo: 'En riesgo',
  atrasado: 'Atrasado',
  detenido: 'Detenido',
  terminado: 'Terminado',
};

export function etiquetaDeEstado(estado: string, tpl: WorkspaceTemplate): string {
  if (ESTADOS_BASE[estado]) return ESTADOS_BASE[estado];
  const regla = tpl.reglasAlerta.find((r) => 'estado' in r && r.estado === estado);
  return regla?.etiqueta ?? estado.replace(/_/g, ' ');
}

export function colorDeEstado(estado: string): Color {
  if (estado === 'atrasado') return 'rojo';
  if (estado === 'a_tiempo') return 'verde';
  if (estado === 'terminado') return 'gris';
  return 'amarillo';
}

function dias(n: number): string {
  const r = Math.floor(n);
  return `${r} ${r === 1 ? 'día' : 'días'}`;
}

/** Reglas de alerta a nivel elemento. */
export function banderasDeItem(view: Omit<ItemView, 'banderas'>, project: Project, reglas: ReglaAlerta[], now: Date): Bandera[] {
  const banderas: Bandera[] = [];
  if (view.avance >= 1) return banderas;
  const filas = new Map(view.filas.map((f) => [f.etapa, f]));
  for (const regla of reglas) {
    if (regla.tipo === 'detenido' && view.ultimaActividad) {
      const d = diasEntre(view.ultimaActividad, now);
      if (d >= regla.dias) {
        banderas.push({ estado: 'detenido', etiqueta: regla.etiqueta, detalle: `${dias(d)} sin avances`, itemId: view.item.id });
      }
    }
    if (regla.tipo === 'etapa_estancada') {
      const fila = filas.get(regla.etapa);
      if (fila?.status === 'in_progress' && fila.startedAt) {
        const d = diasEntre(fila.startedAt, now);
        if (d >= regla.dias) {
          banderas.push({ estado: regla.estado, etiqueta: regla.etiqueta, detalle: `${dias(d)} en ${regla.etapa}`, itemId: view.item.id });
        }
      }
    }
    if (regla.tipo === 'campo_requerido') {
      const valor = Number(project.campos[regla.campo] ?? 0);
      if (filas.get(regla.trasEtapa)?.status === 'done' && !(valor > 0)) {
        banderas.push({ estado: regla.estado, etiqueta: regla.etiqueta, detalle: `Ya pasó "${regla.trasEtapa}"`, itemId: view.item.id });
      }
    }
  }
  return banderas;
}

export function evaluarItem(item: Item, project: Project, tpl: WorkspaceTemplate, progress: ItemProgress[], now: Date): ItemView {
  const etapas = etapasDeItem(item, tpl);
  const mapa = filasDeItem(item, progress);
  const filas = etapas.map(
    (etapa) => mapa.get(etapa) ?? { itemId: item.id, etapa, status: 'pending' as const, doneCount: 0 },
  );
  const base = {
    item,
    etapas,
    filas,
    avance: avanceItem(item, etapas, progress),
    etapaActual: etapaActual(item, etapas, progress),
    ultimaActividad: ultimaActividadItem(item, progress),
  };
  return { ...base, banderas: banderasDeItem(base, project, tpl.reglasAlerta, now) };
}

/** Prioridad: atrasado > detenido > estados de la plantilla > en riesgo > a tiempo. */
export function elegirEstado(args: {
  avance: number;
  esperado: number;
  vencido: boolean;
  estimadaTarde: boolean;
  detenido: boolean;
  estadosPlantilla: string[];
}): string {
  if (args.avance >= 1) return 'terminado';
  if (args.vencido || args.esperado - args.avance >= UMBRAL_ATRASO) return 'atrasado';
  if (args.detenido) return 'detenido';
  if (args.estadosPlantilla.length) return args.estadosPlantilla[0];
  if (args.estimadaTarde) return 'en_riesgo';
  return 'a_tiempo';
}

export function evaluarProyecto(
  project: Project,
  items: Item[],
  tpl: WorkspaceTemplate,
  progress: ItemProgress[],
  logs: ProgressLog[],
  now: Date,
): ProjectView {
  const vistas = items.filter((i) => i.projectId === project.id).map((i) => evaluarItem(i, project, tpl, progress, now));
  const avance = avanceProyecto(vistas.map((v) => ({ peso: v.item.peso, avance: v.avance })));
  const esperado = avanceEsperado(project, now);
  const ritmo = ritmoAvance(
    logs.filter((l) => l.projectId === project.id),
    avance,
    now,
  );
  const estimada = fechaEstimada(avance, ritmo, now);
  const ultimaActividad = vistas.reduce<string | null>(
    (acc, v) => (v.ultimaActividad && (!acc || v.ultimaActividad > acc) ? v.ultimaActividad : acc),
    null,
  );

  const banderas: Bandera[] = [];
  const reglaDetenido = tpl.reglasAlerta.find((r) => r.tipo === 'detenido');
  let detenido = false;
  if (reglaDetenido && ultimaActividad && avance < 1) {
    const d = diasEntre(ultimaActividad, now);
    if (d >= reglaDetenido.dias) {
      detenido = true;
      banderas.push({ estado: 'detenido', etiqueta: reglaDetenido.etiqueta, detalle: `${dias(d)} sin avances` });
    }
  }
  const banderasItems = vistas.flatMap((v) => v.banderas).filter((b) => b.estado !== 'detenido');
  banderas.push(...banderasItems);

  const vencido = new Date(project.fechaEntrega) < now;
  const estimadaTarde = estimada !== null && estimada > new Date(project.fechaEntrega);
  const estado = elegirEstado({
    avance,
    esperado,
    vencido,
    estimadaTarde,
    detenido,
    estadosPlantilla: [...new Set(banderasItems.map((b) => b.estado))],
  });
  if (estado === 'atrasado') {
    banderas.unshift({
      estado,
      etiqueta: ESTADOS_BASE.atrasado,
      detalle: vencido ? 'La fecha de entrega ya pasó' : `Lleva ${Math.round(avance * 100)}% y debería llevar ${Math.round(esperado * 100)}%`,
    });
  } else if (estimadaTarde) {
    banderas.push({ estado: 'en_riesgo', etiqueta: ESTADOS_BASE.en_riesgo, detalle: 'La fecha estimada rebasa la entrega' });
  }

  // Etapa actual del proyecto: la del elemento más atrasado que siga activo.
  const activos = vistas.filter((v) => v.etapaActual);
  const masAtrasado = activos.sort((a, b) => a.avance - b.avance)[0];

  return {
    project,
    items: vistas,
    avance,
    esperado,
    ritmo,
    estimada: estimada ? estimada.toISOString() : null,
    estado,
    etiquetaEstado: etiquetaDeEstado(estado, tpl),
    color: colorDeEstado(estado),
    banderas,
    ultimaActividad,
    etapaActual: masAtrasado?.etapaActual ?? null,
    etapasEnCurso: [...new Set([...activos].sort((a, b) => b.avance - a.avance).map((v) => v.etapaActual!))],
  };
}
