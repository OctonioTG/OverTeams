import { describe, expect, it } from 'vitest';
import { MockSiInterpreter } from '@/core/si/mockSiInterpreter';
import { contexto, dbDePrueba } from './helpers';

const si = new MockSiInterpreter();
const msg = (text?: string, imageUrl?: string) => ({ channel: 'whatsapp' as const, kind: 'mensaje' as const, text, imageUrl });

describe('SI con reglas · carpintería', () => {
  const db = dbDePrueba();
  const juan = contexto(db, 'ws-roble', 'p-juan');
  const pedro = contexto(db, 'ws-roble', 'p-pedro');

  it('"ya lijé la alacena de los Ramírez" → avance en Lijado de la alacena', async () => {
    const r = await si.interpret(msg('ya lijé la alacena de los Ramírez'), juan);
    expect(r).toMatchObject({ itemId: 'it-alacena', projectId: 'pr-014', stage: 'Lijado', stageAction: 'completar', type: 'avance' });
    expect(r.confidence).toBeGreaterThan(0.8);
  });

  it('"me faltan las bisagras del closet" → problema urgente del closet', async () => {
    const r = await si.interpret(msg('me faltan las bisagras del closet'), juan);
    expect(r).toMatchObject({ itemId: 'it-closet', type: 'problema', urgency: 'alta' });
  });

  it('"ya armé otras 3 sillas" → Armado +3', async () => {
    const r = await si.interpret(msg('ya armé otras 3 sillas'), pedro);
    expect(r).toMatchObject({ itemId: 'it-sillas', stage: 'Armado', quantityDelta: 3 });
  });

  it('"van 10 sillas armadas" usa cantidad absoluta', async () => {
    const r = await si.interpret(msg('van 10 sillas armadas'), pedro);
    expect(r.quantityDelta).toBe(2);
  });

  it('una foto sin texto de alguien con varios muebles tiene baja confianza y candidatos', async () => {
    const r = await si.interpret(msg(undefined, '/placeholders/foto-taller.svg'), juan);
    expect(r.confidence).toBeLessThan(0.6);
    expect(r.candidatos!.projectIds.sort()).toEqual(['pr-014', 'pr-015']);
  });

  it('si el integrante solo tiene un mueble, lo asigna directo', async () => {
    const luis = contexto(db, 'ws-roble', 'p-luis');
    const r = await si.interpret(msg('ya quedó'), luis);
    expect(r.itemId).toBe('it-mesa');
    expect(r.confidence).toBeGreaterThanOrEqual(0.6);
  });

  it('detecta dudas', async () => {
    const r = await si.interpret(msg('tengo duda con las medidas de la mesa Herrera'), contexto(db, 'ws-roble', 'p-luis'));
    expect(r).toMatchObject({ type: 'duda', itemId: 'it-mesa' });
  });
});

describe('SI con reglas · software', () => {
  const db = dbDePrueba();

  it('"estoy bloqueada con el checkout" → problema en Pantalla de checkout', async () => {
    const r = await si.interpret(msg('estoy bloqueada con el checkout'), contexto(db, 'ws-dev', 'p-ana'));
    expect(r).toMatchObject({ itemId: 'it-checkout', type: 'problema', urgency: 'alta' });
  });

  it('"terminé el formulario de login" → completa la etapa actual', async () => {
    const r = await si.interpret(msg('terminé el formulario de login'), contexto(db, 'ws-dev', 'p-diego'));
    expect(r).toMatchObject({ itemId: 'it-login', type: 'avance', stage: 'Pruebas', stageAction: 'completar' });
  });

  it('"subí el PR del panel de usuarios" → inicia En revisión (PR)', async () => {
    const r = await si.interpret(msg('subí el PR del panel de usuarios'), contexto(db, 'ws-dev', 'p-diego'));
    expect(r).toMatchObject({ itemId: 'it-panel-usuarios', stage: 'En revisión (PR)', stageAction: 'iniciar' });
  });

  it('solo reconoce elementos del espacio de trabajo activo', async () => {
    const r = await si.interpret(msg('ya lijé la alacena'), contexto(db, 'ws-dev', 'p-diego'));
    expect(r.itemId).not.toBe('it-alacena');
  });
});
