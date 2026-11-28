import { beforeEach, describe, expect, it } from 'vitest';
import { aMensajeWhatsapp, chatIdDe, textoConOpciones, webhookAutorizado } from '@/channels/greenApi';
import type { Db } from '@/core/types';
import { procesarMensajeWhatsapp } from '@/server/whatsappWebhook';
import { dbDePrueba, ultimoChat } from './helpers';

const notif = (typeMessage: string, datos: Record<string, unknown>, chatId = '5215511110001@c.us') => ({
  typeWebhook: 'incomingMessageReceived',
  idMessage: `ID${Math.random()}`,
  timestamp: 1795900000,
  senderData: { chatId, sender: chatId },
  messageData: { typeMessage, ...datos },
});

describe('Green-API', () => {
  it('acepta solo el token configurado', () => {
    expect(webhookAutorizado('Bearer secreto-123', 'secreto-123')).toBe(true);
    expect(webhookAutorizado('secreto-123', 'secreto-123')).toBe(true);
    expect(webhookAutorizado('Bearer otro', 'secreto-123')).toBe(false);
    expect(webhookAutorizado(null, 'secreto-123')).toBe(false);
    expect(webhookAutorizado('Bearer x', undefined)).toBe(false);
  });

  it('arma el chatId y numera las opciones', () => {
    expect(chatIdDe('+52 55 1111 0001')).toBe('525511110001@c.us');
    const t = textoConOpciones('¿De qué orden es?', [
      { label: 'Cocina Ramírez', payload: { tipo: 'confirmar_accion', accionId: 'a' } },
      { label: 'Closet López', payload: { tipo: 'confirmar_accion', accionId: 'b' } },
    ]);
    expect(t).toContain('*1.* Cocina Ramírez');
    expect(t).toContain('*2.* Closet López');
  });

  it('convierte texto, citas, fotos y audios al formato de WhatsApp', () => {
    expect(aMensajeWhatsapp(notif('textMessage', { textMessageData: { textMessage: 'hola' } }))).toMatchObject({ from: '5215511110001', text: { body: 'hola' } });
    expect(aMensajeWhatsapp(notif('quotedMessage', { extendedTextMessageData: { text: 'va', stanzaId: 'ABC' } }))).toMatchObject({ text: { body: 'va' }, context: { id: 'ABC' } });
    expect(aMensajeWhatsapp(notif('imageMessage', { fileMessageData: { downloadUrl: 'https://x/f.jpg', caption: 'listo' } }))).toMatchObject({ type: 'image', image: { link: 'https://x/f.jpg', caption: 'listo' } });
    expect(aMensajeWhatsapp(notif('audioMessage', { fileMessageData: { downloadUrl: 'https://x/a.ogg' } }))).toMatchObject({ type: 'audio', audio: { link: 'https://x/a.ogg' } });
  });

  it('ignora grupos y notificaciones que no son mensajes entrantes', () => {
    expect(aMensajeWhatsapp(notif('textMessage', { textMessageData: { textMessage: 'hola' } }, '12345@g.us'))).toBeNull();
    expect(aMensajeWhatsapp({ ...notif('textMessage', {}), typeWebhook: 'outgoingMessageStatus' })).toBeNull();
  });
});

describe('opciones numeradas por WhatsApp', () => {
  let db: Db;
  beforeEach(() => {
    db = dbDePrueba();
  });

  it('una foto sin texto pregunta con opciones y "2" elige la segunda', async () => {
    const foto = aMensajeWhatsapp(notif('imageMessage', { fileMessageData: { downloadUrl: 'https://x/taller.jpg' } }))!;
    await procesarMensajeWhatsapp(db, foto);
    const pregunta = ultimoChat(db, 'p-juan')!;
    const segunda = pregunta.botones![1].label;
    const r = await procesarMensajeWhatsapp(db, aMensajeWhatsapp(notif('textMessage', { textMessageData: { textMessage: '2' } }))!);
    expect(r).toBe('boton');
    const esperado = segunda === 'Closet López' ? 'pr-015' : 'pr-014';
    expect(db.events.find((e) => e.imageUrl === 'https://x/taller.jpg')?.si?.projectId).toBe(esperado);
  });

  it('también acepta el nombre de la opción', async () => {
    await procesarMensajeWhatsapp(db, aMensajeWhatsapp(notif('imageMessage', { fileMessageData: { downloadUrl: 'https://x/t2.jpg' } }))!);
    const r = await procesarMensajeWhatsapp(db, aMensajeWhatsapp(notif('textMessage', { textMessageData: { textMessage: 'closet lopez' } }))!);
    expect(r).toBe('boton');
  });

  it('un número suelto sin pregunta pendiente se interpreta como mensaje normal', async () => {
    const r = await procesarMensajeWhatsapp(db, aMensajeWhatsapp(notif('textMessage', { textMessageData: { textMessage: '3' } }))!);
    expect(r).toBe('integrante');
  });
});
