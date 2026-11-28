/**
 * Datos de ejemplo. Todas las fechas son relativas a `now` para que los estados
 * (detenido, atrasado, PR estancado…) siempre se vean igual en la demo.
 */
import { sembrarAlertasConocidas } from '@/core/alertas';
import { evaluarProyecto } from '@/core/estado';
import { sumarDias } from '@/core/progress';
import { resolveTemplate } from '@/core/templates';
import type {
  ChannelId,
  ChatChannelId,
  ChatMessage,
  Db,
  EventKind,
  Item,
  ItemProgress,
  Notification,
  Person,
  ProgressLog,
  Project,
  SiResult,
  StoredEvent,
  Workspace,
} from '@/core/types';

export const SEED_VERSION = 4;

/* ───────────── Espacios de trabajo ───────────── */

const WORKSPACES: Workspace[] = [
  { id: 'ws-roble', nombre: 'Carpintería El Roble', templateId: 'carpinteria', config: {} },
  { id: 'ws-dev', nombre: 'Equipo Dev Campus', templateId: 'software', config: {} },
  { id: 'ws-escuela', nombre: 'Equipo de proyecto escolar', templateId: 'escolar', config: {} },
];

/* ───────────── Personas ───────────── */

const PEOPLE: Person[] = [
  {
    id: 'p-martha',
    nombre: 'Martha',
    canalPreferido: 'whatsapp',
    identidades: { whatsapp: '+52 55 1000 0001' },
    membresias: [{ workspaceId: 'ws-roble', rol: 'pm' }],
    color: '#be185d',
  },
  {
    id: 'p-juan',
    nombre: 'Juan',
    canalPreferido: 'whatsapp',
    identidades: { whatsapp: '+52 55 1111 0001' },
    membresias: [{ workspaceId: 'ws-roble', rol: 'integrante' }],
    color: '#2563eb',
  },
  {
    id: 'p-pedro',
    nombre: 'Pedro',
    canalPreferido: 'discord',
    identidades: { discord: 'pedro_roble' },
    membresias: [{ workspaceId: 'ws-roble', rol: 'integrante' }],
    color: '#7c3aed',
  },
  {
    id: 'p-luis',
    nombre: 'Luis',
    canalPreferido: 'teams',
    identidades: { teams: 'luis@roble.mx', whatsapp: '+52 55 3333 0003' },
    membresias: [
      { workspaceId: 'ws-roble', rol: 'integrante', canal: 'teams' },
      { workspaceId: 'ws-dev', rol: 'integrante', canal: 'whatsapp' },
    ],
    color: '#0d9488',
  },
  {
    id: 'p-sofia',
    nombre: 'Sofía',
    canalPreferido: 'teams',
    identidades: { teams: 'sofia@campus.dev' },
    membresias: [
      { workspaceId: 'ws-dev', rol: 'pm' },
      { workspaceId: 'ws-escuela', rol: 'pm' },
    ],
    color: '#c2410c',
  },
  {
    id: 'p-diego',
    nombre: 'Diego',
    canalPreferido: 'discord',
    identidades: { discord: 'diego.dev', repo: 'diego-dev' },
    membresias: [{ workspaceId: 'ws-dev', rol: 'integrante' }],
    color: '#4f46e5',
  },
  {
    id: 'p-ana',
    nombre: 'Ana',
    canalPreferido: 'teams',
    identidades: { teams: 'ana@campus.dev', repo: 'ana-campus' },
    membresias: [{ workspaceId: 'ws-dev', rol: 'integrante' }],
    color: '#db2777',
  },
  {
    id: 'p-valeria',
    nombre: 'Valeria',
    canalPreferido: 'whatsapp',
    identidades: { whatsapp: '+52 55 4444 0001' },
    membresias: [{ workspaceId: 'ws-escuela', rol: 'integrante' }],
    color: '#16a34a',
  },
  {
    id: 'p-mateo',
    nombre: 'Mateo',
    canalPreferido: 'discord',
    identidades: { discord: 'mateo_bio' },
    membresias: [{ workspaceId: 'ws-escuela', rol: 'integrante' }],
    color: '#ca8a04',
  },
  {
    id: 'p-camila',
    nombre: 'Camila',
    canalPreferido: 'whatsapp',
    identidades: { whatsapp: '+52 55 4444 0003' },
    membresias: [{ workspaceId: 'ws-escuela', rol: 'integrante' }],
    color: '#9333ea',
  },
];

