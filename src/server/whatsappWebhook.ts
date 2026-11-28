/**
 * Qué hacer con cada mensaje que llega por el webhook de WhatsApp:
 *  - Desconocido → se le explica cómo darse de alta.
 *  - Respuesta a un botón → se aplica la opción elegida.
 *  - PM → consulta o instrucción al bot (y respuesta a notificaciones si cita una).
 *  - Integrante → reporte de avance (lo interpreta la SI).
 */
import { whatsappAdapter, type WhatsappMensaje } from '@/channels/whatsapp';
import { cuerpoMensaje, enviarWhatsapp, leerIdDeBoton, whatsappConfigurado } from '@/channels/whatsappApi';
import { presionarBoton } from '@/core/botones';
import { resolverPersona } from '@/core/identity';
import { enviarAPersona } from '@/core/mensajeria';
import { procesarEvento } from '@/core/pipeline';
import { atenderPm } from '@/core/pmChat';
import type { Db } from '@/core/types';
import { alConfirmar } from '@/data/store';

export type ResultadoWhatsapp = 'repetido' | 'desconocido' | 'boton' | 'pm' | 'integrante' | 'ignorado';

export async function procesarMensajeWhatsapp(db: Db, m: WhatsappMensaje): Promise<ResultadoWhatsapp> {
  const wamid = m.id;
  // Meta puede mandar el mismo mensaje más de una vez.
  if (wamid && (db.chat.some((c) => c.externoId === wamid) || db.events.some((e) => e.id === `wa-${wamid}`))) return 'repetido';

  const persona = resolverPersona(db, 'whatsapp', m.from);
  if (!persona) {
    if (whatsappConfigurado()) {
      await alConfirmar(async () => {
        await enviarWhatsapp(cuerpoMensaje(m.from, 'Hola 👋 Este número no está registrado en Over Teams. Pide a tu PM que te agregue con este número de WhatsApp en Configuración → Personas.'));
      });
    }
    return 'desconocido';
  }
  // Se guarda el número tal como lo da WhatsApp para responderle exactamente a ese.
  persona.direccionesEnvio = { ...persona.direccionesEnvio, whatsapp: m.from };

  const idBoton = m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id;
  if (idBoton) {
    const ref = leerIdDeBoton(idBoton);
    const mensaje = ref ? db.chat.find((c) => c.id === ref.chatId && c.personId === persona.id) : undefined;
    const payload = ref && mensaje?.botones?.[ref.indice]?.payload;
    if (!mensaje || !payload) return 'ignorado';
    await presionarBoton(db, mensaje, persona.id, payload, wamid);
    return 'boton';
  }

  if (persona.membresias.some((x) => x.rol === 'pm')) {
    const texto = m.text?.body?.trim() ?? m.image?.caption?.trim();
    const ws = persona.membresias.find((x) => x.rol === 'pm')?.workspaceId;
    if (!texto) {
      await enviarAPersona(db, persona.id, { text: 'Por ahora, en el chat del PM solo leo mensajes de texto.', workspaceId: ws }, 'whatsapp');
      return 'pm';
    }
    // Si cita una notificación, la respuesta le llega al integrante que la originó.
    const citado = m.context?.id ? db.chat.find((c) => c.externoId === m.context!.id && c.notificationId) : undefined;
    const notif = citado ? db.notifications.find((n) => n.id === citado.notificationId && n.origenPersonId) : undefined;
    await atenderPm(db, persona.id, texto, { replyToNotificationId: notif?.id, externoId: wamid });
    return 'pm';
  }

  await procesarEvento(db, whatsappAdapter.toIncoming(m));
  return 'integrante';
}

