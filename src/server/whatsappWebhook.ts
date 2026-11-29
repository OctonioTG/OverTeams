/**
 * Qué hacer con cada mensaje que llega por el webhook de WhatsApp:
 *  - Desconocido → se le explica cómo darse de alta.
 *  - Respuesta a un botón (o el número de una opción) → se aplica la opción elegida.
 *  - PM → consulta o instrucción al bot (y respuesta a notificaciones si cita una).
 *  - Integrante → reporte de avance (lo interpreta la SI).
 */
import { enlaceMedio, whatsappAdapter, type WhatsappMensaje } from '@/channels/whatsapp';
import { enviarTextoGreen, greenConfigurado } from '@/channels/greenApi';
import { transcribirDesdeUrl } from '@/core/si/transcripcion';
import { cuerpoMensaje, enviarWhatsapp, leerIdDeBoton, whatsappConfigurado } from '@/channels/whatsappApi';
import { presionarBoton } from '@/core/botones';
import { resolverPersona } from '@/core/identity';
import { enviarAPersona } from '@/core/mensajeria';
import { procesarEvento } from '@/core/pipeline';
import { atenderPm } from '@/core/pmChat';
import { normalizar } from '@/core/text';
import type { BotonPayload, ChatMessage, Db } from '@/core/types';
import { alConfirmar } from '@/data/store';

/** Si el texto contesta la última pregunta con opciones del bot ("1", "2" o el nombre de la opción), devuelve cuál. */
export function opcionElegida(db: Db, personId: string, texto: string | undefined): { mensaje: ChatMessage; payload: BotonPayload } | null {
  const t = texto?.trim();
  if (!t) return null;
  const ultimo = [...db.chat].reverse().find((c) => c.personId === personId && c.channel === 'whatsapp' && c.direction === 'out' && c.botones?.length);
  if (!ultimo?.botones || ultimo.botonesUsados) return null;
  const n = /^\d{1,2}$/.test(t) ? Number(t) - 1 : ultimo.botones.findIndex((b) => normalizar(b.label) === normalizar(t));
  const boton = ultimo.botones[n];
  return boton ? { mensaje: ultimo, payload: boton.payload } : null;
}

export type ResultadoWhatsapp = 'repetido' | 'desconocido' | 'boton' | 'pm' | 'integrante' | 'ignorado';

export async function procesarMensajeWhatsapp(db: Db, m: WhatsappMensaje): Promise<ResultadoWhatsapp> {
  const wamid = m.id;
  // Meta puede mandar el mismo mensaje más de una vez.
  if (wamid && (db.chat.some((c) => c.externoId === wamid) || db.events.some((e) => e.id === `wa-${wamid}`))) return 'repetido';

  const persona = resolverPersona(db, 'whatsapp', m.from);
  if (!persona) {
    const aviso = 'Hola 👋 Este número no está registrado en Over Teams. Pide a tu PM que te agregue con este número de WhatsApp en Configuración → Personas.';
    if (whatsappConfigurado()) {
      await alConfirmar(async () => {
        await enviarWhatsapp(cuerpoMensaje(m.from, aviso));
      });
    } else if (greenConfigurado()) {
      await alConfirmar(async () => {
        await enviarTextoGreen(m.from, aviso);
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

  // Sin botones (proveedores no oficiales): la persona contesta con el número o el texto de la opción.
  const opcion = opcionElegida(db, persona.id, m.text?.body);
  if (opcion) {
    await presionarBoton(db, opcion.mensaje, persona.id, opcion.payload, wamid);
    return 'boton';
  }

  if (persona.membresias.some((x) => x.rol === 'pm')) {
    const ws = persona.membresias.find((x) => x.rol === 'pm')?.workspaceId;
    // El PM puede preguntar por texto o por nota de voz (se transcribe con Gemini).
    let texto = m.text?.body?.trim() ?? m.image?.caption?.trim();
    if (!texto && m.audio) texto = (await transcribirDesdeUrl(enlaceMedio(m.audio) ?? ''))?.trim();
    if (!texto) {
      const aviso = m.audio ? 'No pude entender tu nota de voz. ¿Me la escribes?' : 'Mándame tu pregunta por texto o por nota de voz.';
      await enviarAPersona(db, persona.id, { text: aviso, workspaceId: ws }, 'whatsapp');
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

