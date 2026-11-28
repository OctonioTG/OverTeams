/**
 * Repositorio de código (simulado). El formato imita los webhooks de GitHub
 * (push, pull_request, issues). Esta fuente no envía mensajes.
 *
 * CONECTAR AQUÍ (GitHub webhooks):
 *  - Configurar un webhook del repositorio u organización → POST /api/webhooks/repo
 *    con los eventos push, pull_request e issues.
 *  - Validar la firma X-Hub-Signature-256 con el secreto del webhook.
 *  - Leer el tipo de evento del encabezado X-GitHub-Event.
 */
import { nuevoId } from '@/core/ids';
import type { ChannelAdapter, IncomingEvent } from './types';

export type RepoRaw =
  | { evento: 'push'; workspaceId: string; repo: string; sender: { login: string }; ref: string; commits: { message: string }[] }
  | {
      evento: 'pull_request';
      workspaceId: string;
      repo: string;
      sender: { login: string };
      action: 'opened' | 'closed' | 'reopened';
      pull_request: { number: number; title: string; merged: boolean; head: { ref: string } };
    }
  | { evento: 'issues'; workspaceId: string; repo: string; sender: { login: string }; action: 'opened'; issue: { number: number; title: string; labels: { name: string }[] } };

export const repoAdapter: ChannelAdapter = {
  channel: 'repo',
  toIncoming(raw): IncomingEvent {
    const r = raw as RepoRaw;
    const base = { id: nuevoId('ev'), channel: 'repo' as const, senderIdentity: r.sender.login, workspaceId: r.workspaceId, receivedAt: new Date() };
    if (r.evento === 'push') {
      const rama = r.ref.replace('refs/heads/', '');
      return { ...base, kind: 'commit', text: r.commits.map((c) => c.message).join('\n'), meta: { rama, repo: r.repo } };
    }
    if (r.evento === 'pull_request') {
      const pr = r.pull_request;
      return {
        ...base,
        kind: 'pull_request',
        text: pr.title,
        meta: { accion: r.action, merged: pr.merged, numero: pr.number, rama: pr.head.ref, repo: r.repo },
      };
    }
    return {
      ...base,
      kind: 'issue',
      text: r.issue.title,
      meta: { accion: r.action, numero: r.issue.number, etiquetas: r.issue.labels.map((l) => l.name), repo: r.repo },
    };
  },
};