/* ───────────── Proyectos y elementos ───────────── */

/** Cómo está cada elemento al iniciar la demo. */
type SpecProgreso = {
  /** Etapas terminadas (desde la primera). */
  hechas: number;
  /** La siguiente etapa está en curso. */
  enCurso?: boolean;
  /** Para quantity > 1: conteos por etapa (índice → doneCount). */
  conteos?: Record<number, number>;
  /** Días atrás de la última actividad. */
  ultimaHace: number;
  /** Días atrás en que empezó la etapa en curso (por defecto = ultimaHace). */
  enCursoDesdeHace?: number;
};

type SpecItem = Omit<Item, 'projectId' | 'campos' | 'quantity' | 'peso' | 'alias'> &
  Partial<Pick<Item, 'campos' | 'quantity' | 'peso' | 'alias'>> & { progreso: SpecProgreso };

type SpecProyecto = Omit<Project, 'fechaEntrega' | 'creadoEn' | 'campos'> & {
  campos?: Project['campos'];
  entregaEnDias: number;
  creadoHaceDias: number;
  items: SpecItem[];
};

const PROYECTOS: SpecProyecto[] = [
  // ── Carpintería El Roble ──
  {
    id: 'pr-014',
    workspaceId: 'ws-roble',
    codigo: '#014',
    nombre: 'Cocina Ramírez',
    alias: ['cocina', 'ramirez', 'ramírez', 'cocina ramirez'],
    cliente: 'Familia Ramírez',
    entregaEnDias: 14,
    creadoHaceDias: 12,
    campos: { total: 85000, anticipo: 40000, pagado: 40000, gastoMaterial: 22000 },
    items: [
      { id: 'it-alacena', nombre: 'Alacena superior', alias: ['alacena', 'alacenas'], responsableId: 'p-juan', progreso: { hechas: 7, enCurso: true, ultimaHace: 4 } },
      { id: 'it-gabinete', nombre: 'Gabinete del fregadero', alias: ['gabinete', 'fregadero', 'mueble del fregadero'], responsableId: 'p-juan', progreso: { hechas: 6, enCurso: true, ultimaHace: 4.2 } },
      { id: 'it-isla', nombre: 'Isla', alias: ['isla', 'isla de cocina'], peso: 2, responsableId: 'p-juan', progreso: { hechas: 0, ultimaHace: 12 } },
    ],
  },
  {
    id: 'pr-015',
    workspaceId: 'ws-roble',
    codigo: '#015',
    nombre: 'Closet López',
    alias: ['closet', 'clóset', 'lopez', 'lópez', 'closet lopez'],
    cliente: 'Sra. López',
    entregaEnDias: 3,
    creadoHaceDias: 25,
    campos: { total: 32000, anticipo: 15000, pagado: 15000, gastoMaterial: 9000 },
    items: [
      { id: 'it-closet', nombre: 'Closet de recámara', alias: ['closet', 'clóset', 'closet de recamara'], responsableId: 'p-juan', progreso: { hechas: 6, enCurso: true, ultimaHace: 1 } },
    ],
  },
  {
    id: 'pr-016',
    workspaceId: 'ws-roble',
    codigo: '#016',
    nombre: 'Puerta principal Soto',
    alias: ['puerta', 'soto', 'puerta soto', 'puerta principal'],
    cliente: 'Ing. Soto',
    entregaEnDias: 10,
    creadoHaceDias: 10,
    campos: { total: 18000, anticipo: 9000, pagado: 9000, gastoMaterial: 6000 },
    items: [
      { id: 'it-puerta', nombre: 'Puerta principal', alias: ['puerta', 'puerta principal'], responsableId: 'p-pedro', progreso: { hechas: 8, enCurso: true, ultimaHace: 1 } },
    ],
  },
  {
    id: 'pr-017',
    workspaceId: 'ws-roble',
    codigo: '#017',
    nombre: 'Mesa Herrera',
    alias: ['mesa', 'herrera', 'mesa herrera'],
    cliente: 'Lic. Herrera',
    entregaEnDias: 25,
    creadoHaceDias: 5,
    campos: { total: 26000, anticipo: 0, pagado: 0, gastoMaterial: 0 },
    items: [
      { id: 'it-mesa', nombre: 'Mesa de comedor', alias: ['mesa', 'mesa de comedor'], responsableId: 'p-luis', progreso: { hechas: 3, ultimaHace: 1 } },
    ],
  },
  {
    id: 'pr-018',
    workspaceId: 'ws-roble',
    codigo: '#018',
    nombre: '12 sillas comedor',
    alias: ['sillas', 'silla', 'sillas de comedor', 'torres'],
    cliente: 'Familia Torres',
    entregaEnDias: 12,
    creadoHaceDias: 15,
    campos: { total: 36000, anticipo: 18000, pagado: 18000, gastoMaterial: 11000 },
    items: [
      {
        id: 'it-sillas',
        nombre: 'Sillas de comedor',
        alias: ['sillas', 'silla'],
        quantity: 12,
        responsableId: 'p-pedro',
        progreso: { hechas: 6, conteos: { 6: 8, 7: 4 }, ultimaHace: 0.2, enCursoDesdeHace: 3 },
      },
    ],
  },

  // ── Equipo Dev Campus ──
  {
    id: 'pr-pagos',
    workspaceId: 'ws-dev',
    codigo: 'EP-12',
    nombre: 'Pagos en línea',
    alias: ['pagos', 'pagos en linea', 'pago'],
    entregaEnDias: 18,
    creadoHaceDias: 10,
    items: [
      {
        id: 'it-pasarela',
        nombre: 'Integrar pasarela',
        alias: ['pasarela', 'pasarela de pagos'],
        responsableId: 'p-diego',
        campos: { puntos: 8, rama: 'feature/pasarela-pagos', issue: 123, pr: 45 },
        progreso: { hechas: 2, enCurso: true, ultimaHace: 4 },
      },
      {
        id: 'it-checkout',
        nombre: 'Pantalla de checkout',
        alias: ['checkout', 'pantalla de pago'],
        responsableId: 'p-ana',
        campos: { puntos: 5, rama: 'feature/checkout', issue: 124 },
        progreso: { hechas: 1, enCurso: true, ultimaHace: 1, enCursoDesdeHace: 3 },
      },
      {
        id: 'it-pruebas-pago',
        nombre: 'Pruebas de pago',
        alias: ['pruebas de pago', 'tests de pago'],
        responsableId: 'p-luis',
        campos: { puntos: 3, issue: 125 },
        progreso: { hechas: 0, enCurso: true, ultimaHace: 10 },
      },
    ],
  },
  {
    id: 'pr-login',
    workspaceId: 'ws-dev',
    codigo: 'EP-10',
    nombre: 'Login y registro',
    alias: ['login', 'registro', 'login y registro', 'autenticacion'],
    entregaEnDias: 5,
    creadoHaceDias: 14,
    items: [
      { id: 'it-login', nombre: 'Formulario de login', alias: ['login', 'formulario de login', 'inicio de sesion'], responsableId: 'p-diego', campos: { puntos: 3, rama: 'feature/login', issue: 110 }, progreso: { hechas: 3, enCurso: true, ultimaHace: 0.5 } },
      { id: 'it-registro', nombre: 'Registro de usuarios', alias: ['registro', 'alta de usuarios'], responsableId: 'p-ana', campos: { puntos: 5, rama: 'feature/registro', issue: 111 }, progreso: { hechas: 5, ultimaHace: 2 } },
      { id: 'it-recuperar', nombre: 'Recuperar contraseña', alias: ['recuperar contraseña', 'contraseña', 'password'], responsableId: 'p-diego', campos: { puntos: 2, rama: 'feature/recuperar-password', issue: 112 }, progreso: { hechas: 5, ultimaHace: 1 } },
    ],
  },
  {
    id: 'pr-admin',
    workspaceId: 'ws-dev',
    codigo: 'EP-11',
    nombre: 'Panel de administración',
    alias: ['panel', 'admin', 'panel de administracion', 'administracion'],
    entregaEnDias: 2,
    creadoHaceDias: 20,
    items: [
      { id: 'it-panel-usuarios', nombre: 'Panel de usuarios', alias: ['panel de usuarios', 'usuarios'], responsableId: 'p-diego', campos: { puntos: 5, rama: 'feature/panel-usuarios', issue: 130 }, progreso: { hechas: 1, enCurso: true, ultimaHace: 2 } },
      { id: 'it-reportes', nombre: 'Reportes', alias: ['reportes', 'reporte'], responsableId: 'p-luis', campos: { puntos: 8, issue: 131 }, progreso: { hechas: 0, enCurso: true, ultimaHace: 2.5 } },
      { id: 'it-permisos', nombre: 'Permisos y roles', alias: ['permisos', 'roles'], responsableId: 'p-ana', campos: { puntos: 5, rama: 'feature/permisos', issue: 132 }, progreso: { hechas: 1, enCurso: true, ultimaHace: 1.5 } },
    ],
  },

  // ── Equipo de proyecto escolar ──
  {
    id: 'pr-huertos',
    workspaceId: 'ws-escuela',
    codigo: '#B1',
    nombre: 'Huertos urbanos (Biología)',
    alias: ['huertos', 'biologia', 'proyecto final', 'huertos urbanos'],
    entregaEnDias: 6,
    creadoHaceDias: 10,
    campos: { calificacion: 0 },
    items: [
      { id: 'it-marco', nombre: 'Marco teórico', alias: ['marco teorico', 'marco'], responsableId: 'p-valeria', progreso: { hechas: 1, enCurso: true, ultimaHace: 1 } },
      { id: 'it-encuesta', nombre: 'Encuesta a vecinos', alias: ['encuesta'], responsableId: 'p-mateo', progreso: { hechas: 2, enCurso: true, ultimaHace: 0.5 } },
      { id: 'it-presentacion', nombre: 'Presentación', alias: ['presentacion', 'diapositivas'], responsableId: 'p-camila', progreso: { hechas: 0, enCurso: true, ultimaHace: 1.5 } },
      { id: 'it-biblio', nombre: 'Bibliografía', alias: ['bibliografia', 'referencias'], responsableId: 'p-mateo', progreso: { hechas: 4, ultimaHace: 3 } },
    ],
  },
];

