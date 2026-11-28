/**
 * Intérprete de la SI basado en reglas: alias de proyectos/elementos/etapas del
 * espacio de trabajo, verbos de avance y palabras de problema. No usa internet.
 */
import { contieneAlguna, contieneFrase, extraerNumero, mejorFrase, normalizar } from '../text';
import type { SiResult, SiTipo } from '../types';
import type { SiContext, SiInput, SiInterpreter, SiItemContext } from './interpreter';
import { mapearEventoRepo } from './repoMapping';

const PALABRAS_PROBLEMA = [
  'falta', 'faltan', 'me falta', 'me faltan', 'no hay', 'se rompio', 'se rompieron', 'roto', 'rota', 'rotas',
  'bloqueado', 'bloqueada', 'bloqueados', 'atorado', 'atorada', 'no funciona', 'no jala', 'no responde', 'error',
  'problema', 'no llego', 'se acabo', 'se acabaron', 'no puedo', 'urgente', 'falla', 'se cayo',
];
const PALABRAS_DUDA = ['duda', 'pregunta', 'no se si', 'como le hago', 'que hago', 'confirmar', 'consulta'];
const VERBOS_AVANCE = [
  'ya', 'termine', 'terminamos', 'acabe', 'listo', 'lista', 'quedo', 'quedaron', 'avance', 'llevo', 'van',
  'subi', 'hice', 'complete',
];
const CANTIDAD_ABSOLUTA = ['llevo', 'van', 'llevamos', 'ya son', 'tengo'];
const CANTIDAD_TODAS = ['todas', 'todos', 'las 12', 'completas'];

type Coincidencia = { ctx: SiItemContext; puntos: number };

/** Puntaje de cada elemento según lo que el texto menciona. */
export function puntuarElementos(textoNorm: string, ctx: SiContext): Coincidencia[] {
  return ctx.items
    .map((ic) => {
      let puntos = 0;
      const frasesItem = [ic.item.nombre, ...ic.item.alias];
      const frasesProyecto = [ic.project.nombre, ic.project.codigo, ...ic.project.alias];
      const fItem = mejorFrase(textoNorm, frasesItem);
      if (fItem) puntos += 3 + normalizar(fItem).length / 100;
      if (mejorFrase(textoNorm, frasesProyecto)) puntos += 2;
      return { ctx: ic, puntos };
    })
    .filter((c) => c.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos);
}

function tipoDeMensaje(textoNorm: string, textoOriginal: string, hayEtapa: boolean): SiTipo {
  if (contieneAlguna(textoNorm, PALABRAS_PROBLEMA)) return 'problema';
  if (contieneAlguna(textoNorm, PALABRAS_DUDA)) return 'duda';
  if (hayEtapa) return 'avance';
  if (textoOriginal.includes('?')) return 'duda';
  if (contieneAlguna(textoNorm, VERBOS_AVANCE)) return 'avance';
  return 'info';
}

type EtapaDetectada = { etapa: string; accion: 'iniciar' | 'completar'; largo: number };

/** Busca la etapa mencionada usando los alias de la plantilla o el nombre de la etapa. */
export function detectarEtapa(textoNorm: string, etapas: string[], ctx: SiContext): EtapaDetectada | null {
  let mejor: EtapaDetectada | null = null;
  const considerar = (etapa: string, accion: 'iniciar' | 'completar', frase: string | null) => {
    if (!frase) return;
    const largo = normalizar(frase).length;
    if (!mejor || largo > mejor.largo) mejor = { etapa, accion, largo };
  };
  for (const etapa of etapas) {
    const alias = ctx.tpl.aliasEtapas[etapa];
    considerar(etapa, 'completar', mejorFrase(textoNorm, alias?.completar ?? []));
    considerar(etapa, 'iniciar', mejorFrase(textoNorm, alias?.iniciar ?? []));
    // Respaldo genérico para plantillas personalizadas: el nombre de la etapa.
    if (contieneFrase(textoNorm, etapa)) {
      const terminada = contieneAlguna(textoNorm, ['termine', 'ya', 'listo', 'lista', 'quedo', 'acabe']);
      considerar(etapa, terminada ? 'completar' : 'iniciar', etapa);
    }
  }
  return mejor;
}

function calcularDelta(textoNorm: string, ic: SiItemContext, etapa: string): number {
  const fila = ic.filas.find((f) => f.etapa === etapa);
  const hechos = fila?.status === 'done' ? ic.item.quantity : (fila?.doneCount ?? 0);
  const restantes = ic.item.quantity - hechos;
  if (contieneAlguna(textoNorm, CANTIDAD_TODAS)) return restantes;
  const n = extraerNumero(textoNorm);
  if (n === null) return Math.min(1, restantes);
  if (contieneAlguna(textoNorm, CANTIDAD_ABSOLUTA)) return Math.max(n - hechos, 0);
  return Math.min(n, restantes);
}

