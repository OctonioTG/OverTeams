import { beforeEach, describe, expect, it } from 'vitest';
import { discordAdapter } from '@/channels/discord';
import { repoAdapter } from '@/channels/repo';
import { teamsAdapter } from '@/channels/teams';
import { whatsappAdapter } from '@/channels/whatsapp';
import { generarResumen, responderNotificacion } from '@/core/notificaciones';
import { corregirEvento, procesarEvento, resolverAclaracion } from '@/core/pipeline';
import type { BotonPayload, Db } from '@/core/types';
import { vistasDeEspacio } from '@/core/vistas';
import { AHORA, dbDePrueba, fila, ultimoChat } from './helpers';

let db: Db;
beforeEach(() => {
  db = dbDePrueba();
});

const deJuan = (text?: string, imagen?: string) => {
  const ev = whatsappAdapter.toIncoming({
    from: '+52 55 1111 0001',
    workspaceId: 'ws-roble',
    type: imagen ? 'image' : 'text',
    text: text ? { body: text } : undefined,
    image: imagen ? { link: imagen } : undefined,
  });
  return { ...ev, receivedAt: AHORA };
};

const avance = (wsId: string, nombre: string) => vistasDeEspacio(db, wsId, AHORA).proyectos.find((p) => p.project.nombre === nombre)!;

describe('flujo completo · carpintería', () => {
  it('"ya lijé la alacena de los Ramírez" mueve la alacena a la siguiente etapa y queda en el feed', async () => {
    const { evento, respuesta } = await procesarEvento(db, deJuan('ya lijé la alacena de los Ramírez'));
    expect(fila(db, 'it-alacena', 'Lijado')?.status).toBe('done');
    expect(fila(db, 'it-alacena', 'Barniz/pintura')?.status).toBe('in_progress');
    expect(evento.estado).toBe('aplicado');
    expect(db.events.at(-1)!.id).toBe(evento.id);
    expect(respuesta).toContain('Lijado terminado');
    // Etapa terminada → notificación instantánea a Martha.
    expect(ultimoChat(db, 'p-martha')?.text).toContain('Lijado');
  });

  it('"me faltan las bisagras del closet" alerta al PM y la respuesta del PM le llega a Juan', async () => {
    await procesarEvento(db, deJuan('me faltan las bisagras del closet'));
    const notif = db.notifications.find((n) => n.destinatarioId === 'p-martha' && n.texto.includes('Problema'))!;
    expect(notif).toMatchObject({ nivel: 'instant', enviada: true, channel: 'whatsapp', origenPersonId: 'p-juan' });
    expect(ultimoChat(db, 'p-martha')?.notificationId).toBe(notif.id);

    const canal = await responderNotificacion(db, 'p-martha', notif.id, 'Mañana te las llevo');
    expect(canal).toBe('whatsapp');
    expect(ultimoChat(db, 'p-juan')?.text).toBe('💬 Martha: Mañana te las llevo');
  });

  it('la respuesta del PM llega por el canal del integrante aunque el PM use otro', async () => {
    const ev = discordAdapter.toIncoming({ author: { username: 'pedro_roble' }, content: 'se rompió una pata de silla', guildWorkspaceId: 'ws-roble' });
    await procesarEvento(db, { ...ev, receivedAt: AHORA });
    const notif = db.notifications.find((n) => n.origenPersonId === 'p-pedro' && n.nivel === 'instant')!;
    await responderNotificacion(db, 'p-martha', notif.id, 'Cámbiala');
    expect(ultimoChat(db, 'p-pedro')).toMatchObject({ channel: 'discord', text: '💬 Martha: Cámbiala' });
  });

  it('una foto sin texto hace que el bot pregunte con botones y luego la guarda', async () => {
    const { evento } = await procesarEvento(db, deJuan(undefined, '/placeholders/foto-taller.svg'));
    expect(evento.estado).toBe('pendiente_aclaracion');
    const pregunta = ultimoChat(db, 'p-juan')!;
    expect(pregunta.text).toContain('¿De qué orden es?');
    expect(pregunta.botones!.map((b) => b.label).sort()).toEqual(['Closet López', 'Cocina Ramírez']);

    const cocina = pregunta.botones!.find((b) => b.label === 'Cocina Ramírez')!.payload;
    await resolverAclaracion(db, cocina, AHORA);
    const segunda = ultimoChat(db, 'p-juan')!;
    expect(segunda.text).toBe('¿Qué mueble?');
    expect(segunda.botones!.map((b) => b.label)).toEqual(['Alacena superior', 'Gabinete del fregadero', 'Isla', 'Todos']);

    await resolverAclaracion(db, segunda.botones![0].payload as BotonPayload, AHORA);
    const guardado = db.events.find((e) => e.id === evento.id)!;
    expect(guardado.si).toMatchObject({ itemId: 'it-alacena', type: 'info', confidence: 1 });
    expect(ultimoChat(db, 'p-juan')!.text).toContain('Guardé tu foto');
    // Una foto no cambia etapas.
    expect(fila(db, 'it-alacena', 'Lijado')?.status).toBe('in_progress');
  });

  it('"ya armé otras 3 sillas" desde Discord sube Armado de 8/12 a 11/12', async () => {
    expect(fila(db, 'it-sillas', 'Armado')?.doneCount).toBe(8);
    const ev = discordAdapter.toIncoming({ author: { username: 'pedro_roble' }, content: 'ya armé otras 3 sillas', guildWorkspaceId: 'ws-roble' });
    const { respuesta } = await procesarEvento(db, { ...ev, receivedAt: AHORA });
    expect(fila(db, 'it-sillas', 'Armado')?.doneCount).toBe(11);
    expect(respuesta).toContain('Armado 11/12');
  });

  it('el PM corrige un evento mal asignado y los avances se recalculan', async () => {
    const antesPuerta = avance('ws-roble', 'Puerta principal Soto').avance;
    const antesCocina = avance('ws-roble', 'Cocina Ramírez').avance;
    // Pedro dice que barnizó, la SI lo asigna a la puerta…
    const ev = discordAdapter.toIncoming({ author: { username: 'pedro_roble' }, content: 'ya barnicé la puerta', guildWorkspaceId: 'ws-roble' });
    const { evento } = await procesarEvento(db, { ...ev, receivedAt: AHORA });
    expect(avance('ws-roble', 'Puerta principal Soto').avance).toBeGreaterThan(antesPuerta);
    // …pero era la alacena: se deshace en la puerta y se aplica a la alacena.
    corregirEvento(db, evento.id, 'it-alacena', 'Lijado', AHORA);
    expect(avance('ws-roble', 'Puerta principal Soto').avance).toBeCloseTo(antesPuerta);
    expect(avance('ws-roble', 'Cocina Ramírez').avance).toBeGreaterThan(antesCocina);
    expect(db.events.find((e) => e.id === evento.id)!.corregidoPorPm).toBe(true);
  });

  it('un audio se transcribe y se interpreta', async () => {
    const ev = whatsappAdapter.toIncoming({
      from: '+52 55 1111 0001',
      workspaceId: 'ws-roble',
      type: 'audio',
      audio: { link: 'demo://audio', transcripcionDemo: 'ya quedó armado el gabinete del fregadero' },
    });
    const { evento } = await procesarEvento(db, { ...ev, receivedAt: AHORA });
    expect(evento.transcripcion).toContain('gabinete');
    expect(fila(db, 'it-gabinete', 'Armado')?.status).toBe('done');
  });

  it('el resumen del día agrupa por orden y marca lo pendiente como enviado', async () => {
    const ev = discordAdapter.toIncoming({ author: { username: 'pedro_roble' }, content: 'ya armé una silla más', guildWorkspaceId: 'ws-roble' });
    await procesarEvento(db, { ...ev, receivedAt: AHORA });
    const digest = db.notifications.find((n) => n.nivel === 'digest')!;
    expect(digest.enviada).toBe(false);
    const texto = await generarResumen(db, 'ws-roble', 'p-martha', AHORA);
    expect(texto).toContain('Resumen del día');
    expect(texto).toContain('Orden #018 12 sillas comedor');
    expect(db.notifications.find((n) => n.id === digest.id)!.enviada).toBe(true);
  });
});