/* ───────────── Construcción del seed ───────────── */

function iso(now: Date, diasAtras: number): string {
  return sumarDias(now, -diasAtras).toISOString();
}

function filasProgreso(item: Item, etapas: string[], spec: SpecProgreso, creadoHace: number, now: Date): ItemProgress[] {
  const filas: ItemProgress[] = [];
  const ultima = spec.ultimaHace;
  etapas.forEach((etapa, i) => {
    const conteo = spec.conteos?.[i];
    if (i < spec.hechas) {
      // Etapas terminadas repartidas entre la creación y la última actividad.
      const hace = ultima + ((creadoHace - ultima) * (spec.hechas - 1 - i)) / Math.max(spec.hechas, 1);
      const cuando = iso(now, conteo === undefined ? hace : ultima);
      filas.push({ itemId: item.id, etapa, status: 'done', doneCount: item.quantity, startedAt: cuando, completedAt: cuando, updatedAt: cuando });
    } else if (conteo !== undefined) {
      filas.push({
        itemId: item.id,
        etapa,
        status: conteo >= item.quantity ? 'done' : conteo > 0 ? 'in_progress' : 'pending',
        doneCount: conteo,
        startedAt: iso(now, spec.enCursoDesdeHace ?? ultima),
        updatedAt: iso(now, ultima),
      });
    } else if (i === spec.hechas && spec.enCurso) {
      filas.push({
        itemId: item.id,
        etapa,
        status: 'in_progress',
        doneCount: 0,
        startedAt: iso(now, spec.enCursoDesdeHace ?? ultima),
        updatedAt: iso(now, ultima),
      });
    }
  });
  return filas;
}

