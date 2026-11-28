/** Textos de interfaz y del bot construidos con el vocabulario de la plantilla activa. */
import type { Genero, Project, Vocabulario } from './types';

type Nivel = 'proyecto' | 'elemento';

function genero(v: Vocabulario, nivel: Nivel): Genero {
  return nivel === 'proyecto' ? v.generoProyecto : v.generoElemento;
}

export function articulo(v: Vocabulario, nivel: Nivel, plural = false): string {
  const f = genero(v, nivel) === 'f';
  if (plural) return f ? 'las' : 'los';
  return f ? 'la' : 'el';
}

/** "la Orden", "el Mueble", "la Epic"… */
export function conArticulo(v: Vocabulario, nivel: Nivel, plural = false): string {
  const palabra = plural ? (nivel === 'proyecto' ? v.proyectos : v.elementos) : v[nivel];
  return `${articulo(v, nivel, plural)} ${palabra}`;
}

/** "¿De qué orden es?" / "¿De qué epic es?" */
export function preguntaProyecto(v: Vocabulario): string {
  return `¿De qué ${v.proyecto.toLowerCase()} es?`;
}

/** "¿Qué mueble?" / "¿Qué tarea?" */
export function preguntaElemento(v: Vocabulario): string {
  return `¿Qué ${v.elemento.toLowerCase()}?`;
}

/** "Todos" / "Todas" según el género del elemento. */
export function todos(v: Vocabulario, nivel: Nivel = 'elemento'): string {
  return genero(v, nivel) === 'f' ? 'Todas' : 'Todos';
}

/** "Orden #014 Cocina Ramírez" */
export function nombreProyecto(v: Vocabulario, p: Pick<Project, 'codigo' | 'nombre'>): string {
  return `${v.proyecto} ${p.codigo} ${p.nombre}`;
}

/** "Órdenes activas", "Epics activas", "Trabajos activos". */
export function activos(v: Vocabulario): string {
  return `${v.proyectos} ${v.generoProyecto === 'f' ? 'activas' : 'activos'}`;
}

export function atrasados(v: Vocabulario): string {
  return v.generoProyecto === 'f' ? 'Atrasadas' : 'Atrasados';
}
