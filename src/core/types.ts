/**
 * Tipos de dominio. Son genéricos: nada aquí sabe de carpintería ni de software.
 * Todo lo específico de un tipo de equipo vive en su WorkspaceTemplate.
 */

export type ChannelId = 'whatsapp' | 'discord' | 'teams' | 'telegram' | 'email' | 'web' | 'repo';
export type ChatChannelId = Exclude<ChannelId, 'repo'>;
export type Rol = 'integrante' | 'pm' | 'cliente';
export type StageStatus = 'pending' | 'in_progress' | 'done';
export type Genero = 'f' | 'm';

/* ───────────── Plantillas ───────────── */

export type Vocabulario = {
  proyecto: string; // "Orden" | "Epic" | "Obra"…
  proyectos: string;
  generoProyecto: Genero;
  elemento: string; // "Mueble" | "Tarea" | "Partida"…
  elementos: string;
  generoElemento: Genero;
  integrante: string; // "Trabajador" | "Desarrollador"…
  integrantes: string;
};

export type CampoExtra = {
  key: string;
  label: string;
  tipo: 'moneda' | 'numero' | 'texto';
  nivel: 'proyecto' | 'elemento';
};

export type Fuente = { channel: ChannelId; etiqueta: string };

/** Reglas de alerta genéricas; cada plantilla las configura con sus propios valores. */
export type ReglaAlerta =
  | { id: string; tipo: 'detenido'; dias: number; etiqueta: string }
  | {
      id: string;
      tipo: 'campo_requerido';
      /** Campo del proyecto que debe tener valor > 0 una vez completada `trasEtapa`. */
      campo: string;
      trasEtapa: string;
      estado: string;
      etiqueta: string;
    }
  | {
      id: string;
      tipo: 'etapa_estancada';
      etapa: string;
      dias: number;
      estado: string;
      etiqueta: string;
    };

/** Palabras con que la gente se refiere a una etapa. */
export type AliasEtapa = {
  /** Frases que indican que la etapa se TERMINÓ ("ya corté", "lijé"). */
  completar: string[];
  /** Frases que indican que la etapa EMPEZÓ ("estoy cortando", "subí el PR"). */
  iniciar?: string[];
};

export type AccionEtapa = { etapa: string; accion: 'iniciar' | 'completar' };

/** Cómo se traducen los eventos de repositorio a etapas (solo plantillas técnicas). */
export type ReglasRepo = {
  commit?: AccionEtapa;
  pr_abierto?: AccionEtapa;
  pr_fusionado?: AccionEtapa;
};

export type MetricaPlantilla =
  | { tipo: 'diferencia_campos'; etiqueta: string; campoA: string; campoB: string; formato: 'moneda' | 'numero' }
  | { tipo: 'elementos_en_etapa'; etiqueta: string; etapa: string };

export type MensajeRapido = {
  etiqueta: string;
  texto?: string;
  /** Nombre de archivo en /public/placeholders. */
  imagen?: string;
  /** Si existe, se manda como audio con esta transcripción de ejemplo. */
  audio?: string;
  /** Integrante sugerido (id de persona). */
  personaId?: string;
  channel?: ChatChannelId;
};

export type WorkspaceTemplate = {
  id: string;
  nombre: string;
  descripcion: string;
  vocabulario: Vocabulario;
  etapasDefault: string[];
  aliasEtapas: Record<string, AliasEtapa>;
  camposExtra: CampoExtra[];
  fuentes: Fuente[];
  reglasAlerta: ReglaAlerta[];
  reglasRepo?: ReglasRepo;
  /** Si es true, la última etapa se marca sola al terminar la anterior (ej. "Hecho"). */
  etapaFinalAutomatica?: boolean;
  metrica: MetricaPlantilla;
  mensajesRapidos: MensajeRapido[];
  /** Preguntas de ejemplo para el chat del PM. */
  consultasPm: string[];
};

/* ───────────── Datos ───────────── */

export type WorkspaceConfig = {
  vocabulario?: Partial<Vocabulario>;
  etapas?: string[];
  aliasEtapas?: Record<string, AliasEtapa>;
  reglasAlerta?: ReglaAlerta[];
};

export type Workspace = {
  id: string;
  nombre: string;
  templateId: string;
  config: WorkspaceConfig;
};

export type Membresia = { workspaceId: string; rol: Rol; canal?: ChatChannelId };

export type Person = {
  id: string;
  nombre: string;
  canalPreferido: ChatChannelId;
  identidades: Partial<Record<ChannelId, string>>;
  membresias: Membresia[];
  color: string;
  /** Correo con el que entra al dashboard (se liga a su cuenta de Clerk). */
  correo?: string;
  /** Id del usuario en Clerk, una vez que entró por primera vez. */
  clerkUserId?: string;
  /** Dirección exacta que dio la plataforma al escribir (ej. wa_id de WhatsApp); se usa para responder. */
  direccionesEnvio?: Partial<Record<ChannelId, string>>;
};