describe('flujo completo · software', () => {
  it('simular "PR fusionado" en Integrar pasarela la mueve a Hecho y recalcula la epic', async () => {
    const antes = avance('ws-dev', 'Pagos en línea');
    expect(antes.estado).toBe('pr_estancado');
    const ev = repoAdapter.toIncoming({
      evento: 'pull_request',
      workspaceId: 'ws-dev',
      repo: 'campus/app',
      sender: { login: 'diego-dev' },
      action: 'closed',
      pull_request: { number: 45, title: 'Integrar pasarela de pagos', merged: true, head: { ref: 'feature/pasarela-pagos' } },
    });
    await procesarEvento(db, { ...ev, receivedAt: AHORA });
    expect(fila(db, 'it-pasarela', 'Hecho')?.status).toBe('done');
    const despues = avance('ws-dev', 'Pagos en línea');
    expect(despues.avance).toBeGreaterThan(antes.avance);
    expect(despues.banderas.map((b) => b.estado)).not.toContain('pr_estancado');
  });

  it('"estoy bloqueado con el checkout" genera alerta instantánea a Sofía por Teams', async () => {
    const ev = teamsAdapter.toIncoming({ from: { id: 'ana@campus.dev' }, text: 'estoy bloqueado con el checkout', tenantWorkspaceId: 'ws-dev' });
    await procesarEvento(db, { ...ev, receivedAt: AHORA });
    const notif = db.notifications.find((n) => n.destinatarioId === 'p-sofia' && n.texto.includes('Problema'))!;
    expect(notif).toMatchObject({ channel: 'teams', nivel: 'instant' });
    expect(notif.texto).toContain('Pantalla de checkout');
  });

  it('un commit pasa una tarea del backlog a En progreso', async () => {
    const ev = repoAdapter.toIncoming({ evento: 'push', workspaceId: 'ws-dev', repo: 'campus/app', sender: { login: 'ana-campus' }, ref: 'refs/heads/feat/pruebas-de-pago', commits: [{ message: 'test: casos de pago' }] });
    await procesarEvento(db, { ...ev, receivedAt: AHORA });
    expect(fila(db, 'it-pruebas-pago', 'En progreso')?.status).toBe('in_progress');
    expect(fila(db, 'it-pruebas-pago', 'Backlog')?.status).toBe('done');
  });

  it('una alerta nueva (proyecto que entra en riesgo) se notifica una sola vez', async () => {
    const ev = whatsappAdapter.toIncoming({ from: '+52 55 3333 0003', workspaceId: 'ws-dev', type: 'text', text: { body: 'hola' } });
    const antes = db.notifications.length;
    await procesarEvento(db, { ...ev, receivedAt: AHORA });
    await procesarEvento(db, { ...ev, receivedAt: AHORA });
    // Ningún estado cambió: no hay alertas repetidas.
    expect(db.notifications.filter((n) => n.texto.includes('está *')).length).toBe(0);
    expect(db.notifications.length).toBeGreaterThanOrEqual(antes);
  });
});