type EventoSeed = {
  haceDias: number;
  personId: string;
  channel: ChannelId;
  workspaceId: string;
  kind?: EventKind;
  text?: string;
  imageUrl?: string;
  audio?: string;
  itemId: string;
  projectId: string;
  stage: string | null;
  type: SiResult['type'];
  summary: string;
  respuesta?: string;
  meta?: Record<string, unknown>;
};

const EVENTOS: EventoSeed[] = [
  { haceDias: 6, personId: 'p-juan', channel: 'whatsapp', workspaceId: 'ws-roble', text: 'ya quedó cortada la alacena de los Ramírez', imageUrl: '/placeholders/alacena.svg', itemId: 'it-alacena', projectId: 'pr-014', stage: 'Corte', type: 'avance', summary: 'Juan terminó Corte en Alacena superior', respuesta: '✅ Registrado: Corte terminado en Alacena superior (Cocina Ramírez).' },
  { haceDias: 4.2, personId: 'p-juan', channel: 'whatsapp', workspaceId: 'ws-roble', audio: 'ya corté el gabinete del fregadero, mañana lo empiezo a armar', itemId: 'it-gabinete', projectId: 'pr-014', stage: 'Corte', type: 'avance', summary: 'Juan terminó Corte en Gabinete del fregadero', respuesta: '✅ Registrado: Corte terminado en Gabinete del fregadero.' },
  { haceDias: 4, personId: 'p-juan', channel: 'whatsapp', workspaceId: 'ws-roble', text: 'ya armé la alacena, mañana la lijo', itemId: 'it-alacena', projectId: 'pr-014', stage: 'Armado', type: 'avance', summary: 'Juan terminó Armado en Alacena superior', respuesta: '✅ Registrado: Armado terminado en Alacena superior.' },
  { haceDias: 3, personId: 'p-pedro', channel: 'discord', workspaceId: 'ws-roble', text: 'ya corté las 12 sillas', imageUrl: '/placeholders/sillas.svg', itemId: 'it-sillas', projectId: 'pr-018', stage: 'Corte', type: 'avance', summary: 'Pedro terminó Corte de 12 sillas', respuesta: '✅ Registrado: Corte 12/12 en Sillas de comedor.' },
  { haceDias: 1.5, personId: 'p-pedro', channel: 'discord', workspaceId: 'ws-roble', text: 'llevo 4 sillas lijadas', itemId: 'it-sillas', projectId: 'pr-018', stage: 'Lijado', type: 'avance', summary: 'Pedro: Lijado 4/12 en Sillas de comedor' },
  { haceDias: 1, personId: 'p-pedro', channel: 'discord', workspaceId: 'ws-roble', text: 'ya lijé la puerta de Soto, mañana barniz', imageUrl: '/placeholders/puerta.svg', itemId: 'it-puerta', projectId: 'pr-016', stage: 'Lijado', type: 'avance', summary: 'Pedro terminó Lijado en Puerta principal', respuesta: '✅ Registrado: Lijado terminado en Puerta principal (Puerta principal Soto).' },
  { haceDias: 1, personId: 'p-juan', channel: 'whatsapp', workspaceId: 'ws-roble', text: 'ya corté el closet de la señora López', imageUrl: '/placeholders/closet.svg', itemId: 'it-closet', projectId: 'pr-015', stage: 'Corte', type: 'avance', summary: 'Juan terminó Corte en Closet de recámara' },
  { haceDias: 1, personId: 'p-luis', channel: 'teams', workspaceId: 'ws-roble', text: 'el Lic. Herrera aprobó la cotización de la mesa', itemId: 'it-mesa', projectId: 'pr-017', stage: 'Cotización aprobada', type: 'avance', summary: 'Luis: cotización aprobada en Mesa de comedor' },
  { haceDias: 0.2, personId: 'p-pedro', channel: 'discord', workspaceId: 'ws-roble', text: 'van 8 sillas armadas', imageUrl: '/placeholders/sillas.svg', itemId: 'it-sillas', projectId: 'pr-018', stage: 'Armado', type: 'avance', summary: 'Pedro: Armado 8/12 en Sillas de comedor' },

  { haceDias: 4, personId: 'p-diego', channel: 'repo', workspaceId: 'ws-dev', kind: 'pull_request', text: 'PR #45 abierto: Integrar pasarela de pagos', itemId: 'it-pasarela', projectId: 'pr-pagos', stage: 'En revisión (PR)', type: 'avance', summary: 'Diego abrió el PR #45 de Integrar pasarela', meta: { accion: 'opened', numero: 45, rama: 'feature/pasarela-pagos' } },
  { haceDias: 3, personId: 'p-ana', channel: 'teams', workspaceId: 'ws-dev', text: 'empecé con la pantalla de checkout', itemId: 'it-checkout', projectId: 'pr-pagos', stage: 'En progreso', type: 'avance', summary: 'Ana empezó Pantalla de checkout' },
  { haceDias: 2, personId: 'p-diego', channel: 'discord', workspaceId: 'ws-dev', text: 'arranqué el panel de usuarios', itemId: 'it-panel-usuarios', projectId: 'pr-admin', stage: 'En progreso', type: 'avance', summary: 'Diego empezó Panel de usuarios' },
  { haceDias: 1, personId: 'p-ana', channel: 'repo', workspaceId: 'ws-dev', kind: 'commit', text: 'feat(checkout): formulario de tarjeta', itemId: 'it-checkout', projectId: 'pr-pagos', stage: 'En progreso', type: 'info', summary: 'Ana subió un commit a feature/checkout', meta: { rama: 'feature/checkout' } },
  { haceDias: 1, personId: 'p-diego', channel: 'repo', workspaceId: 'ws-dev', kind: 'pull_request', text: 'PR #41 fusionado: Recuperar contraseña', itemId: 'it-recuperar', projectId: 'pr-login', stage: 'Hecho', type: 'avance', summary: 'Diego fusionó el PR #41 de Recuperar contraseña', meta: { accion: 'closed', merged: true, numero: 41 } },
  { haceDias: 0.5, personId: 'p-diego', channel: 'discord', workspaceId: 'ws-dev', text: 'el login ya está en pruebas', imageUrl: '/placeholders/captura-pantalla.svg', itemId: 'it-login', projectId: 'pr-login', stage: 'Pruebas', type: 'avance', summary: 'Diego pasó Formulario de login a Pruebas' },

  { haceDias: 1, personId: 'p-valeria', channel: 'whatsapp', workspaceId: 'ws-escuela', text: 'ya investigué lo del marco teórico, empiezo el borrador', itemId: 'it-marco', projectId: 'pr-huertos', stage: 'Investigación', type: 'avance', summary: 'Valeria terminó Investigación en Marco teórico' },
  { haceDias: 0.5, personId: 'p-mateo', channel: 'discord', workspaceId: 'ws-escuela', text: 'ya escribí la encuesta, ¿alguien la revisa?', itemId: 'it-encuesta', projectId: 'pr-huertos', stage: 'Borrador', type: 'avance', summary: 'Mateo terminó Borrador en Encuesta a vecinos' },
];

