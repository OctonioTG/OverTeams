/**
 * Arma todo lo que la interfaz necesita para un espacio de trabajo.
 * Se calcula en el servidor y se manda como JSON (la UI no tiene lógica de negocio).
 */
import { alertasActuales } from '@/core/alertas';
import type { ProjectView } from '@/core/estado';
import { canalDe, miembrosDe, rolEn } from '@/core/identity';
import { entregasEnDias, metricaPlantilla, type Metrica } from '@/core/metricas';
import { motorSiActivo } from '@/core/si';
import { TEMPLATES } from '@/core/templates';
import type { ChatChannelId, ChatMessage, Db, Notification, Person, Rol, StoredEvent, Workspace, WorkspaceTemplate } from '@/core/types';
import { vistasDeEspacio } from '@/core/vistas';

export type PersonaVista = Person & { rol: Rol | null; canal: ChatChannelId };

export type AlertaVista =
  | { tipo: 'bandera'; clave: string; texto: string; projectId: string }
  | { tipo: 'evento'; evento: StoredEvent; notificationId?: string };

export type EstadoDemo = {
  now: string;
  /** true si hay login (Clerk): se oculta el selector de usuario. */
  login: boolean;
  /** Persona que inició sesión (null en la demo abierta). */
  yo: string | null;
  motor: 'reglas' | 'claude';
  workspaces: { id: string; nombre: string; templateId: string }[];
  templates: { id: string; nombre: string; descripcion: string }[];
  workspace: Workspace;
  tpl: WorkspaceTemplate;
  proyectos: ProjectView[];
  personas: PersonaVista[];
  /** Todas las personas (para el selector de "usuario actual"). */
  todasLasPersonas: PersonaVista[];
  eventos: StoredEvent[];
  alertas: AlertaVista[];
  notificaciones: Notification[];
  chat: ChatMessage[];
  tarjetas: { activos: number; atrasados: number; entregasSemana: number; metrica: Metrica };
};

export function construirEstado(db: Db, workspaceId: string | null, now = new Date(), persona?: Person): EstadoDemo {
  // Con sesión, solo se ven los espacios donde la persona es miembro.
  const visibles = persona ? db.workspaces.filter((w) => persona.membresias.some((m) => m.workspaceId === w.id)) : db.workspaces;
  const workspace = visibles.find((w) => w.id === workspaceId) ?? visibles[0];
  const esPm = !persona || persona.membresias.some((m) => m.workspaceId === workspace.id && m.rol === 'pm');
  const { tpl, proyectos } = vistasDeEspacio(db, workspace.id, now);
  const miembros = miembrosDe(db, workspace.id);
  const ids = new Set(miembros.map((m) => m.id));
  const personas = miembros.map(({ clerkUserId: _oculto, ...p }) => ({ ...p, rol: rolEn(p, workspace.id), canal: canalDe(p, workspace.id) }));

  const eventos = db.events
    .filter((e) => e.workspaceId === workspace.id)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .slice(0, 150);

  const desde = new Date(now.getTime() - 3 * 864e5).toISOString();
  const eventosAlerta: AlertaVista[] = eventos
    .filter((e) => (e.si?.type === 'problema' || e.si?.type === 'duda') && !e.resuelto && e.receivedAt >= desde)
    .map((e) => ({ tipo: 'evento', evento: e, notificationId: db.notifications.find((n) => n.eventId === e.id && n.nivel === 'instant')?.id }));
  const banderas: AlertaVista[] = alertasActuales(db, workspace.id, now).map((a) => ({ tipo: 'bandera', ...a }));

  const activos = proyectos.filter((p) => p.estado !== 'terminado');
  const companeros = new Set(db.people.filter((p) => !persona || p.membresias.some((m) => visibles.some((w) => w.id === m.workspaceId))).map((p) => p.id));
  return {
    now: now.toISOString(),
    login: Boolean(persona),
    yo: persona?.id ?? null,
    motor: motorSiActivo(),
    workspaces: visibles.map((w) => ({ id: w.id, nombre: w.nombre, templateId: w.templateId })),
    templates: TEMPLATES.map((t) => ({ id: t.id, nombre: t.nombre, descripcion: t.descripcion })),
    workspace,
    tpl,
    proyectos,
    personas,
    todasLasPersonas: db.people.filter((p) => companeros.has(p.id)).map(({ clerkUserId: _oculto, ...p }) => ({ ...p, rol: rolEn(p, workspace.id), canal: canalDe(p, workspace.id) })),
    eventos,
    alertas: [...eventosAlerta, ...banderas],
    notificaciones: db.notifications.filter((n) => n.workspaceId === workspace.id && (esPm || n.destinatarioId === persona?.id)).slice(-100),
    // La conversación de cada miembro (y de los PM en todos sus espacios).
    // Un integrante solo ve su propia conversación.
    chat: db.chat.filter((c) => ids.has(c.personId) && (esPm || c.personId === persona?.id)).slice(-400),
    tarjetas: {
      activos: activos.length,
      atrasados: proyectos.filter((p) => p.estado === 'atrasado').length,
      entregasSemana: entregasEnDias(proyectos, now, 7).length,
      metrica: metricaPlantilla(tpl, proyectos),
    },
  };
}
