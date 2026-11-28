/**
 * La SI entiende lo que el PM pide por chat. Igual que el intérprete de
 * eventos, hay una versión con reglas (por defecto) y una con Claude.
 * Ambas devuelven una intención; quien ejecuta y redacta la respuesta es pmChat.ts.
 */
import { parsearFecha } from '../fechas';
import { contieneAlguna, mejorFrase, normalizar } from '../text';
import type { Item, Person, Project, Workspace, WorkspaceTemplate } from '../types';

export type PmIntent =
  | { tipo: 'estado_proyecto'; projectId: string; itemId?: string }
  | { tipo: 'panorama' }
  | { tipo: 'entregas_semana' }
  | { tipo: 'actividad_persona'; personId: string }
  | { tipo: 'fotos'; projectId?: string; itemId?: string }
  | { tipo: 'atrasados' }
  | { tipo: 'bloqueados' }
  | { tipo: 'reasignar'; itemId: string; personId: string }
  | { tipo: 'cambiar_fecha'; projectId: string; fecha: string }
  | { tipo: 'resumen' }
  | { tipo: 'ayuda'; motivo?: string };

export type PmInterpretacion = {
  workspaceId: string | null;
  intent: PmIntent;
  /** Si no se pudo deducir el espacio de trabajo, cuáles podrían ser. */
  candidatosEspacio?: string[];
};

export type PmEspacioCtx = {
  workspace: Workspace;
  tpl: WorkspaceTemplate;
  projects: Project[];
  items: Item[];
  people: Person[];
};

export type PmContext = { pm: Person; espacios: PmEspacioCtx[]; now: Date };

export interface PmAssistant {
  readonly nombre: 'reglas' | 'claude';
  interpretar(texto: string, ctx: PmContext, workspaceForzado?: string): Promise<PmInterpretacion>;
}

type Entidades = { project?: Project; item?: Item; persona?: Person; puntos: number };

/** Busca qué proyecto, elemento y persona menciona el texto dentro de un espacio. */
function entidades(textoNorm: string, e: PmEspacioCtx, pm: Person): Entidades {
  // Se quitan las palabras del vocabulario ("epic", "orden"…) para que no estorben.
  const v = e.tpl.vocabulario;
  const vocab = [v.proyecto, v.proyectos, v.elemento, v.elementos].map((w) => normalizar(w));
  const limpio = textoNorm
    .split(' ')
    .filter((w) => !vocab.includes(w))
    .join(' ');

  let mejorItem: { item: Item; largo: number } | undefined;
  for (const item of e.items) {
    const f = mejorFrase(limpio, [item.nombre, ...item.alias]);
    if (f && (!mejorItem || normalizar(f).length > mejorItem.largo)) mejorItem = { item, largo: normalizar(f).length };
  }
  let mejorProyecto: { project: Project; largo: number } | undefined;
  for (const project of e.projects) {
    const f = mejorFrase(limpio, [project.nombre, project.codigo, ...project.alias]);
    if (f && (!mejorProyecto || normalizar(f).length > mejorProyecto.largo)) mejorProyecto = { project, largo: normalizar(f).length };
  }
  const persona = e.people.find((p) => p.id !== pm.id && mejorFrase(limpio, [p.nombre]));

  // Si el proyecto mencionado no contiene al elemento, gana el proyecto ("cocina" vs "isla de cocina").
  let item = mejorItem?.item;
  let project = mejorProyecto?.project;
  if (item && project && item.projectId !== project.id) {
    if ((mejorProyecto?.largo ?? 0) >= (mejorItem?.largo ?? 0)) item = undefined;
    else project = undefined;
  }
  if (item && !project) project = e.projects.find((p) => p.id === item!.projectId);
  return { project, item, persona, puntos: (mejorProyecto?.largo ?? 0) + (mejorItem?.largo ?? 0) + (persona ? 5 : 0) };
}

