/**
 * Webhook de Green-API (WhatsApp no oficial). En la consola de Green-API:
 *  - Webhook URL:       https://TU-APP/api/webhooks/greenapi
 *  - Webhook URL Token: el mismo valor que GREENAPI_WEBHOOK_TOKEN
 *  - Activar "Recibir notificaciones de mensajes y archivos entrantes".
 * Green-API manda "Authorization: Bearer <token>" en cada llamada.
 */
import { NextResponse } from 'next/server';
import { aMensajeWhatsapp, webhookAutorizado, type WebhookGreen } from '@/channels/greenApi';
import { conDb } from '@/data/store';
import { procesarMensajeWhatsapp } from '@/server/whatsappWebhook';

export const dynamic = 'force-dynamic';
/** Con Claude, interpretar un mensaje puede tardar varios segundos. */
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!process.env.GREENAPI_WEBHOOK_TOKEN) {
    console.error('[green-api] Falta GREENAPI_WEBHOOK_TOKEN: no se aceptan mensajes sin token.');
    return NextResponse.json({ error: 'Webhook sin configurar' }, { status: 503 });
  }
  if (!webhookAutorizado(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
  }
  const notificacion = (await req.json().catch(() => ({}))) as WebhookGreen;
  const mensaje = aMensajeWhatsapp(notificacion);
  if (!mensaje) return NextResponse.json({ ok: true, ignorado: true });
  try {
    await conDb((db) => procesarMensajeWhatsapp(db, mensaje));
  } catch (e) {
    // Se responde 200 de todos modos: si Green-API reintenta, los mensajes repetidos se ignoran.
    console.error('[green-api] Error procesando un mensaje:', (e as Error).message);
  }
  return NextResponse.json({ ok: true });
}
