/**
 * Interpretación de eventos con la Súper Inteligencia (SI).
 *
 * Hay dos implementaciones con la misma interfaz:
 *  - MockSiInterpreter: reglas y palabras clave, sin internet (por defecto).
 *  - ClaudeSiInterpreter: usa la API de Anthropic si existe ANTHROPIC_API_KEY.
 */
import type { ChannelId, EventKind, Item, ItemProgress, Person, Project, SiResult, Workspace, WorkspaceTemplate } from '../types';

/** Lo que la SI recibe de un evento (ya normalizado y con el audio transcrito). */
export type SiInput = {
  channel: ChannelId;
  kind: EventKind;
  text?: string;
  imageUrl?: string;
  meta?: Record<string, unknown>;
};

export type SiItemContext = {
  item: Item;
  project: Project;
  etapas: string[];
  etapaActual: string | null;
  filas: ItemProgress[];
};

/** Contexto del espacio de trabajo y del remitente. */
export type SiContext = {
  workspace: Workspace;
  tpl: WorkspaceTemplate;
  projects: Project[];
  items: SiItemContext[];
  sender: Person;
  /** Elementos asignados al remitente que siguen activos. */
  senderItemIds: string[];
  now: Date;
};

export interface SiInterpreter {
  readonly nombre: 'reglas' | 'claude';
  interpret(input: SiInput, ctx: SiContext): Promise<SiResult>;
}

/** Por debajo de esta confianza el bot pregunta antes de registrar. */
export const UMBRAL_CONFIANZA = 0.6;
