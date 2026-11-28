/**
 * Asistente del chat del PM con Claude: entiende la consulta y devuelve una
 * intención. Quien la ejecuta y redacta la respuesta es pmChat.ts (igual que con reglas).
 */
import { claudeDisponible, pedirJson } from './claudeCliente';
import { MockPmAssistant, type PmAssistant, type PmContext, type PmIntent, type PmInterpretacion } from './pmAssistant';

const TIPOS: PmIntent['tipo'][] = [
  'estado_proyecto',
  'panorama',
  'entregas_semana',
  'actividad_persona',
  'fotos',
  'atrasados',
  'bloqueados',
  'reasignar',
  'cambiar_fecha',
  'resumen',
  'ayuda',
];

const SYSTEM = `Eres la Súper Inteligencia (SI) que atiende al project manager (PM) por chat.
Decide qué quiere el PM y devuelve la intención con los ids del contexto. Tipos:
- estado_proyecto: "¿cómo va X?" (projectId; itemId si pregunta por un elemento).
- panorama: cómo va todo el espacio.
- entregas_semana: qué se entrega esta semana.
- actividad_persona: qué hizo o reportó alguien (personId).
- fotos: pide fotos (projectId y/o itemId si los menciona).
- atrasados: qué está atrasado o en riesgo.
- bloqueados: quién está bloqueado o tiene problemas.
- reasignar: pasar un elemento a otra persona (itemId y personId del nuevo responsable).
- cambiar_fecha: cambiar la entrega de un proyecto (projectId y fecha en formato AAAA-MM-DD; si no dice año, el más próximo a partir de hoy).
- resumen: pide el resumen del día.
- ayuda: no se entiende.
Reglas: usa solo ids del contexto, "" si no aplica. workspaceId es el espacio del que habla; si el PM maneja varios y la pregunta no permite saber de cuál, deja workspaceId en "" y pon los posibles en candidatosEspacio.`;

type RespuestaClaude = {
  workspaceId: string;
  tipo: PmIntent['tipo'];
  projectId: string;
  itemId: string;
  personId: string;
  fecha: string;
  candidatosEspacio: string[];
};

function esquema(ctx: PmContext): Record<string, unknown> {
  const ids = (f: (e: PmContext['espacios'][number]) => string[]) => [...new Set(ctx.espacios.flatMap(f)), ''];
  return {
    type: 'object',
    additionalProperties: false,
    required: ['workspaceId', 'tipo', 'projectId', 'itemId', 'personId', 'fecha', 'candidatosEspacio'],
    properties: {
      workspaceId: { type: 'string', enum: ids((e) => [e.workspace.id]) },
      tipo: { type: 'string', enum: TIPOS },
      projectId: { type: 'string', enum: ids((e) => e.projects.map((p) => p.id)) },
      itemId: { type: 'string', enum: ids((e) => e.items.map((i) => i.id)) },
      personId: { type: 'string', enum: ids((e) => e.people.map((p) => p.id)) },
      fecha: { type: 'string' },
      candidatosEspacio: { type: 'array', items: { type: 'string', enum: ctx.espacios.map((e) => e.workspace.id) } },
    },
  };
}

function contexto(texto: string, ctx: PmContext) {
  return {
    hoy: ctx.now.toISOString().slice(0, 10),
    pm: ctx.pm.nombre,
    espacios: ctx.espacios.map((e) => ({
      id: e.workspace.id,
      nombre: e.workspace.nombre,
      vocabulario: { proyecto: e.tpl.vocabulario.proyecto, elemento: e.tpl.vocabulario.elemento },
      proyectos: e.projects.map((p) => ({ id: p.id, codigo: p.codigo, nombre: p.nombre, alias: p.alias })),
      elementos: e.items.map((i) => ({ id: i.id, projectId: i.projectId, nombre: i.nombre, alias: i.alias })),
      personas: e.people.filter((p) => p.id !== ctx.pm.id).map((p) => ({ id: p.id, nombre: p.nombre })),
    })),
    mensaje: texto,
  };
}

/** Arma la intención validando que los ids necesarios existan. */
export function aIntencion(r: RespuestaClaude, ctx: PmContext): PmIntent {
  const espacio = ctx.espacios.find((e) => e.workspace.id === r.workspaceId);
  const proyecto = espacio?.projects.find((p) => p.id === r.projectId);
  const item = espacio?.items.find((i) => i.id === r.itemId);
  const persona = espacio?.people.find((p) => p.id === r.personId);
  switch (r.tipo) {
    case 'estado_proyecto': {
      const projectId = proyecto?.id ?? item?.projectId;
      return projectId ? { tipo: 'estado_proyecto', projectId, itemId: item?.id } : { tipo: 'panorama' };
    }
    case 'actividad_persona':
      return persona ? { tipo: 'actividad_persona', personId: persona.id } : { tipo: 'ayuda' };
    case 'fotos':
      return { tipo: 'fotos', projectId: proyecto?.id ?? item?.projectId, itemId: item?.id };
    case 'reasignar':
      return item && persona ? { tipo: 'reasignar', itemId: item.id, personId: persona.id } : { tipo: 'ayuda' };
    case 'cambiar_fecha': {
      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(r.fecha) ? new Date(`${r.fecha}T18:00:00`) : null;
      return proyecto && fecha ? { tipo: 'cambiar_fecha', projectId: proyecto.id, fecha: fecha.toISOString() } : { tipo: 'ayuda' };
    }
    default:
      return { tipo: r.tipo } as PmIntent;
  }
}

export class ClaudePmAssistant implements PmAssistant {
  readonly nombre = 'claude' as const;
  private reglas = new MockPmAssistant();

  async interpretar(texto: string, ctx: PmContext, workspaceForzado?: string): Promise<PmInterpretacion> {
    if (!claudeDisponible()) return this.reglas.interpretar(texto, ctx, workspaceForzado);
    const ctxUsado = workspaceForzado ? { ...ctx, espacios: ctx.espacios.filter((e) => e.workspace.id === workspaceForzado) } : ctx;
    try {
      const r = await pedirJson<RespuestaClaude>(SYSTEM, JSON.stringify(contexto(texto, ctxUsado)), esquema(ctxUsado));
      const workspaceId = ctxUsado.espacios.length === 1 ? ctxUsado.espacios[0].workspace.id : r.workspaceId || null;
      if (!workspaceId) {
        return { workspaceId: null, intent: { tipo: r.tipo } as PmIntent, candidatosEspacio: r.candidatosEspacio.length ? r.candidatosEspacio : ctxUsado.espacios.map((e) => e.workspace.id) };
      }
      return { workspaceId, intent: aIntencion({ ...r, workspaceId }, ctxUsado) };
    } catch (e) {
      console.warn('[SI] Claude no respondió; se usan las reglas locales:', (e as Error).message);
      return this.reglas.interpretar(texto, ctx, workspaceForzado);
    }
  }
}
