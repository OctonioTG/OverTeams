import type { WorkspaceTemplate } from '../types';

export const escolar: WorkspaceTemplate = {
  id: 'escolar',
  nombre: 'Equipo escolar',
  descripcion: 'Equipos de alumnos que entregan trabajos por partes.',
  vocabulario: {
    proyecto: 'Trabajo',
    proyectos: 'Trabajos',
    generoProyecto: 'm',
    elemento: 'Entregable',
    elementos: 'Entregables',
    generoElemento: 'm',
    integrante: 'Compañero',
    integrantes: 'Compañeros',
  },
  etapasDefault: ['Investigación', 'Borrador', 'Revisión', 'Entrega'],
  aliasEtapas: {
    Investigación: { completar: ['investigue', 'ya investigue', 'tengo las fuentes'], iniciar: ['investigando'] },
    Borrador: { completar: ['termine el borrador', 'quedo el borrador', 'escribi'], iniciar: ['escribiendo', 'redactando'] },
    Revisión: { completar: ['ya lo revise', 'revise', 'corregi'], iniciar: ['revisando', 'corrigiendo'] },
    Entrega: { completar: ['entregue', 'lo subi', 'ya lo entregue', 'entregado'] },
  },
  camposExtra: [{ key: 'calificacion', label: 'Calificación', tipo: 'numero', nivel: 'proyecto' }],
  fuentes: [
    { channel: 'whatsapp', etiqueta: 'WhatsApp' },
    { channel: 'discord', etiqueta: 'Discord' },
  ],
  reglasAlerta: [{ id: 'detenido', tipo: 'detenido', dias: 2, etiqueta: 'Detenido' }],
  metrica: { tipo: 'elementos_en_etapa', etiqueta: 'En revisión', etapa: 'Revisión' },
  consultasPm: ['¿cómo va el trabajo de huertos?', '¿qué hizo Mateo hoy?', '¿qué está atrasado?', 'pásale la presentación a Valeria'],
  mensajesRapidos: [
    { etiqueta: 'Valeria: borrador', texto: 'ya terminé el borrador del marco teórico', personaId: 'p-valeria', channel: 'whatsapp' },
    { etiqueta: 'Mateo: duda', texto: 'duda: ¿la presentación lleva bibliografía?', personaId: 'p-mateo', channel: 'discord' },
  ],
};
