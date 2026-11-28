/** Formato y lectura de fechas en español (México). */
import { normalizar } from './text';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = MESES.map((m) => m.slice(0, 3));

/** "12 dic" */
export function fechaCorta(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

/** "jueves 12 de diciembre" */
export function fechaLarga(iso: string | Date): string {
  return new Date(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** "hace 3 h", "hace 2 días" */
export function hace(iso: string, now = new Date()): string {
  const min = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
}

/**
 * Lee fechas como "5 de diciembre", "15 dic", "5/12", "mañana", "en 3 días".
 * Si la fecha ya pasó hace más de un mes, se asume el año siguiente.
 */
export function parsearFecha(texto: string, now: Date): Date | null {
  const t = normalizar(texto);
  const fijar = (dia: number, mes: number) => {
    const d = new Date(now.getFullYear(), mes, dia, 18, 0, 0);
    if (d.getTime() < now.getTime() - 30 * 864e5) d.setFullYear(d.getFullYear() + 1);
    return d;
  };
  if (/\bpasado manana\b/.test(t)) return new Date(now.getTime() + 2 * 864e5);
  if (/\bmanana\b/.test(t)) return new Date(now.getTime() + 864e5);
  const enDias = t.match(/\ben (\d+) dias?\b/);
  if (enDias) return new Date(now.getTime() + Number(enDias[1]) * 864e5);
  const conMes = t.match(/\b(\d{1,2})(?: de)? ([a-z]{3,10})\b/);
  if (conMes) {
    const palabra = conMes[2];
    const mes = MESES.findIndex((m) => m.startsWith(palabra) || palabra.startsWith(m.slice(0, 3)) && m.startsWith(palabra.slice(0, 3)) && palabra.length <= m.length);
    if (mes >= 0) return fijar(Number(conMes[1]), mes);
  }
  const barra = t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (barra) return fijar(Number(barra[1]), Number(barra[2]) - 1);
  return null;
}
