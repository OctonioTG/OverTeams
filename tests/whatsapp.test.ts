import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { whatsappAdapter } from '@/channels/whatsapp';
import { cuerpoMensaje, firmaValida, idDeBoton, leerIdDeBoton } from '@/channels/whatsappApi';
import { mismoTelefono } from '@/core/identity';
import type { Boton, Db } from '@/core/types';
import { procesarMensajeWhatsapp } from '@/server/whatsappWebhook';
import { dbDePrueba, fila, ultimoChat } from './helpers';

const boton = (label: string): Boton => ({ label, payload: { tipo: 'confirmar_accion', accionId: label } });

describe('API de WhatsApp', () => {
  it('verifica la firma de Meta', () => {
    const cuerpo = '{"object":"whatsapp_business_account"}';
    const firma = `sha256=${createHmac('sha256', 'secreto').update(cuerpo).digest('hex')}`;
    expect(firmaValida(cuerpo, firma, 'secreto')).toBe(true);
    expect(firmaValida(cuerpo, firma, 'otro')).toBe(false);
    expect(firmaValida(cuerpo, null, 'secreto')).toBe(false);
  });

  it('usa botones con hasta 3 opciones y lista con más, respetando los límites de largo', () => {
    const tres = cuerpoMensaje('+52 55 1111 0001', '¿Qué mueble?', { chatId: 'ch-1', botones: [boton('Alacena superior'), boton('Gabinete del fregadero'), boton('Isla')] }) as any;
    expect(tres.to).toBe('525511110001');
    expect(tres.interactive.type).toBe('button');
    expect(tres.interactive.action.buttons[1].reply).toEqual({ id: 'b:ch-1:1', title: 'Gabinete del fregad…' });
    const cuatro = cuerpoMensaje('5255', 'x', { chatId: 'ch-2', botones: ['a', 'b', 'c', 'd'].map(boton) }) as any;
    expect(cuatro.interactive.type).toBe('list');
    expect(cuatro.interactive.action.sections[0].rows).toHaveLength(4);
    expect((cuerpoMensaje('5255', 'hola') as any).text.body).toBe('hola');
  });

  it('el id del botón dice qué mensaje y qué opción se eligió', () => {
    expect(leerIdDeBoton(idDeBoton('ch-abc:1', 2))).toEqual({ chatId: 'ch-abc:1', indice: 2 });
    expect(leerIdDeBoton('otra-cosa')).toBeNull();
  });

  it('reconoce el mismo teléfono escrito de varias formas', () => {
    expect(mismoTelefono('+52 55 1111 0001', '5215511110001')).toBe(true);
    expect(mismoTelefono('55 1111 0001', '5215511110001')).toBe(true);
    expect(mismoTelefono('+52 55 1111 0001', '5215511110002')).toBe(false);
  });

  it('convierte un mensaje de Meta al formato único', () => {
    const ev = whatsappAdapter.toIncoming({ id: 'wamid.A', from: '5215511110001', timestamp: '1795900000', type: 'image', image: { id: 'MEDIA1', caption: 'ya quedó' } });
    expect(ev).toMatchObject({ id: 'wa-wamid.A', workspaceId: '', text: 'ya quedó', imageUrl: '/api/medios/whatsapp/MEDIA1', meta: { wamid: 'wamid.A' } });
  });
});

describe('mensajes que llegan por el webhook', () => {
  let db: Db;
  beforeEach(() => {
    db = dbDePrueba();
  });
  const de = (from: string, extra: Record<string, unknown>) => ({ id: `wamid.${Math.random()}`, from, type: 'text', ...extra });

  it('un integrante reporta avance desde su WhatsApp y se deduce su espacio', async () => {
    const m = de('5215511110001', { text: { body: 'ya lijé la alacena de los Ramírez' } });
    expect(await procesarMensajeWhatsapp(db, m)).toBe('integrante');
    expect(fila(db, 'it-alacena', 'Lijado')?.status).toBe('done');
    expect(db.events.at(-1)).toMatchObject({ workspaceId: 'ws-roble', id: `wa-${m.id}` });
    expect(db.people.find((p) => p.id === 'p-juan')!.direccionesEnvio?.whatsapp).toBe('5215511110001');
    // Meta reintenta el mismo mensaje: no se procesa dos veces.
    expect(await procesarMensajeWhatsapp(db, m)).toBe('repetido');
  });

  it('un número no registrado no entra', async () => {
    expect(await procesarMensajeWhatsapp(db, de('5219999999999', { text: { body: 'hola' } }))).toBe('desconocido');
  });

  it('el PM pregunta por WhatsApp y el bot le responde', async () => {
    expect(await procesarMensajeWhatsapp(db, de('5215510000001', { text: { body: '¿cómo va la cocina Ramírez?' } }))).toBe('pm');
    expect(ultimoChat(db, 'p-martha')?.text).toContain('Orden #014 Cocina Ramírez');
  });

  it('si el PM cita una notificación, la respuesta le llega al integrante', async () => {
    await procesarMensajeWhatsapp(db, de('5215511110001', { text: { body: 'me faltan las bisagras del closet' } }));
    const aviso = db.chat.filter((c) => c.personId === 'p-martha' && c.notificationId).at(-1)!;
    aviso.externoId = 'wamid.AVISO';
    await procesarMensajeWhatsapp(db, de('5215510000001', { text: { body: 'mañana te las llevo' }, context: { id: 'wamid.AVISO' } }));
    expect(ultimoChat(db, 'p-juan')?.text).toBe('💬 Martha: mañana te las llevo');
  });

  it('una foto sin texto pregunta con botones y la respuesta del botón la clasifica', async () => {
    await procesarMensajeWhatsapp(db, de('5215511110001', { type: 'image', image: { id: 'MEDIA9' } }));
    const pregunta = ultimoChat(db, 'p-juan')!;
    expect(pregunta.botones?.length).toBe(2);
    const indice = pregunta.botones!.findIndex((b) => b.label === 'Closet López');
    const r = await procesarMensajeWhatsapp(db, de('5215511110001', { type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: idDeBoton(pregunta.id, indice), title: 'Closet López' } } }));
    expect(r).toBe('boton');
    expect(db.events.find((e) => e.imageUrl === '/api/medios/whatsapp/MEDIA9')?.si?.itemId).toBe('it-closet');
  });
});