function resumen(tipo: SiTipo, ctx: SiContext, ic: SiItemContext | null, etapa: string | null, accion: string | undefined, delta: number | undefined, texto: string): string {
  const quien = ctx.sender.nombre;
  const donde = ic ? `${ic.item.nombre} (${ic.project.nombre})` : 'sin identificar';
  if (tipo === 'problema') return `Problema reportado por ${quien} en ${donde}: “${texto}”`;
  if (tipo === 'duda') return `Duda de ${quien} sobre ${donde}: “${texto}”`;
  if (tipo === 'info') return `${quien} compartió información de ${donde}`;
  if (!etapa) return `${quien} reportó avance en ${donde}`;
  if (delta !== undefined) return `${quien}: ${etapa} +${delta} en ${donde}`;
  return accion === 'iniciar' ? `${quien} empezó ${etapa} en ${donde}` : `${quien} terminó ${etapa} en ${donde}`;
}

export class MockSiInterpreter implements SiInterpreter {
  readonly nombre = 'reglas' as const;

  async interpret(input: SiInput, ctx: SiContext): Promise<SiResult> {
    if (input.kind !== 'mensaje') return mapearEventoRepo(input, ctx);
    return this.interpretarMensaje(input, ctx);
  }

  interpretarMensaje(input: SiInput, ctx: SiContext): SiResult {
    const original = input.text?.trim() ?? '';
    const texto = normalizar(original);
    const activos = ctx.items.filter((i) => i.etapaActual !== null);
    const propios = activos.filter((i) => ctx.senderItemIds.includes(i.item.id));

    // 1) ¿De qué elemento habla?
    const coincidencias = texto ? puntuarElementos(texto, ctx) : [];
    let elegido: SiItemContext | null = null;
    let candidatos: SiItemContext[] = [];
    let confianza: number;
    if (coincidencias.length) {
      const top = coincidencias[0].puntos;
      const empatados = coincidencias.filter((c) => Math.abs(c.puntos - top) < 0.5).map((c) => c.ctx);
      const empatadosPropios = empatados.filter((c) => ctx.senderItemIds.includes(c.item.id));
      if (empatados.length === 1) elegido = empatados[0];
      else if (empatadosPropios.length === 1) elegido = empatadosPropios[0];
      else candidatos = empatadosPropios.length ? empatadosPropios : empatados;
      confianza = elegido ? (top >= 5 ? 0.92 : 0.8) : 0.35;
    } else if (propios.length === 1) {
      // Solo tiene un elemento asignado: se asigna directo.
      elegido = propios[0];
      confianza = 0.7;
    } else {
      candidatos = propios.length ? propios : activos;
      confianza = 0.25;
    }

    // 2) Etapa, tipo y cantidad.
    const etapas = elegido?.etapas ?? ctx.tpl.etapasDefault;
    const detectada = texto ? detectarEtapa(texto, etapas, ctx) : null;
    const tipo = texto ? tipoDeMensaje(texto, original, detectada !== null) : 'info';
    if (tipo === 'avance' && !detectada && elegido) confianza = Math.min(confianza, 0.75);

    let stage: string | null = null;
    let stageAction: 'iniciar' | 'completar' | undefined;
    let quantityDelta: number | undefined;
    if (tipo === 'avance' && elegido) {
      stage = detectada?.etapa ?? elegido.etapaActual;
      stageAction = detectada?.accion ?? 'completar';
      if (elegido.item.quantity > 1 && stage) quantityDelta = calcularDelta(texto, elegido, stage);
    }

    // Todo problema es urgente; una duda solo si lo dice.
    const urgente = tipo === 'problema' || contieneFrase(texto, 'urgente');
    const proyectosCandidatos = [...new Set(candidatos.map((c) => c.project.id))];

    return {
      projectId: elegido?.project.id ?? (proyectosCandidatos.length === 1 ? proyectosCandidatos[0] : null),
      itemId: elegido?.item.id ?? null,
      stage,
      stageAction,
      quantityDelta,
      type: tipo,
      urgency: urgente ? 'alta' : 'normal',
      confidence: confianza,
      summary: resumen(tipo, ctx, elegido, stage, stageAction, quantityDelta, original),
      candidatos: elegido ? undefined : { projectIds: proyectosCandidatos, itemIds: candidatos.map((c) => c.item.id) },
      motor: 'reglas',
    };
  }
}
