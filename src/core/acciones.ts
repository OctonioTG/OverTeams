/** Acciones del PM desde el dashboard. */
import { guardarPersona, quitarDeEspacio, type DatosPersona } from './cuentas';
import { fijarEtapa, registrarAvance } from './etapas';
import { nuevoId } from './ids';
import { corregirEvento } from './pipeline';
import { getTemplate, resolveTemplate } from './templates';
import type { Db, Item, Project, ValorCampo, WorkspaceConfig } from './types';

export type AccionDashboard =
  | { tipo: 'mover_etapa'; itemId: string; etapa: string | null }
  | { tipo: 'reasignar'; itemId: string; personId: string }
  | { tipo: 'cambiar_fecha'; projectId: string; fecha: string }
  | { tipo: 'corregir_evento'; eventId: string; itemId: string; etapa: string | null }
  | { tipo: 'resolver_evento'; eventId: string }
  | { tipo: 'campos_proyecto'; projectId: string; campos: Record<string, ValorCampo> }
  | { tipo: 'guardar_config'; workspaceId: string; nombre?: string; config: WorkspaceConfig }
  | { tipo: 'crear_espacio'; nombre: string; templateId: string; pmId: string }
  | { tipo: 'crear_proyecto'; workspaceId: string; nombre: string; codigo?: string; cliente?: string; fechaEntrega: string; alias?: string[] }
  | { tipo: 'crear_elemento'; projectId: string; nombre: string; alias?: string[]; responsableId?: string | null; quantity?: number; peso?: number }
  | ({ tipo: 'guardar_persona' } & DatosPersona)
  | { tipo: 'quitar_persona'; workspaceId: string; personId: string };

function slug(texto: string): string[] {
  const t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  return t ? [t] : [];
}

export function ejecutarAccion(db: Db, a: AccionDashboard, now = new Date()): { ok: true; id?: string } {
  switch (a.tipo) {
    case 'mover_etapa': {
      const item = db.items.find((i) => i.id === a.itemId)!;
      const project = db.projects.find((p) => p.id === item.projectId)!;
      const ws = db.workspaces.find((w) => w.id === project.workspaceId)!;
      if (fijarEtapa(db, item, a.etapa, resolveTemplate(ws), now).length) registrarAvance(db, project.id, now);
      return { ok: true };
    }
    case 'reasignar':
      db.items.find((i) => i.id === a.itemId)!.responsableId = a.personId || null;
      return { ok: true };
    case 'cambiar_fecha':
      db.projects.find((p) => p.id === a.projectId)!.fechaEntrega = new Date(a.fecha).toISOString();
      return { ok: true };
    case 'corregir_evento':
      corregirEvento(db, a.eventId, a.itemId, a.etapa, now);
      return { ok: true };
    case 'resolver_evento': {
      const ev = db.events.find((e) => e.id === a.eventId);
      if (ev) ev.resuelto = true;
      return { ok: true };
    }
    case 'campos_proyecto': {
      const p = db.projects.find((x) => x.id === a.projectId)!;
      p.campos = { ...p.campos, ...a.campos };
      return { ok: true };
    }
    case 'guardar_config': {
      const ws = db.workspaces.find((w) => w.id === a.workspaceId)!;
      if (a.nombre?.trim()) ws.nombre = a.nombre.trim();
      ws.config = { ...ws.config, ...a.config };
      return { ok: true };
    }
    case 'crear_espacio': {
      const id = nuevoId('ws');
      getTemplate(a.templateId);
      db.workspaces.push({ id, nombre: a.nombre.trim() || 'Nuevo espacio', templateId: a.templateId, config: {} });
      const pm = db.people.find((p) => p.id === a.pmId);
      pm?.membresias.push({ workspaceId: id, rol: 'pm' });
      return { ok: true, id };
    }
    case 'crear_proyecto': {
      const id = nuevoId('pr');
      const n = db.projects.filter((p) => p.workspaceId === a.workspaceId).length + 1;
      const project: Project = {
        id,
        workspaceId: a.workspaceId,
        codigo: a.codigo?.trim() || `#${String(n).padStart(3, '0')}`,
        nombre: a.nombre.trim(),
        alias: [...(a.alias ?? []), ...slug(a.nombre)],
        cliente: a.cliente,
        fechaEntrega: new Date(a.fechaEntrega).toISOString(),
        creadoEn: now.toISOString(),
        campos: {},
      };
      db.projects.push(project);
      db.progressLog.push({ projectId: id, at: now.toISOString(), avance: 0 });
      return { ok: true, id };
    }
    case 'guardar_persona': {
      const { tipo: _tipo, ...datos } = a;
      return { ok: true, id: guardarPersona(db, datos).id };
    }
    case 'quitar_persona':
      quitarDeEspacio(db, a.personId, a.workspaceId);
      return { ok: true };
    case 'crear_elemento': {
      const id = nuevoId('it');
      const item: Item = {
        id,
        projectId: a.projectId,
        nombre: a.nombre.trim(),
        alias: [...(a.alias ?? []), ...slug(a.nombre)],
        peso: a.peso && a.peso > 0 ? a.peso : 1,
        responsableId: a.responsableId ?? null,
        quantity: a.quantity && a.quantity > 1 ? Math.floor(a.quantity) : 1,
        campos: {},
      };
      db.items.push(item);
      return { ok: true, id };
    }
  }
}