function crearEventos(now: Date, people: Person[]): { events: StoredEvent[]; chat: ChatMessage[] } {
  const events: StoredEvent[] = [];
  const chat: ChatMessage[] = [];
  EVENTOS.forEach((e, i) => {
    const persona = people.find((p) => p.id === e.personId)!;
    const receivedAt = iso(now, e.haceDias);
    const id = `ev-seed-${i + 1}`;
    events.push({
      id,
      channel: e.channel,
      senderIdentity: persona.identidades[e.channel] ?? persona.id,
      workspaceId: e.workspaceId,
      kind: e.kind ?? 'mensaje',
      text: e.audio ? undefined : e.text,
      imageUrl: e.imageUrl,
      audioUrl: e.audio ? 'demo://audio' : undefined,
      transcripcion: e.audio,
      meta: e.meta,
      receivedAt,
      personId: e.personId,
      si: {
        projectId: e.projectId,
        itemId: e.itemId,
        stage: e.stage,
        type: e.type,
        urgency: 'normal',
        confidence: 0.9,
        summary: e.summary,
        motor: 'reglas',
      },
      estado: 'aplicado',
      aplicado: { itemId: e.itemId, cambios: [] },
      corregidoPorPm: false,
    });
    if (e.channel !== 'repo') {
      const canal = e.channel as ChatChannelId;
      chat.push({
        id: `ch-seed-${i + 1}`,
        personId: e.personId,
        channel: canal,
        direction: 'in',
        text: e.audio ? undefined : e.text,
        imageUrl: e.imageUrl,
        audioUrl: e.audio ? 'demo://audio' : undefined,
        transcripcion: e.audio,
        workspaceId: e.workspaceId,
        createdAt: receivedAt,
      });
      if (e.respuesta) {
        chat.push({
          id: `ch-seed-${i + 1}-r`,
          personId: e.personId,
          channel: canal,
          direction: 'out',
          text: e.respuesta,
          workspaceId: e.workspaceId,
          createdAt: iso(now, e.haceDias - 0.001),
        });
      }
    }
  });
  return { events, chat };
}

