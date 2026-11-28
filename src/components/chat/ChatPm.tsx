'use client';
/** Chat del PM con el bot, en el canal preferido del PM (WhatsApp, Teams…). */
import { MessageSquareText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NOMBRE_CANAL } from '@/core/canales';
import type { BotonPayload, ChatMessage } from '@/core/types';
import { useDemo } from '../estado-demo';
import { VentanaChat, type Responder } from './VentanaChat';

export function ChatPm({ alto }: { alto?: string }) {
  const { data, usuarioId, enviar } = useDemo();
  const [respondiendo, setRespondiendo] = useState<Responder>(null);
  const pm = data?.personas.find((p) => p.id === usuarioId && p.rol === 'pm');
  const mensajes = useMemo(() => (pm && data ? data.chat.filter((c) => c.personId === pm.id && c.channel === pm.canal) : []), [data, pm]);
  if (!data || !pm) return <p className="text-sm text-tenue">Elige un PM en “Viendo como”.</p>;

  function responderA(m: ChatMessage) {
    const notif = data!.notificaciones.find((n) => n.id === m.notificationId);
    const origen = data!.todasLasPersonas.find((p) => p.id === notif?.origenPersonId);
    if (!origen) return;
    setRespondiendo({ mensaje: m, nombre: origen.nombre });
  }

  async function mandar(text: string) {
    const replyToNotificationId = respondiendo?.mensaje.notificationId;
    setRespondiendo(null);
    await enviar('/api/pm', { pmId: pm!.id, text, replyToNotificationId });
  }

  const boton = (m: ChatMessage, payload: BotonPayload) => enviar('/api/boton', { messageId: m.id, personId: pm.id, payload });

  return (
    <div className="space-y-2">
      <div>
        <p className="mb-1.5 flex items-center gap-1 text-xs text-tenue">
          <MessageSquareText className="h-3.5 w-3.5" aria-hidden /> Pregúntale al bot como {pm.nombre} ({NOMBRE_CANAL[pm.canal]})
        </p>
        <div className="flex flex-wrap gap-1.5">
          {data.tpl.consultasPm.map((c) => (
            <button key={c} onClick={() => mandar(c)} className="rounded-full border border-linea bg-superficie px-2.5 py-1 text-xs hover:border-pino hover:text-pino">
              {c}
            </button>
          ))}
        </div>
      </div>
      <VentanaChat
        channel={pm.canal}
        titulo="Over Teams (SI)"
        subtitulo={`Asistente de ${pm.nombre} · Súper Inteligencia (SI)`}
        mensajes={mensajes}
        nombrePersona={pm.nombre}
        colorPersona={pm.color}
        onEnviar={mandar}
        onBoton={boton}
        onResponder={responderA}
        puedeResponder={(m) => !!data.notificaciones.find((n) => n.id === m.notificationId)?.origenPersonId}
        respondiendo={respondiendo}
        onCancelarRespuesta={() => setRespondiendo(null)}
        placeholder={respondiendo ? `Respuesta para ${respondiendo.nombre}` : 'Pregunta o da una instrucción'}
        alto={alto}
      />
    </div>
  );
}
