import type { WorkspaceTemplate } from '../types';

export const construccion: WorkspaceTemplate = {
  id: 'construccion',
  nombre: 'Construcción',
  descripcion: 'Constructoras y contratistas que avanzan por partidas de obra.',
  vocabulario: {
    proyecto: 'Obra',
    proyectos: 'Obras',
    generoProyecto: 'f',
    elemento: 'Partida',
    elementos: 'Partidas',
    generoElemento: 'f',
    integrante: 'Cuadrilla',
    integrantes: 'Cuadrillas',
  },
  etapasDefault: ['Cimentación', 'Estructura', 'Instalaciones', 'Acabados', 'Entrega'],
  aliasEtapas: {
    Cimentación: { completar: ['colamos', 'termine la cimentacion', 'quedo la cimentacion'], iniciar: ['excavando', 'cimentando'] },
    Estructura: { completar: ['quedo la estructura', 'levantamos', 'colamos la losa'], iniciar: ['armando estructura', 'levantando'] },
    Instalaciones: { completar: ['quedaron las instalaciones', 'cableamos', 'quedo la plomeria'], iniciar: ['cableando', 'instalando'] },
    Acabados: { completar: ['quedaron los acabados', 'pintamos', 'aplanamos'], iniciar: ['pintando', 'aplanando'] },
    Entrega: { completar: ['entregamos', 'entregada', 'entregado'] },
  },
  camposExtra: [
    { key: 'presupuesto', label: 'Presupuesto', tipo: 'moneda', nivel: 'proyecto' },
    { key: 'ejercido', label: 'Ejercido', tipo: 'moneda', nivel: 'proyecto' },
  ],
  fuentes: [
    { channel: 'whatsapp', etiqueta: 'WhatsApp' },
    { channel: 'email', etiqueta: 'Correo' },
  ],
  reglasAlerta: [{ id: 'detenido', tipo: 'detenido', dias: 3, etiqueta: 'Detenido' }],
  metrica: { tipo: 'diferencia_campos', etiqueta: 'Presupuesto disponible', campoA: 'presupuesto', campoB: 'ejercido', formato: 'moneda' },
  consultasPm: ['¿qué está atrasado?', '¿qué se entrega esta semana?'],
  mensajesRapidos: [],
};