function crearNotificaciones(now: Date): { notifications: Notification[]; chat: ChatMessage[] } {
  const base: Omit<Notification, 'id'>[] = [
    {
      workspaceId: 'ws-roble',
      destinatarioId: 'p-martha',
      channel: 'whatsapp',
      nivel: 'instant',
      enviada: true,
      creadaEn: iso(now, 1),
      texto: '✅ Pedro terminó *Lijado* en Puerta principal (Orden #016 Puerta principal Soto).',
      imageUrl: '/placeholders/puerta.svg',
      projectId: 'pr-016',
      eventId: 'ev-seed-6',
      origenPersonId: 'p-pedro',
    },
    {
      workspaceId: 'ws-dev',
      destinatarioId: 'p-sofia',
      channel: 'teams',
      nivel: 'instant',
      enviada: true,
      creadaEn: iso(now, 0.5),
      texto: '✅ Diego pasó *Formulario de login* a Pruebas (Epic EP-10 Login y registro).',
      imageUrl: '/placeholders/captura-pantalla.svg',
      projectId: 'pr-login',
      eventId: 'ev-seed-15',
      origenPersonId: 'p-diego',
    },
  ];
  const notifications = base.map((n, i) => ({ ...n, id: `nt-seed-${i + 1}` }));
  const chat: ChatMessage[] = notifications.map((n) => ({
    id: `ch-${n.id}`,
    personId: n.destinatarioId,
    channel: n.channel,
    direction: 'out',
    text: n.texto,
    imageUrl: n.imageUrl,
    notificationId: n.id,
    workspaceId: n.workspaceId,
    createdAt: n.creadaEn,
  }));
  return { notifications, chat };
}

