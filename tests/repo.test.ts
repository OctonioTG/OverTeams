import { describe, expect, it } from 'vitest';
import { repoAdapter, type RepoRaw } from '@/channels/repo';
import { mapearEventoRepo } from '@/core/si/repoMapping';
import { contexto, dbDePrueba } from './helpers';

const db = dbDePrueba();
const ctx = contexto(db, 'ws-dev', 'p-diego');

function interpretar(raw: RepoRaw) {
  const ev = repoAdapter.toIncoming(raw);
  return mapearEventoRepo({ channel: 'repo', kind: ev.kind, text: ev.text, meta: ev.meta }, ctx);
}

const pr = (action: 'opened' | 'closed', merged: boolean, ref: string, number = 45, title = 'Integrar pasarela'): RepoRaw => ({
  evento: 'pull_request',
  workspaceId: 'ws-dev',
  repo: 'campus/app',
  sender: { login: 'diego-dev' },
  action,
  pull_request: { number, title, merged, head: { ref } },
});

describe('eventos de repositorio', () => {
  it('normaliza un push como commit con su rama', () => {
    const ev = repoAdapter.toIncoming({ evento: 'push', workspaceId: 'ws-dev', repo: 'campus/app', sender: { login: 'ana-campus' }, ref: 'refs/heads/feature/checkout', commits: [{ message: 'feat: tarjeta' }] });
    expect(ev).toMatchObject({ kind: 'commit', senderIdentity: 'ana-campus', meta: { rama: 'feature/checkout' } });
  });

  it('PR fusionado → Hecho, por nombre de rama', () => {
    expect(interpretar(pr('closed', true, 'feature/pasarela-pagos'))).toMatchObject({ itemId: 'it-pasarela', stage: 'Hecho', stageAction: 'completar', type: 'avance' });
  });

  it('PR abierto → En revisión (PR)', () => {
    expect(interpretar(pr('opened', false, 'feature/panel-usuarios', 60, 'Panel de usuarios'))).toMatchObject({ itemId: 'it-panel-usuarios', stage: 'En revisión (PR)', stageAction: 'iniciar' });
  });

  it('mapea por referencia #123 aunque la rama no coincida', () => {
    expect(interpretar(pr('opened', false, 'fix/cosas', 77, 'Arreglos de pasarela #123')).itemId).toBe('it-pasarela');
  });

  it('mapea por alias dentro del nombre de la rama', () => {
    expect(interpretar(pr('opened', false, 'feat/reportes-csv', 78, 'CSV')).itemId).toBe('it-reportes');
  });

  it('PR cerrado sin fusionar no avanza etapas', () => {
    const r = interpretar(pr('closed', false, 'feature/pasarela-pagos'));
    expect(r.stage).toBeNull();
    expect(r.type).toBe('info');
  });

  it('issue con etiqueta bug es un problema', () => {
    const ev = repoAdapter.toIncoming({ evento: 'issues', workspaceId: 'ws-dev', repo: 'campus/app', sender: { login: 'ana-campus' }, action: 'opened', issue: { number: 200, title: 'El checkout no carga', labels: [{ name: 'bug' }] } });
    const r = mapearEventoRepo({ channel: 'repo', kind: ev.kind, text: ev.text, meta: ev.meta }, ctx);
    expect(r).toMatchObject({ type: 'problema', itemId: 'it-checkout' });
  });
});
