/** Conversión de respuestas de Claude (sin llamar a la API). */
import { describe, expect, it } from 'vitest';
import { contextoPm } from '@/core/pmChat';
import { aIntencion } from '@/core/si/claudePmAssistant';
import { aSiResult } from '@/core/si/claudeSiInterpreter';
import { getSiInterpreter } from '@/core/si';
import { AHORA, contexto, dbDePrueba } from './helpers';

const base = { projectId: '', itemId: '', stage: '', stageAction: 'completar' as const, quantityDelta: 0, type: 'avance' as const, urgency: 'normal' as const, confidence: 0.9, summary: 'x', candidateItemIds: [] };

describe('respuesta de Claude → SiResult', () => {
  const db = dbDePrueba();
  const ctx = contexto(db, 'ws-roble', 'p-pedro');

  it('toma el proyecto del elemento y respeta la cantidad', () => {
    const r = aSiResult({ ...base, itemId: 'it-sillas', projectId: 'pr-014', stage: 'Armado', quantityDelta: 3 }, ctx);
    expect(r).toMatchObject({ projectId: 'pr-018', itemId: 'it-sillas', stage: 'Armado', quantityDelta: 3, motor: 'claude' });
  });

  it('sin elemento baja la confianza y propone candidatos del remitente', () => {
    const r = aSiResult({ ...base, confidence: 0.9 }, ctx);
    expect(r.confidence).toBeLessThan(0.6);
    expect(r.candidatos!.itemIds.sort()).toEqual(['it-puerta', 'it-sillas']);
  });

  it('descarta etapas que no son del elemento', () => {
    const r = aSiResult({ ...base, itemId: 'it-puerta', stage: 'Pruebas' }, ctx);
    expect(r.stage).toBe('Barniz/pintura');
  });

  it('sin ANTHROPIC_API_KEY se usan las reglas locales', () => {
    expect(getSiInterpreter().nombre).toBe(process.env.ANTHROPIC_API_KEY ? 'claude' : 'reglas');
  });
});

describe('respuesta de Claude → intención del PM', () => {
  const db = dbDePrueba();
  const ctx = contextoPm(db, db.people.find((p) => p.id === 'p-martha')!, AHORA);
  const r = { workspaceId: 'ws-roble', projectId: '', itemId: '', personId: '', fecha: '', candidatosEspacio: [] };

  it('reasignar necesita elemento y persona', () => {
    expect(aIntencion({ ...r, tipo: 'reasignar', itemId: 'it-isla', personId: 'p-pedro' }, ctx)).toEqual({ tipo: 'reasignar', itemId: 'it-isla', personId: 'p-pedro' });
    expect(aIntencion({ ...r, tipo: 'reasignar', itemId: 'it-isla' }, ctx).tipo).toBe('ayuda');
  });

  it('cambiar fecha valida el formato', () => {
    const i = aIntencion({ ...r, tipo: 'cambiar_fecha', projectId: 'pr-015', fecha: '2026-12-05' }, ctx);
    expect(i).toMatchObject({ tipo: 'cambiar_fecha', projectId: 'pr-015' });
    expect(aIntencion({ ...r, tipo: 'cambiar_fecha', projectId: 'pr-015', fecha: 'el viernes' }, ctx).tipo).toBe('ayuda');
  });

  it('el estado de un elemento se responde con su proyecto', () => {
    expect(aIntencion({ ...r, tipo: 'estado_proyecto', itemId: 'it-isla' }, ctx)).toEqual({ tipo: 'estado_proyecto', projectId: 'pr-014', itemId: 'it-isla' });
  });
});
