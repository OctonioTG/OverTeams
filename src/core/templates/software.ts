import type { WorkspaceTemplate } from '../types';

export const software: WorkspaceTemplate = {
  id: 'software',
  nombre: 'Equipo de software',
  descripcion: 'Equipos de desarrollo que trabajan con tareas, ramas y pull requests.',
  vocabulario: {
    proyecto: 'Epic',
    proyectos: 'Epics',
    generoProyecto: 'f',
    elemento: 'Tarea',
    elementos: 'Tareas',
    generoElemento: 'f',
    integrante: 'Desarrollador',
    integrantes: 'Desarrolladores',
  },
  etapasDefault: ['Backlog', 'En progreso', 'En revisión (PR)', 'Pruebas', 'Hecho'],
  aliasEtapas: {
    Backlog: { completar: [] },
    'En progreso': { completar: [], iniciar: ['empece', 'arranque', 'estoy con', 'trabajando en', 'ya empece'] },
    'En revisión (PR)': {
      completar: ['aprobaron el pr', 'ya revisaron'],
      iniciar: ['subi el pr', 'abri el pr', 'pr', 'pull request', 'a revision', 'en revision'],
    },
    Pruebas: { completar: ['pasaron las pruebas', 'pase las pruebas', 'pruebas ok'], iniciar: ['probando', 'en pruebas', 'a pruebas'] },
    Hecho: { completar: ['fusionado', 'fusione', 'desplegado', 'en produccion', 'ya quedo en produccion', 'hice merge'] },
  },
  camposExtra: [
    { key: 'puntos', label: 'Puntos de historia', tipo: 'numero', nivel: 'elemento' },
    { key: 'rama', label: 'Rama', tipo: 'texto', nivel: 'elemento' },
    { key: 'issue', label: 'Issue', tipo: 'numero', nivel: 'elemento' },
    { key: 'pr', label: 'PR', tipo: 'numero', nivel: 'elemento' },
  ],
  fuentes: [
    { channel: 'discord', etiqueta: 'Discord' },
    { channel: 'teams', etiqueta: 'Teams' },
    { channel: 'whatsapp', etiqueta: 'WhatsApp' },
    { channel: 'repo', etiqueta: 'Repositorio' },
  ],
  reglasAlerta: [
    { id: 'detenido', tipo: 'detenido', dias: 4, etiqueta: 'Detenido' },
    {
      id: 'pr_estancado',
      tipo: 'etapa_estancada',
      etapa: 'En revisión (PR)',
      dias: 3,
      estado: 'pr_estancado',
      etiqueta: 'PR estancado',
    },
  ],
  reglasRepo: {
    commit: { etapa: 'En progreso', accion: 'iniciar' },
    pr_abierto: { etapa: 'En revisión (PR)', accion: 'iniciar' },
    pr_fusionado: { etapa: 'Hecho', accion: 'completar' },
  },
  etapaFinalAutomatica: true,
  metrica: { tipo: 'elementos_en_etapa', etiqueta: 'PRs abiertos', etapa: 'En revisión (PR)' },
  consultasPm: ['¿cómo va la epic de pagos?', '¿qué se entrega esta semana?', '¿qué hizo Diego hoy?', '¿qué está atrasado?', '¿quién está bloqueado?', 'pásale los reportes a Ana', 'cambia la entrega del panel al 10 de diciembre'],
  mensajesRapidos: [
    { etiqueta: 'Ana: bloqueada checkout', texto: 'estoy bloqueada con el checkout, no responde la API de pagos', personaId: 'p-ana', channel: 'teams' },
    { etiqueta: 'Diego: terminé el login', texto: 'terminé el formulario de login', personaId: 'p-diego', channel: 'discord' },
    { etiqueta: 'Diego: subí el PR', texto: 'subí el PR del panel de usuarios', personaId: 'p-diego', channel: 'discord' },
    { etiqueta: 'Luis: duda reportes', texto: 'duda: ¿los reportes del panel se exportan en PDF o Excel?', personaId: 'p-luis', channel: 'whatsapp' },
    { etiqueta: 'Ana: captura', imagen: 'captura-pantalla.svg', personaId: 'p-ana', channel: 'teams' },
  ],
};
