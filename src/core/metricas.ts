/** Tarjetas del dashboard: genéricas + la métrica propia de la plantilla. */
import type { ProjectView } from './estado';
import { sumarDias } from './progress';
import type { WorkspaceTemplate } from './types';

export type Metrica = { etiqueta: string; valor: number; formato: 'numero' | 'moneda' };

export function metricaPlantilla(tpl: WorkspaceTemplate, proyectos: ProjectView[]): Metrica {
  const m = tpl.metrica;
  if (m.tipo === 'diferencia_campos') {
    const valor = proyectos.reduce((acc, p) => acc + (Number(p.project.campos[m.campoA] ?? 0) - Number(p.project.campos[m.campoB] ?? 0)), 0);
    return { etiqueta: m.etiqueta, valor, formato: m.formato };
  }
  const valor = proyectos.flatMap((p) => p.items).filter((i) => i.etapaActual === m.etapa).length;
  return { etiqueta: m.etiqueta, valor, formato: 'numero' };
}

export function entregasEnDias(proyectos: ProjectView[], now: Date, dias = 7): ProjectView[] {
  const limite = sumarDias(now, dias).toISOString();
  return proyectos
    .filter((p) => p.estado !== 'terminado' && p.project.fechaEntrega <= limite)
    .sort((a, b) => a.project.fechaEntrega.localeCompare(b.project.fechaEntrega));
}