export function buildSeed(now: Date): Db {
  const projects: Project[] = [];
  const items: Item[] = [];
  const progress: ItemProgress[] = [];
  const progressLog: ProgressLog[] = [];

  for (const spec of PROYECTOS) {
    const ws = WORKSPACES.find((w) => w.id === spec.workspaceId)!;
    const tpl = resolveTemplate(ws);
    const { items: specItems, entregaEnDias, creadoHaceDias, ...resto } = spec;
    const project: Project = {
      ...resto,
      campos: spec.campos ?? {},
      fechaEntrega: sumarDias(now, entregaEnDias).toISOString(),
      creadoEn: iso(now, creadoHaceDias),
    };
    projects.push(project);

    for (const si of specItems) {
      const { progreso, ...datos } = si;
      const item: Item = { quantity: 1, peso: 1, alias: [], campos: {}, ...datos, projectId: project.id };
      items.push(item);
      progress.push(...filasProgreso(item, tpl.etapasDefault, progreso, creadoHaceDias, now));
    }

    // Historial de avance: 0 al crear, la mitad a medio camino y el valor actual en la última actividad.
    const vista = evaluarProyecto(project, items, tpl, progress, [], now);
    const ultima = vista.ultimaActividad ?? project.creadoEn;
    const medio = new Date((new Date(project.creadoEn).getTime() + new Date(ultima).getTime()) / 2).toISOString();
    progressLog.push(
      { projectId: project.id, at: project.creadoEn, avance: 0 },
      { projectId: project.id, at: medio, avance: vista.avance / 2 },
      { projectId: project.id, at: ultima, avance: vista.avance },
    );
  }

  const people = structuredClone(PEOPLE);
  const ev = crearEventos(now, people);
  const nt = crearNotificaciones(now);

  const db: Db = {
    version: SEED_VERSION,
    creadoEn: now.toISOString(),
    workspaces: structuredClone(WORKSPACES),
    people,
    projects,
    items,
    progress,
    events: ev.events,
    notifications: nt.notifications,
    chat: [...ev.chat, ...nt.chat].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    acciones: [],
    progressLog,
    alertasNotificadas: [],
  };
  sembrarAlertasConocidas(db, now);
  return db;
}
