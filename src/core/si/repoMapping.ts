/**
 * Mapeo de eventos de repositorio (commits, PRs, issues) a elementos y etapas.
 * Se usa por nombre de rama, referencia #123 o alias del elemento en la rama.
 */
import { contieneAlguna, mejorFrase, normalizar } from '../text';
import type { AccionEtapa, SiResult } from '../types';
import type { SiContext, SiInput, SiItemContext } from './interpreter';

export type MetaRepo = {
  accion?: 'opened' | 'closed' | 'reopened';
  merged?: boolean;
  rama?: string;
  numero?: number;
  repo?: string;
  etiquetas?: string[];
};

type Hallazgo = { ic: SiItemContext; por: 'rama' | 'referencia' | 'alias' };

function referencias(texto: string): number[] {
  return [...texto.matchAll(/#(\d+)/g)].map((m) => Number(m[1]));
}

export function buscarElementoDeRepo(input: SiInput, ctx: SiContext): Hallazgo | null {
  const meta = (input.meta ?? {}) as MetaRepo;
  const rama = meta.rama?.toLowerCase();
  if (rama) {
    const porRama = ctx.items.find((i) => String(i.item.campos.rama ?? '').toLowerCase() === rama);
    if (porRama) return { ic: porRama, por: 'rama' };
  }
  const refs = [...referencias(input.text ?? ''), ...referencias(rama ?? '')];
  if (input.kind === 'pull_request' && meta.numero) refs.push(meta.numero);
  for (const n of refs) {
    const porRef = ctx.items.find((i) => Number(i.item.campos.issue) === n || Number(i.item.campos.pr) === n);
    if (porRef) return { ic: porRef, por: 'referencia' };
  }
  const textoRama = normalizar(`${(rama ?? '').replace(/[/_-]/g, ' ')} ${input.text ?? ''}`);
  const porAlias = ctx.items
    .map((ic) => ({ ic, frase: mejorFrase(textoRama, [ic.item.nombre, ...ic.item.alias]) }))
    .filter((x) => x.frase)
    .sort((a, b) => normalizar(b.frase!).length - normalizar(a.frase!).length)[0];
  return porAlias ? { ic: porAlias.ic, por: 'alias' } : null;
}

/** Qué regla de la plantilla aplica al evento (commit → En progreso, PR → En revisión…). */
export function accionDeRepo(input: SiInput, ctx: SiContext): { accion: AccionEtapa | null; descripcion: string } {
  const meta = (input.meta ?? {}) as MetaRepo;
  const reglas = ctx.tpl.reglasRepo ?? {};
  if (input.kind === 'commit') return { accion: reglas.commit ?? null, descripcion: 'subió un commit' };
  if (input.kind === 'pull_request') {
    if (meta.accion === 'closed' && meta.merged) return { accion: reglas.pr_fusionado ?? null, descripcion: `fusionó el PR #${meta.numero ?? '?'}` };
    if (meta.accion === 'closed') return { accion: null, descripcion: `cerró sin fusionar el PR #${meta.numero ?? '?'}` };
    return { accion: reglas.pr_abierto ?? null, descripcion: `abrió el PR #${meta.numero ?? '?'}` };
  }
  return { accion: null, descripcion: 'abrió un issue' };
}

export function mapearEventoRepo(input: SiInput, ctx: SiContext): SiResult {
  const meta = (input.meta ?? {}) as MetaRepo;
  const hallazgo = buscarElementoDeRepo(input, ctx);
  const { accion, descripcion } = accionDeRepo(input, ctx);
  const esBug =
    input.kind === 'issue' &&
    ((meta.etiquetas ?? []).some((e) => normalizar(e) === 'bug') || contieneAlguna(normalizar(input.text ?? ''), ['bug', 'error', 'falla']));
  const tipo = esBug ? 'problema' : accion ? 'avance' : 'info';
  const quien = ctx.sender.nombre;

  if (!hallazgo) {
    return {
      projectId: null,
      itemId: null,
      stage: null,
      type: tipo,
      urgency: esBug ? 'alta' : 'normal',
      confidence: 0.2,
      summary: `${quien} ${descripcion} sin ${ctx.tpl.vocabulario.elemento.toLowerCase()} identificada: “${input.text ?? ''}”`,
      candidatos: { projectIds: [], itemIds: ctx.senderItemIds },
      motor: 'reglas',
    };
  }

  const { ic, por } = hallazgo;
  return {
    projectId: ic.project.id,
    itemId: ic.item.id,
    stage: accion?.etapa ?? null,
    stageAction: accion?.accion,
    type: tipo,
    urgency: esBug ? 'alta' : 'normal',
    confidence: por === 'alias' ? 0.8 : 0.95,
    summary: `${quien} ${descripcion} de ${ic.item.nombre}${accion ? ` → ${accion.etapa}` : ''}`,
    motor: 'reglas',
  };
}
