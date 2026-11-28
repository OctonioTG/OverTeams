import { describe, expect, it } from 'vitest';
import { completarEtapa } from '@/core/etapas';
import { getTemplate } from '@/core/templates';
import { armarDb, calcularCambios, COLECCIONES, hayCambios } from '@/data/colecciones';
import { AHORA, dbDePrueba } from './helpers';

describe('cambios para MongoDB', () => {
  it('sin modificaciones no hay nada que escribir', () => {
    const db = dbDePrueba();
    expect(hayCambios(calcularCambios(structuredClone(db), db))).toBe(false);
  });

  it('solo escribe los documentos que cambiaron', () => {
    const db = dbDePrueba();
    const antes = structuredClone(db);
    completarEtapa(db, db.items.find((i) => i.id === 'it-alacena')!, 'Lijado', getTemplate('carpinteria'), AHORA);
    db.items.find((i) => i.id === 'it-isla')!.responsableId = 'p-pedro';
    const c = calcularCambios(antes, db);
    const progreso = c.colecciones.find((x) => x.coleccion === 'progreso')!;
    expect(progreso.upserts.map((u) => u._id).sort()).toEqual(['it-alacena|Barniz/pintura', 'it-alacena|Lijado']);
    expect(c.colecciones.find((x) => x.coleccion === 'elementos')!.upserts.map((u) => u._id)).toEqual(['it-isla']);
    expect(c.colecciones.map((x) => x.coleccion).sort()).toEqual(['elementos', 'progreso']);
    expect(c.meta).toBeNull();
  });

  it('detecta borrados y cambios en los datos generales', () => {
    const db = dbDePrueba();
    const antes = structuredClone(db);
    db.acciones.push({ id: 'ac-1', tipo: 'cambiar_fecha', workspaceId: 'ws-roble', projectId: 'pr-015', fecha: AHORA.toISOString(), pmId: 'p-martha' });
    const conAccion = structuredClone(db);
    db.acciones = [];
    db.alertasNotificadas = [];
    expect(calcularCambios(antes, conAccion).colecciones[0].upserts[0]._id).toBe('ac-1');
    expect(calcularCambios(conAccion, db).colecciones[0].borrados).toEqual(['ac-1']);
    expect(calcularCambios(antes, db).meta?.alertasNotificadas).toEqual([]);
  });

  it('armar la base desde documentos de Mongo devuelve lo mismo que se guardó', () => {
    const db = dbDePrueba();
    const docs = Object.fromEntries(COLECCIONES.map((d) => [d.coleccion, (db[d.lista] as object[]).map((x) => ({ _id: d.clave(x as never), ...x }))]));
    const meta = { version: db.version, creadoEn: db.creadoEn, alertasNotificadas: db.alertasNotificadas };
    expect(armarDb(meta, docs, 0)).toEqual(db);
  });

  it('una base vacía se arma con listas vacías', () => {
    const vacia = armarDb(null, {}, 4);
    expect(vacia.workspaces).toEqual([]);
    expect(vacia.version).toBe(4);
  });
});
