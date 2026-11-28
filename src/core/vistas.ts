/** Evalúa todos los proyectos de un espacio de trabajo (avance, estado, banderas). */
import { evaluarProyecto, type ProjectView } from './estado';
import { resolveTemplate } from './templates';
import type { Db, WorkspaceTemplate } from './types';

export function vistasDeEspacio(db: Db, workspaceId: string, now: Date): { tpl: WorkspaceTemplate; proyectos: ProjectView[] } {
  const ws = db.workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new Error(`Espacio de trabajo no encontrado: ${workspaceId}`);
  const tpl = resolveTemplate(ws);
  const proyectos = db.projects
    .filter((p) => p.workspaceId === workspaceId)
    .map((p) => evaluarProyecto(p, db.items, tpl, db.progress, db.progressLog, now));
  return { tpl, proyectos };
}
