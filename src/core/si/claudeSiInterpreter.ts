/**
 * Intérprete de la SI con Claude. Recibe el vocabulario, las etapas, los
 * proyectos y elementos del espacio de trabajo y devuelve un SiResult.
 * Los eventos de repositorio se mapean con reglas (rama, #referencia), que son exactas.
 * Si la API falla, se usa el intérprete de reglas para no perder el evento.
 */
import type { SiResult } from '../types';
import { claudeDisponible, pedirJson } from './claudeCliente';
import type { SiContext, SiInput, SiInterpreter } from './interpreter';
import { MockSiInterpreter } from './mockSiInterpreter';

const SYSTEM = `Eres la Súper Inteligencia (SI) de Over Teams, una app que da seguimiento al avance de equipos de trabajo (talleres, equipos de software, constructoras, escuelas…).
Recibes un mensaje informal que un integrante mandó por chat (texto, transcripción de audio o una foto) y el contexto de su espacio de trabajo.
Tu tarea: decidir de qué proyecto y elemento habla, qué etapa reporta y de qué tipo es el mensaje.

Reglas:
- Usa SOLO los ids que aparecen en el contexto. Si no sabes, deja el campo como "".
- Usa el contexto del remitente: si solo tiene un elemento activo asignado y el mensaje no menciona otro, es ese.
- type: "avance" si reporta trabajo hecho o empezado; "problema" si falta algo, algo se rompió o está bloqueado; "duda" si pregunta algo; "info" para todo lo demás (por ejemplo una foto sin texto).
- urgency: "alta" para problemas o si dice que es urgente; si no, "normal".
- stage: la etapa mencionada (debe ser una de las etapas del elemento). stageAction: "completar" si dice que la terminó ("ya corté", "terminé"), "iniciar" si dice que empezó o está en ella ("estoy cortando", "subí el PR").
- Si el avance no menciona etapa, usa la etapa actual del elemento con stageAction "completar".
- quantityDelta: solo para elementos con cantidad > 1. Cuántas piezas MÁS se terminaron en esa etapa ("otras 3" → 3; "van 10" cuando llevaba 8 → 2; "todas" → las que faltan). En otro caso 0.
- confidence: de 0 a 1. Usa menos de 0.6 si no puedes saber de qué elemento habla; en ese caso pon en candidateItemIds los elementos posibles (prioriza los del remitente).
- summary: una frase corta en español de México, en tercera persona, con el nombre del remitente y el vocabulario del espacio (por ejemplo "Juan terminó Lijado en Alacena superior (Cocina Ramírez)").`;

type RespuestaClaude = {
  projectId: string;
  itemId: string;
  stage: string;
  stageAction: 'iniciar' | 'completar';
  quantityDelta: number;
  type: SiResult['type'];
  urgency: SiResult['urgency'];
  confidence: number;
  summary: string;
  candidateItemIds: string[];
};

function contextoParaClaude(input: SiInput, ctx: SiContext) {
  const v = ctx.tpl.vocabulario;
  return {
    espacio: ctx.workspace.nombre,
    vocabulario: { proyecto: v.proyecto, elemento: v.elemento, integrante: v.integrante },
    etapas: ctx.tpl.etapasDefault,
    remitente: { nombre: ctx.sender.nombre, elementosAsignadosActivos: ctx.senderItemIds },
    proyectos: ctx.projects.map((p) => ({ id: p.id, codigo: p.codigo, nombre: p.nombre, alias: p.alias, cliente: p.cliente })),
    elementos: ctx.items.map((i) => ({
      id: i.item.id,
      projectId: i.project.id,
      nombre: i.item.nombre,
      alias: i.item.alias,
      responsable: i.item.responsableId,
      cantidad: i.item.quantity,
      etapaActual: i.etapaActual,
      conteos: i.item.quantity > 1 ? Object.fromEntries(i.filas.map((f) => [f.etapa, f.status === 'done' ? i.item.quantity : f.doneCount])) : undefined,
    })),
    mensaje: { canal: input.channel, texto: input.text ?? '', traeFoto: Boolean(input.imageUrl) },
  };
}

function esquema(ctx: SiContext): Record<string, unknown> {
  const ids = ctx.items.map((i) => i.item.id);
  const etapas = [...new Set(ctx.items.flatMap((i) => i.etapas).concat(ctx.tpl.etapasDefault))];
  return {
    type: 'object',
    additionalProperties: false,
    required: ['projectId', 'itemId', 'stage', 'stageAction', 'quantityDelta', 'type', 'urgency', 'confidence', 'summary', 'candidateItemIds'],
    properties: {
      projectId: { type: 'string', enum: [...ctx.projects.map((p) => p.id), ''] },
      itemId: { type: 'string', enum: [...ids, ''] },
      stage: { type: 'string', enum: [...etapas, ''] },
      stageAction: { type: 'string', enum: ['iniciar', 'completar'] },
      quantityDelta: { type: 'integer' },
      type: { type: 'string', enum: ['avance', 'problema', 'duda', 'info'] },
      urgency: { type: 'string', enum: ['alta', 'normal'] },
      confidence: { type: 'number' },
      summary: { type: 'string' },
      candidateItemIds: { type: 'array', items: { type: 'string', enum: ids } },
    },
  };
}

/** Convierte la respuesta de Claude en SiResult, verificando que los ids sean coherentes. */
export function aSiResult(r: RespuestaClaude, ctx: SiContext): SiResult {
  const ic = ctx.items.find((i) => i.item.id === r.itemId);
  const projectId = ic?.project.id ?? (ctx.projects.some((p) => p.id === r.projectId) ? r.projectId : null);
  const stage = ic && r.stage && ic.etapas.includes(r.stage) ? r.stage : null;
  const candidatos = ic ? undefined : r.candidateItemIds.filter((id) => ctx.items.some((i) => i.item.id === id));
  return {
    projectId,
    itemId: ic?.item.id ?? null,
    stage: r.type === 'avance' ? (stage ?? ic?.etapaActual ?? null) : stage,
    stageAction: r.type === 'avance' ? r.stageAction : undefined,
    quantityDelta: ic && ic.item.quantity > 1 && r.type === 'avance' ? Math.max(0, r.quantityDelta) : undefined,
    type: r.type,
    urgency: r.urgency,
    confidence: ic ? Math.min(Math.max(r.confidence, 0), 1) : Math.min(r.confidence, 0.4),
    summary: r.summary,
    candidatos: candidatos
      ? {
          itemIds: candidatos.length ? candidatos : ctx.senderItemIds,
          projectIds: [...new Set((candidatos.length ? candidatos : ctx.senderItemIds).map((id) => ctx.items.find((i) => i.item.id === id)!.project.id))],
        }
      : undefined,
    motor: 'claude',
  };
}

export class ClaudeSiInterpreter implements SiInterpreter {
  readonly nombre = 'claude' as const;
  private reglas = new MockSiInterpreter();

  async interpret(input: SiInput, ctx: SiContext): Promise<SiResult> {
    if (input.kind !== 'mensaje' || !claudeDisponible()) return this.reglas.interpret(input, ctx);
    try {
      const r = await pedirJson<RespuestaClaude>(SYSTEM, JSON.stringify(contextoParaClaude(input, ctx)), esquema(ctx));
      return aSiResult(r, ctx);
    } catch (e) {
      console.warn('[SI] Claude no respondió; se usan las reglas locales:', (e as Error).message);
      return this.reglas.interpret(input, ctx);
    }
  }
}