function intencion(texto: string, original: string, ent: Entidades, now: Date): PmIntent {
  const reasignar = texto.match(/\b(pasale|pasa|asigna|asignale|reasigna|reasignale|dale)\b (.+) \ba (\w+)$/);
  if (reasignar && ent.item && ent.persona) return { tipo: 'reasignar', itemId: ent.item.id, personId: ent.persona.id };

  if (contieneAlguna(texto, ['cambia', 'cambiar', 'mueve', 'recorre', 'pasa']) && contieneAlguna(texto, ['entrega', 'fecha'])) {
    const fecha = parsearFecha(original.split(/\b(al|para el|para)\b/i).slice(-1)[0] ?? original, now) ?? parsearFecha(original, now);
    if (ent.project && fecha) return { tipo: 'cambiar_fecha', projectId: ent.project.id, fecha: fecha.toISOString() };
    return { tipo: 'ayuda', motivo: 'Para cambiar una entrega dime de cuál y la nueva fecha, por ejemplo: “cambia la entrega del closet al 5 de diciembre”.' };
  }
  if (contieneAlguna(texto, ['foto', 'fotos', 'imagen', 'imagenes', 'evidencia'])) return { tipo: 'fotos', projectId: ent.project?.id, itemId: ent.item?.id };
  if (/\b(que|q) (hizo|reporto|ha hecho|avanzo)\b/.test(texto) && ent.persona) return { tipo: 'actividad_persona', personId: ent.persona.id };
  if (contieneAlguna(texto, ['bloqueado', 'bloqueada', 'bloqueados', 'problemas', 'problema', 'atorado', 'atorados'])) return { tipo: 'bloqueados' };
  if (contieneAlguna(texto, ['atrasado', 'atrasada', 'atrasados', 'atrasadas', 'retrasado', 'tarde', 'en riesgo'])) return { tipo: 'atrasados' };
  if (contieneAlguna(texto, ['se entrega', 'se entregan', 'entregas', 'entregar', 'vence', 'vencen']) ) return { tipo: 'entregas_semana' };
  if (contieneAlguna(texto, ['resumen', 'resumen del dia'])) return { tipo: 'resumen' };
  if (ent.project) return { tipo: 'estado_proyecto', projectId: ent.project.id, itemId: ent.item?.id };
  if (ent.persona) return { tipo: 'actividad_persona', personId: ent.persona.id };
  if (contieneAlguna(texto, ['como vamos', 'como va todo', 'como van', 'panorama', 'general'])) return { tipo: 'panorama' };
  return { tipo: 'ayuda' };
}

/** Intenciones que no dependen de un proyecto concreto. */
const GENERALES: PmIntent['tipo'][] = ['panorama', 'entregas_semana', 'atrasados', 'bloqueados', 'resumen', 'ayuda'];

export class MockPmAssistant implements PmAssistant {
  readonly nombre = 'reglas' as const;

  async interpretar(original: string, ctx: PmContext, workspaceForzado?: string): Promise<PmInterpretacion> {
    const texto = normalizar(original);
    const espacios = workspaceForzado ? ctx.espacios.filter((e) => e.workspace.id === workspaceForzado) : ctx.espacios;
    const evaluados = espacios
      .map((e) => ({ e, ent: entidades(texto, e, ctx.pm) }))
      .sort((a, b) => b.ent.puntos - a.ent.puntos);
    const elegido = evaluados[0];
    if (!elegido) return { workspaceId: null, intent: { tipo: 'ayuda' } };

    const intent = intencion(texto, original, elegido.ent, ctx.now);
    const sinPistas = elegido.ent.puntos === 0;
    // Pregunta general y el PM maneja varios espacios: hay que preguntar de cuál.
    if (sinPistas && espacios.length > 1 && GENERALES.includes(intent.tipo) && intent.tipo !== 'ayuda') {
      return { workspaceId: null, intent, candidatosEspacio: espacios.map((e) => e.workspace.id) };
    }
    return { workspaceId: elegido.e.workspace.id, intent };
  }
}
