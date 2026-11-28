/**
 * Construye el mensaje "crudo" tal como lo mandaría cada plataforma.
 * Así el simulador pasa por el mismo adaptador que usará la integración real.
 */
import type { ChatChannelId, Item, Person } from '@/core/types';

export type Envio = { text?: string; imagen?: string; audio?: string };

export function rawDeChat(channel: ChatChannelId, persona: Person, workspaceId: string, e: Envio): unknown {
  const id = persona.identidades[channel] ?? persona.id;
  if (channel === 'whatsapp') {
    if (e.audio) return { from: id, workspaceId, type: 'audio', audio: { link: 'demo://audio', transcripcionDemo: e.audio } };
    if (e.imagen) return { from: id, workspaceId, type: 'image', image: { link: e.imagen, caption: e.text } };
    return { from: id, workspaceId, type: 'text', text: { body: e.text ?? '' } };
  }
  if (channel === 'discord') {
    const attachments = [
      ...(e.imagen ? [{ url: e.imagen, content_type: 'image/svg+xml' }] : []),
      ...(e.audio ? [{ url: 'demo://audio', content_type: 'audio/ogg', transcripcionDemo: e.audio }] : []),
    ];
    return { author: { username: id }, content: e.text ?? '', guildWorkspaceId: workspaceId, attachments };
  }
  if (channel === 'teams') {
    const attachments = [
      ...(e.imagen ? [{ contentType: 'image/svg+xml', contentUrl: e.imagen }] : []),
      ...(e.audio ? [{ contentType: 'audio/ogg', contentUrl: 'demo://audio', transcripcionDemo: e.audio }] : []),
    ];
    return { from: { id, name: persona.nombre }, text: e.text ?? '', tenantWorkspaceId: workspaceId, attachments };
  }
  if (channel === 'telegram') {
    return { workspaceId, message: { from: { username: id }, text: e.text, photoUrl: e.imagen, voiceUrl: e.audio ? 'demo://audio' : undefined, transcripcionDemo: e.audio } };
  }
  if (channel === 'email') {
    return { from: id, workspaceId, subject: 'Avance', body: e.audio ?? e.text, attachments: e.imagen ? [{ url: e.imagen, type: 'image/svg+xml' }] : [] };
  }
  return { personId: persona.id, workspaceId, text: e.audio ?? e.text, imageUrl: e.imagen };
}

export type EventoRepo = 'commit' | 'pr_abierto' | 'pr_fusionado' | 'issue_bug';

function ramaDe(item: Item): string {
  const rama = item.campos.rama;
  if (typeof rama === 'string' && rama) return rama;
  const s = item.nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  return `feature/${s}`;
}

export function rawDeRepo(tipo: EventoRepo, persona: Person, workspaceId: string, item: Item | null, mensaje: string): unknown {
  const sender = { login: persona.identidades.repo ?? persona.id };
  const repo = 'equipo/app';
  const rama = item ? ramaDe(item) : 'feature/sin-tarea';
  const numero = Number(item?.campos.pr) || Math.floor(50 + Math.random() * 40);
  const titulo = mensaje || item?.nombre || 'Cambios';
  if (tipo === 'commit') return { evento: 'push', workspaceId, repo, sender, ref: `refs/heads/${rama}`, commits: [{ message: titulo }] };
  if (tipo === 'issue_bug') {
    return { evento: 'issues', workspaceId, repo, sender, action: 'opened', issue: { number: numero + 100, title: titulo, labels: [{ name: 'bug' }] } };
  }
  return {
    evento: 'pull_request',
    workspaceId,
    repo,
    sender,
    action: tipo === 'pr_abierto' ? 'opened' : 'closed',
    pull_request: { number: numero, title: titulo, merged: tipo === 'pr_fusionado', head: { ref: rama } },
  };
}
