import { beforeEach, describe, expect, it } from 'vitest';
import { crearEspacioPropio, guardarPersona, personaDeUsuario, quitarDeEspacio, unirseAEjemplos } from '@/core/cuentas';
import { puedeEjecutar } from '@/core/permisos';
import type { Db } from '@/core/types';
import { construirEstado } from '@/server/estado';
import { dbDePrueba } from './helpers';

let db: Db;
beforeEach(() => {
  db = dbDePrueba();
});

const usuario = (correo: string, id = 'user_1') => ({ clerkUserId: id, correos: [correo], nombre: 'Jass' });
const persona = (id: string) => db.people.find((p) => p.id === id)!;

describe('ligar cuentas de Clerk', () => {
  it('liga por correo la primera vez y después por id', () => {
    persona('p-martha').correo = 'martha@roble.mx';
    expect(personaDeUsuario(db, usuario('MARTHA@roble.mx'))?.id).toBe('p-martha');
    expect(persona('p-martha').clerkUserId).toBe('user_1');
    expect(personaDeUsuario(db, usuario('otro@correo.com'))?.id).toBe('p-martha');
  });

  it('sin persona con ese correo no da acceso', () => {
    expect(personaDeUsuario(db, usuario('nadie@correo.com'))).toBeNull();
  });

  it('un usuario nuevo puede crear su espacio y queda como PM', () => {
    const { persona: p, workspaceId } = crearEspacioPropio(db, usuario('nuevo@correo.com'), { nombre: 'Agencia Brillo', templateId: 'personalizado' });
    expect(p.membresias).toEqual([{ workspaceId, rol: 'pm' }]);
    const estado = construirEstado(db, null, new Date(), p);
    expect(estado.workspaces.map((w) => w.nombre)).toEqual(['Agencia Brillo']);
    expect(estado.yo).toBe(p.id);
  });

  it('con los datos de ejemplo puede entrar como PM a todos los espacios', () => {
    const p = unirseAEjemplos(db, usuario('demo@correo.com'));
    expect(p.membresias.map((m) => m.workspaceId).sort()).toEqual(['ws-dev', 'ws-escuela', 'ws-roble']);
  });
});

describe('personas del espacio', () => {
  it('agrega una persona nueva con sus cuentas ligadas', () => {
    const p = guardarPersona(db, { workspaceId: 'ws-roble', nombre: 'Rosa', correo: ' Rosa@Roble.mx ', rol: 'integrante', canal: 'whatsapp', identidades: { whatsapp: '+52 55 9999 0000', discord: '  ' } });
    expect(p).toMatchObject({ correo: 'rosa@roble.mx', identidades: { whatsapp: '+52 55 9999 0000' } });
    expect(p.membresias).toEqual([{ workspaceId: 'ws-roble', rol: 'integrante' }]);
  });

  it('si el correo ya existe, agrega la membresía a esa persona', () => {
    persona('p-luis').correo = 'luis@roble.mx';
    const p = guardarPersona(db, { workspaceId: 'ws-escuela', nombre: 'Luis', correo: 'luis@roble.mx', rol: 'integrante', canal: 'teams', identidades: {} });
    expect(p.id).toBe('p-luis');
    expect(p.membresias.map((m) => m.workspaceId)).toContain('ws-escuela');
  });

  it('quitar a alguien deja sus elementos sin responsable en ese espacio', () => {
    quitarDeEspacio(db, 'p-juan', 'ws-roble');
    expect(db.items.find((i) => i.id === 'it-isla')!.responsableId).toBeNull();
    expect(persona('p-juan').membresias).toEqual([]);
  });
});

describe('permisos', () => {
  it('un PM administra su espacio pero no otros', () => {
    expect(puedeEjecutar(db, persona('p-martha'), { tipo: 'mover_etapa', itemId: 'it-isla', etapa: 'Diseño' })).toBe(true);
    expect(puedeEjecutar(db, persona('p-martha'), { tipo: 'mover_etapa', itemId: 'it-login', etapa: 'Hecho' })).toBe(false);
  });

  it('un integrante no puede hacer cambios', () => {
    expect(puedeEjecutar(db, persona('p-juan'), { tipo: 'cambiar_fecha', projectId: 'pr-014', fecha: '2026-12-20' })).toBe(false);
  });

  it('no se puede reasignar a alguien de fuera del espacio ni corregir hacia otro espacio', () => {
    expect(puedeEjecutar(db, persona('p-martha'), { tipo: 'reasignar', itemId: 'it-isla', personId: 'p-diego' })).toBe(false);
    expect(puedeEjecutar(db, persona('p-martha'), { tipo: 'corregir_evento', eventId: 'ev-seed-1', itemId: 'it-login', etapa: null })).toBe(false);
  });

  it('un integrante solo ve su propia conversación', () => {
    const estado = construirEstado(db, 'ws-roble', new Date(), persona('p-juan'));
    expect(new Set(estado.chat.map((c) => c.personId))).toEqual(new Set(['p-juan']));
    expect(estado.todasLasPersonas.every((p) => !('clerkUserId' in p))).toBe(true);
  });
});
