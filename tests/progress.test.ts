import { describe, expect, it } from 'vitest';
import { elegirEstado, evaluarProyecto } from '@/core/estado';
import { avanceEsperado, avanceItem, avanceProyecto, fechaEstimada, ritmoAvance, sumarDias } from '@/core/progress';
import { getTemplate } from '@/core/templates';
import type { Item, ItemProgress, Project } from '@/core/types';
import { AHORA, dbDePrueba } from './helpers';
import { vistasDeEspacio } from '@/core/vistas';

const etapas = ['A', 'B', 'C', 'D'];
const item = (over: Partial<Item> = {}): Item => ({ id: 'i1', projectId: 'p1', nombre: 'X', alias: [], peso: 1, responsableId: null, quantity: 1, campos: {}, ...over });
const f = (etapa: string, status: ItemProgress['status'], doneCount = 0): ItemProgress => ({ itemId: 'i1', etapa, status, doneCount });

describe('avance de un elemento', () => {
  it('cuenta etapas terminadas sobre el total', () => {
    expect(avanceItem(item(), etapas, [f('A', 'done'), f('B', 'done'), f('C', 'in_progress')])).toBe(0.5);
  });

  it('con quantity > 1 promedia doneCount/quantity por etapa', () => {
    const progreso = [f('A', 'done', 12), f('B', 'in_progress', 8), f('C', 'in_progress', 4)];
    // (1 + 8/12 + 4/12 + 0) / 4 = 0.5
    expect(avanceItem(item({ quantity: 12 }), etapas, progreso)).toBeCloseTo(0.5);
  });
});

describe('avance de un proyecto', () => {
  it('pondera por peso', () => {
    expect(avanceProyecto([{ peso: 1, avance: 1 }, { peso: 3, avance: 0 }])).toBe(0.25);
  });
  it('sin elementos es 0', () => {
    expect(avanceProyecto([])).toBe(0);
  });
});

describe('ritmo y fecha estimada', () => {
  it('proyecta según el ritmo reciente', () => {
    const logs = [{ projectId: 'p1', at: sumarDias(AHORA, -10).toISOString(), avance: 0 }];
    const ritmo = ritmoAvance(logs, 0.5, AHORA);
    expect(ritmo).toBeCloseTo(0.05);
    expect(fechaEstimada(0.5, ritmo, AHORA)!.toISOString()).toBe(sumarDias(AHORA, 10).toISOString());
  });
  it('sin ritmo no hay fecha estimada', () => {
    expect(fechaEstimada(0.3, 0, AHORA)).toBeNull();
  });
  it('avance esperado lineal entre creación y entrega', () => {
    const p = { creadoEn: sumarDias(AHORA, -5).toISOString(), fechaEntrega: sumarDias(AHORA, 5).toISOString() } as Project;
    expect(avanceEsperado(p, AHORA)).toBeCloseTo(0.5);
  });
});

describe('estado', () => {
  it('respeta la prioridad atrasado > detenido > plantilla > en riesgo', () => {
    const base = { avance: 0.4, esperado: 0.5, vencido: false, estimadaTarde: true, detenido: true, estadosPlantilla: ['sin_anticipo'] };
    expect(elegirEstado({ ...base, esperado: 0.9 })).toBe('atrasado');
    expect(elegirEstado(base)).toBe('detenido');
    expect(elegirEstado({ ...base, detenido: false })).toBe('sin_anticipo');
    expect(elegirEstado({ ...base, detenido: false, estadosPlantilla: [] })).toBe('en_riesgo');
    expect(elegirEstado({ ...base, detenido: false, estadosPlantilla: [], estimadaTarde: false })).toBe('a_tiempo');
    expect(elegirEstado({ ...base, avance: 1 })).toBe('terminado');
  });

  it('los datos de ejemplo producen los estados esperados', () => {
    const db = dbDePrueba();
    const estado = (ws: string) => Object.fromEntries(vistasDeEspacio(db, ws, AHORA).proyectos.map((p) => [p.project.nombre, p.estado]));
    expect(estado('ws-roble')).toEqual({
      'Cocina Ramírez': 'detenido',
      'Closet López': 'atrasado',
      'Puerta principal Soto': 'a_tiempo',
      'Mesa Herrera': 'sin_anticipo',
      '12 sillas comedor': 'a_tiempo',
    });
    const dev = estado('ws-dev');
    expect(dev['Pagos en línea']).toBe('pr_estancado');
    expect(dev['Login y registro']).toBe('a_tiempo');
    expect(dev['Panel de administración']).toBe('atrasado');
  });

  it('marca el PR estancado en la tarea, no solo en la epic', () => {
    const db = dbDePrueba();
    const tpl = getTemplate('software');
    const pagos = db.projects.find((p) => p.id === 'pr-pagos')!;
    const vista = evaluarProyecto(pagos, db.items, tpl, db.progress, db.progressLog, AHORA);
    const pasarela = vista.items.find((i) => i.item.id === 'it-pasarela')!;
    expect(pasarela.banderas.map((b) => b.estado)).toContain('pr_estancado');
  });
});
