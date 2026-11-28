import type { AliasEtapa, Workspace, WorkspaceTemplate } from '../types';
import { carpinteria } from './carpinteria';
import { construccion } from './construccion';
import { escolar } from './escolar';
import { personalizado } from './personalizado';
import { software } from './software';

export const TEMPLATES: WorkspaceTemplate[] = [carpinteria, software, construccion, escolar, personalizado];

export function getTemplate(id: string): WorkspaceTemplate {
  return TEMPLATES.find((t) => t.id === id) ?? personalizado;
}

/**
 * Plantilla efectiva de un espacio de trabajo: la plantilla base con lo que el
 * espacio haya sobrescrito (vocabulario, etapas, alias y reglas de alerta).
 */
export function resolveTemplate(ws: Workspace): WorkspaceTemplate {
  const base = getTemplate(ws.templateId);
  const etapas = ws.config.etapas?.length ? ws.config.etapas : base.etapasDefault;
  const aliasEtapas: Record<string, AliasEtapa> = { ...base.aliasEtapas, ...ws.config.aliasEtapas };
  return {
    ...base,
    vocabulario: { ...base.vocabulario, ...ws.config.vocabulario },
    etapasDefault: etapas,
    aliasEtapas,
    reglasAlerta: ws.config.reglasAlerta ?? base.reglasAlerta,
  };
}