export type ValorCampo = number | string;

export type Project = {
  id: string;
  workspaceId: string;
  codigo: string;
  nombre: string;
  alias: string[];
  cliente?: string;
  fechaEntrega: string; // ISO
  creadoEn: string; // ISO
  campos: Record<string, ValorCampo>;
};

export type Item = {
  id: string;
  projectId: string;
  nombre: string;
  alias: string[];
  peso: number;
  responsableId: string | null;
  quantity: number;
  etapas?: string[];
  campos: Record<string, ValorCampo>;
};

export type ItemProgress = {
  itemId: string;
  etapa: string;
  status: StageStatus;
  doneCount: number;
  startedAt?: string;
  completedAt?: string;
  updatedAt?: string;
};

export type SiTipo = 'avance' | 'problema' | 'duda' | 'info';

export type SiResult = {
  projectId: string | null;
  itemId: string | null;
  stage: string | null;
  stageAction?: 'iniciar' | 'completar';
  quantityDelta?: number;
  type: SiTipo;
  urgency: 'alta' | 'normal';
  confidence: number;
  summary: string;
  /** Opciones cuando la SI no está segura (para preguntar con botones). */
  candidatos?: { projectIds: string[]; itemIds: string[] };
  /** Qué implementación produjo el resultado. */
  motor?: 'reglas' | 'claude';
};

export type EventKind = 'mensaje' | 'commit' | 'pull_request' | 'issue';

export type IncomingEvent = {
  id: string;
  channel: ChannelId;
  senderIdentity: string;
  workspaceId: string;
  kind: EventKind;
  text?: string;
  imageUrl?: string;
  audioUrl?: string;
  meta?: Record<string, unknown>;
  receivedAt: Date;
};

export type CambioProgreso = { antes: ItemProgress; despues: ItemProgress };

export type EventoEstado = 'aplicado' | 'pendiente_aclaracion' | 'registrado' | 'sin_remitente';

export type StoredEvent = Omit<IncomingEvent, 'receivedAt'> & {
  receivedAt: string;
  personId: string | null;
  transcripcion?: string;
  si: SiResult | null;
  estado: EventoEstado;
  aplicado?: { itemId: string; cambios: CambioProgreso[] };
  corregidoPorPm: boolean;
  resuelto?: boolean;
};

export type NivelNotificacion = 'instant' | 'digest';

export type Notification = {
  id: string;
  workspaceId: string;
  destinatarioId: string;
  texto: string;
  channel: ChatChannelId;
  nivel: NivelNotificacion;
  enviada: boolean;
  creadaEn: string;
  eventId?: string;
  projectId?: string;
  /** Integrante que originó la notificación; a quien llega la respuesta del PM. */
  origenPersonId?: string;
  imageUrl?: string;
};

/** Payload de los botones que manda el bot. */
export type BotonPayload =
  | { tipo: 'aclarar_proyecto'; eventId: string; projectId: string }
  | { tipo: 'aclarar_elemento'; eventId: string; itemId: string | 'todos'; projectId: string }
  | { tipo: 'confirmar_accion'; accionId: string }
  | { tipo: 'cancelar_accion'; accionId: string }
  | { tipo: 'elegir_espacio'; workspaceId: string; consulta: string };

export type Boton = { label: string; payload: BotonPayload };

export type ChatMessage = {
  id: string;
  personId: string;
  channel: ChatChannelId;
  direction: 'in' | 'out';
  text?: string;
  imageUrl?: string;
  imagenes?: string[];
  audioUrl?: string;
  transcripcion?: string;
  botones?: Boton[];
  botonesUsados?: boolean;
  notificationId?: string;
  replyToNotificationId?: string;
  workspaceId?: string;
  createdAt: string;
  /** Id que le dio la plataforma (por ejemplo, el wamid de WhatsApp). */
  externoId?: string;
};

export type AccionPendiente =
  | { id: string; tipo: 'reasignar'; workspaceId: string; itemId: string; deId: string | null; aId: string; pmId: string }
  | { id: string; tipo: 'cambiar_fecha'; workspaceId: string; projectId: string; fecha: string; pmId: string };

export type ProgressLog = { projectId: string; at: string; avance: number };

export type Db = {
  version: number;
  creadoEn: string;
  workspaces: Workspace[];
  people: Person[];
  projects: Project[];
  items: Item[];
  progress: ItemProgress[];
  events: StoredEvent[];
  notifications: Notification[];
  chat: ChatMessage[];
  acciones: AccionPendiente[];
  progressLog: ProgressLog[];
  /** Alertas ya notificadas, para no repetirlas (clave: workspace:entidad:estado). */
  alertasNotificadas: string[];
};
