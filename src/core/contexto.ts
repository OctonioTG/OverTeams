/** Arma el contexto que recibe la SI: plantilla, proyectos, elementos y remitente. */
import { etapaActual, etapasDeItem, filasDeItem } from './progress';
import type { SiContext } from './si/interpreter';
import { resolveTemplate } from './templates';
import type { Db, Person } from './types';

export function buildSiContext(db: Db, workspaceId: string, sender: Person, now: Date): SiContext {
  const workspace = db.workspaces.find((w) => w.id === workspaceId);
  if (!workspace) throw new Error(`Espacio de trabajo no encontrado: ${workspaceId}`);
  const tpl = resolveTemplate(workspace);
  const projects = db.projects.filter((p) => p.workspaceId === workspaceId);
  const ids = new Set(projects.map((p) => p.id));
  const items = db.items
    .filter((i) => ids.has(i.projectId))
    .map((item) => {
      const etapas = etapasDeItem(item, tpl);
      const filas = filasDeItem(item, db.progress);
      return {
        item,
        project: projects.find((p) => p.id === item.projectId)!,
        etapas,
        etapaActual: etapaActual(item, etapas, db.progress),
        filas: etapas.map((e) => filas.get(e) ?? { itemId: item.id, etapa: e, status: 'pending' as const, doneCount: 0 }),
      };
    });
  const senderItemIds = items.filter((i) => i.item.responsableId === sender.id && i.etapaActual !== null).map((i) => i.item.id);
  return { workspace, tpl, projects, items, sender, senderItemIds, now };
}
