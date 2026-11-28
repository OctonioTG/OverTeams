import { beforeEach, describe, expect, it } from 'vitest';
import { atenderPm, botonPm } from '@/core/pmChat';
import type { Db } from '@/core/types';
import { AHORA, dbDePrueba, ultimoChat } from './helpers';

let db: Db;
beforeEach(() => {
  db = dbDePrueba();
});

const martha = (t: string) => atenderPm(db, 'p-martha', t, {}, AHORA);
const sofia = (t: string) => atenderPm(db, 'p-sofia', t, {}, AHORA);

describe('chat del PM', () => {
  it('"¿cómo va la cocina Ramírez?" resume avance, etapas y fechas', async () => {
    const r = await martha('¿cómo va la cocina Ramírez?');
    expect(r.text).toContain('Orden #014 Cocina Ramírez');
    expect(r.text).toContain('30%');
    expect(r.text).toContain('Detenido');
    expect(r.text).toContain('Alacena superior: Lijado');
    expect(r.text).toContain('Entrega:');
    expect(ultimoChat(db, 'p-martha')).toMatchObject({ channel: 'whatsapp', direction: 'out' });
  });

  it('"¿cómo va la epic de pagos?" usa el vocabulario de software y deduce el espacio', async () => {
    const r = await sofia('¿cómo va la epic de pagos?');
    expect(r.workspaceId).toBe('ws-dev');
    expect(r.text).toContain('Epic EP-12 Pagos en línea');
    expect(r.text).toContain('Integrar pasarela: En revisión (PR)');
    expect(ultimoChat(db, 'p-sofia')?.channel).toBe('teams');
  });

  it('si el PM maneja varios espacios y la pregunta es general, pregunta de cuál', async () => {
    const r = await sofia('¿qué está atrasado?');
    expect(r.text).toBe('¿De qué espacio de trabajo hablas?');
    expect(r.botones!.map((b) => b.label)).toEqual(['Equipo Dev Campus', 'Equipo de proyecto escolar']);
    await botonPm(db, 'p-sofia', r.botones![0].payload, AHORA);
    expect(ultimoChat(db, 'p-sofia')!.text).toContain('Panel de administración');
  });

  it('responde entregas de la semana, actividad de una persona, fotos, atrasos y bloqueos', async () => {
    expect((await martha('¿qué se entrega esta semana?')).text).toContain('Closet López');
    expect((await martha('¿qué hizo Pedro hoy?')).text).toContain('Pedro');
    expect((await martha('mándame las fotos de la puerta Soto')).imagenes).toContain('/placeholders/puerta.svg');
    expect((await martha('¿qué está atrasado?')).text).toContain('Closet López');
    expect((await martha('¿quién está bloqueado?')).text).toContain('Nadie');
  });

  it('"pásale la isla a Pedro" pide confirmación y reasigna al confirmar', async () => {
    const r = await martha('pásale la isla a Pedro');
    expect(r.text).toBe('¿Reasigno *Isla* de Juan a Pedro?');
    await botonPm(db, 'p-martha', r.botones![0].payload, AHORA);
    expect(db.items.find((i) => i.id === 'it-isla')!.responsableId).toBe('p-pedro');
    expect(ultimoChat(db, 'p-pedro')!.text).toContain('te asignó Isla');
  });

  it('"cambia la entrega del closet al 5 de diciembre" cambia la fecha al confirmar', async () => {
    const r = await martha('cambia la entrega del closet al 5 de diciembre');
    expect(r.text).toContain('al 5 dic');
    await botonPm(db, 'p-martha', r.botones![0].payload, AHORA);
    const closet = db.projects.find((p) => p.id === 'pr-015')!;
    expect(new Date(closet.fechaEntrega).getDate()).toBe(5);
    expect(new Date(closet.fechaEntrega).getMonth()).toBe(11);
  });

  it('cancelar no cambia nada', async () => {
    const r = await martha('pásale la isla a Pedro');
    await botonPm(db, 'p-martha', r.botones![1].payload, AHORA);
    expect(db.items.find((i) => i.id === 'it-isla')!.responsableId).toBe('p-juan');
  });
});
