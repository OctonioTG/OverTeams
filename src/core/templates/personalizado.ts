import type { WorkspaceTemplate } from '../types';

/** Punto de partida editable desde la pantalla de Configuración. */
export const personalizado: WorkspaceTemplate = {
  id: 'personalizado',
  nombre: 'Personalizado',
  descripcion: 'Define tu propio vocabulario, etapas y alertas.',
  vocabulario: {
    proyecto: 'Proyecto',
    proyectos: 'Proyectos',
    generoProyecto: 'm',
    elemento: 'Elemento',
    elementos: 'Elementos',
    generoElemento: 'm',
    integrante: 'Integrante',
    integrantes: 'Integrantes',
  },
  etapasDefault: ['Por hacer', 'En curso', 'Revisión', 'Terminado'],
  aliasEtapas: {},
  camposExtra: [],
  fuentes: [
    { channel: 'whatsapp', etiqueta: 'WhatsApp' },
    { channel: 'discord', etiqueta: 'Discord' },
    { channel: 'teams', etiqueta: 'Teams' },
  ],
  reglasAlerta: [{ id: 'detenido', tipo: 'detenido', dias: 3, etiqueta: 'Detenido' }],
  metrica: { tipo: 'elementos_en_etapa', etiqueta: 'En revisión', etapa: 'Revisión' },
  consultasPm: ['¿qué está atrasado?', '¿qué se entrega esta semana?', '¿quién está bloqueado?'],
  mensajesRapidos: [],
};
