/**
 * Webhook de WhatsApp Cloud API.
 *  GET:  Meta lo llama una vez para verificar la URL (hub.verify_token).
 *  POST: cada mensaje que la gente le manda al número. Se verifica la firma con el App Secret.
 */
import { NextResponse } from 'next/server';
import type { WhatsappMensaje } from '@/channels/whatsapp';
import { firmaValida, marcarLeido, whatsappConfigurado } from '@/channels/whatsappApi';
import { conDb } from '@/data/store';
import { procesarMensajeWhatsapp } from '@/server/whatsappWebhook';

export const dynamic = 'force-dynamic';
/** Con Claude, interpretar un mensaje puede tardar varios segundos. */
export const maxDuration = 60;

type CuerpoWebhook = { object?: string; entry?: { changes?: { field?: string; value?: { messages?: WhatsappMensaje[] } }[] }[] };

export function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const esperado = process.env.WHATSAPP_VERIFY_TOKEN;
  if (p.get('hub.mode') === 'subscribe' && esperado && p.get('hub.verify_token') === esperado) {
    return new Response(p.get('hub.challenge') ?? '', { status: 200 });
  }
  return new Response('Token de verificación incorrecto', { status: 403 });
}

export async function POST(req: Request) {
  const cuerpo = await req.text();
  if (!process.env.WHATSAPP_APP_SECRET) {
    console.error('[whatsapp] Falta WHATSAPP_APP_SECRET: no se pueden aceptar mensajes sin verificar su firma.');
    return NextResponse.json({ error: 'Webhook sin configurar' }, { status: 503 });
  }
  if (!firmaValida(cuerpo, req.headers.get('x-hub-signature-256'))) {
    return NextResponse.json({ error: 'Firma inválida' }, { status: 401 });
  }

  const datos = JSON.parse(cuerpo) as CuerpoWebhook;
  const mensajes = (datos.entry ?? []).flatMap((e) => e.changes ?? []).filter((c) => c.field === 'messages').flatMap((c) => c.value?.messages ?? []);

  for (const m of mensajes) {
    try {
      const resultado = await conDb((db) => procesarMensajeWhatsapp(db, m));
      if (m.id && whatsappConfigurado() && resultado !== 'repetido') await marcarLeido(m.id);
    } catch (e) {
      // Se responde 200 de todos modos: si Meta reintenta, los mensajes repetidos se ignoran.
      console.error('[whatsapp] Error procesando un mensaje:', (e as Error).message);
    }
  }
  return NextResponse.json({ ok: true });
}
