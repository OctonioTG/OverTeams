'use client';
/**
 * Ventana de chat con el estilo de cada plataforma (genérico, sin logos oficiales).
 * Los mensajes "in" son de la persona (derecha) y los "out" son del bot (izquierda).
 */
import { CornerUpLeft, Mic, SendHorizontal, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BotonPayload, ChatChannelId, ChatMessage } from '@/core/types';
import { TextoChat, cx } from '../ui';

type Tema = {
  cabecera: string;
  cuerpo: string;
  mio: string;
  bot: string;
  barra: string;
  boton: string;
  hora: string;
  entrada: string;
  enviar: string;
};

const TEMAS: Record<ChatChannelId, Tema> = {
  whatsapp: {
    cabecera: 'bg-[#1f5e52] text-white',
    cuerpo: 'bg-[#ece3d8]',
    mio: 'bg-[#d5f4c6] text-[#111b21] rounded-lg rounded-tr-sm shadow-sm',
    bot: 'bg-white text-[#111b21] rounded-lg rounded-tl-sm shadow-sm',
    barra: 'bg-[#f0f0f0]',
    boton: 'bg-white text-[#027eb5] border border-[#e3e3e3] hover:bg-[#f7f7f7]',
    hora: 'text-[#667781]',
    entrada: 'bg-white rounded-full',
    enviar: 'bg-[#1f8f5f] text-white rounded-full',
  },
  discord: {
    cabecera: 'bg-[#2b2d31] text-[#f2f3f5] border-b border-black/30',
    cuerpo: 'bg-[#313338]',
    mio: 'text-[#dbdee1]',
    bot: 'text-[#dbdee1]',
    barra: 'bg-[#313338]',
    boton: 'bg-[#4e5058] text-white hover:bg-[#6d6f78] rounded',
    hora: 'text-[#949ba4]',
    entrada: 'bg-[#383a40] text-[#dbdee1] placeholder:text-[#949ba4] rounded-lg',
    enviar: 'bg-[#5865f2] text-white rounded-lg',
  },
  teams: {
    cabecera: 'bg-[#4f52b2] text-white',
    cuerpo: 'bg-[#f5f5f5]',
    mio: 'bg-[#e8ebfa] text-[#242424] rounded-md',
    bot: 'bg-white text-[#242424] rounded-md shadow-sm',
    barra: 'bg-[#f5f5f5] border-t border-[#e0e0e0]',
    boton: 'border border-[#5b5fc7] text-[#5b5fc7] hover:bg-[#e8ebfa] rounded',
    hora: 'text-[#616161]',
    entrada: 'bg-white border border-[#d1d1d1] rounded-md',
    enviar: 'bg-[#5b5fc7] text-white rounded-md',
  },
  telegram: {
    cabecera: 'bg-[#2a9fd6] text-white',
    cuerpo: 'bg-[#d7e3ec]',
    mio: 'bg-[#e1fec6] rounded-xl',
    bot: 'bg-white rounded-xl',
    barra: 'bg-white',
    boton: 'bg-[#2a9fd6]/10 text-[#2a9fd6] rounded',
    hora: 'text-[#8a9aa9]',
    entrada: 'bg-white',
    enviar: 'bg-[#2a9fd6] text-white rounded-full',
  },
  email: {
    cabecera: 'bg-[#374151] text-white',
    cuerpo: 'bg-white',
    mio: 'bg-[#f3f4f6] rounded',
    bot: 'bg-white border rounded',
    barra: 'bg-white border-t',
    boton: 'border text-[#374151] rounded',
    hora: 'text-[#6b7280]',
    entrada: 'bg-white border rounded',
    enviar: 'bg-[#374151] text-white rounded',
  },
  web: {
    cabecera: 'bg-pino text-white',
    cuerpo: 'bg-fondo',
    mio: 'bg-pino-suave rounded-lg',
    bot: 'bg-white rounded-lg',
    barra: 'bg-white border-t',
    boton: 'border border-pino text-pino rounded',
    hora: 'text-tenue',
    entrada: 'bg-white border rounded',
    enviar: 'bg-pino text-white rounded',
  },
};

const NOMBRE_BOT = 'Rastreador (SI)';

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

function Contenido({ m, onBoton, onResponder, puedeResponder, tema, oscuro }: { m: ChatMessage; onBoton: (m: ChatMessage, p: BotonPayload) => void; onResponder?: (m: ChatMessage) => void; puedeResponder?: (m: ChatMessage) => boolean; tema: Tema; oscuro: boolean }) {
  return (
    <>
      {m.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.imageUrl} alt="Foto enviada" className="mb-1 max-h-44 w-full rounded-md object-cover" />
      )}
      {m.imagenes && m.imagenes.length > 0 && (
        <div className="mb-1 grid grid-cols-2 gap-1">
          {m.imagenes.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`Foto ${i + 1}`} className="h-24 w-full rounded object-cover" />
          ))}
        </div>
      )}
      {m.audioUrl && (
        <div className="mb-1">
          <div className={cx('flex items-center gap-2 rounded-full px-2 py-1 text-xs', oscuro ? 'bg-black/20' : 'bg-black/5')}>
            <Mic className="h-3.5 w-3.5" aria-hidden />
            <span className="flex h-3 flex-1 items-end gap-px" aria-hidden>
              {Array.from({ length: 22 }, (_, i) => (
                <span key={i} className="w-0.5 rounded-full bg-current opacity-60" style={{ height: `${30 + ((i * 37) % 70)}%` }} />
              ))}
            </span>
            <span>0:0{3 + ((m.transcripcion?.length ?? 20) % 6)}</span>
          </div>
          {m.transcripcion && <p className={cx('mt-1 text-xs italic', tema.hora)}>Transcripción: {m.transcripcion}</p>}
        </div>
      )}
      {m.text && (
        <div className="text-sm leading-snug">
          <TextoChat texto={m.text} />
        </div>
      )}
      {m.botones && m.botones.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {m.botones.map((b) => (
            <button key={b.label} disabled={m.botonesUsados} onClick={() => onBoton(m, b.payload)} className={cx('px-2.5 py-1 text-xs font-medium disabled:opacity-50', tema.boton)}>
              {b.label}
            </button>
          ))}
        </div>
      )}
      {onResponder && m.notificationId && puedeResponder?.(m) !== false && (
        <button onClick={() => onResponder(m)} className={cx('mt-1.5 inline-flex items-center gap-1 text-xs font-medium hover:underline', oscuro ? 'text-[#00a8fc]' : 'text-[#027eb5]')}>
          <CornerUpLeft className="h-3 w-3" aria-hidden /> Responder
        </button>
      )}
    </>
  );
}

export type Responder = { mensaje: ChatMessage; nombre: string } | null;

export function VentanaChat(props: {
  channel: ChatChannelId;
  titulo: string;
  subtitulo?: string;
  mensajes: ChatMessage[];
  nombrePersona: string;
  colorPersona: string;
  onEnviar: (texto: string) => void | Promise<void>;
  onBoton: (m: ChatMessage, p: BotonPayload) => void;
  onResponder?: (m: ChatMessage) => void;
  puedeResponder?: (m: ChatMessage) => boolean;
  respondiendo?: Responder;
  onCancelarRespuesta?: () => void;
  herramientas?: ReactNode;
  placeholder?: string;
  alto?: string;
}) {
  const { channel, mensajes } = props;
  const tema = TEMAS[channel];
  const oscuro = channel === 'discord';
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const cuerpo = useRef<HTMLDivElement>(null);

  // Con flex-col-reverse el chat queda anclado abajo; al llegar un mensaje se regresa al final.
  useEffect(() => {
    if (cuerpo.current) cuerpo.current.scrollTop = 0;
  }, [mensajes.length]);

  async function enviar() {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    setTexto('');
    try {
      await props.onEnviar(t);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={cx('flex flex-col overflow-hidden rounded-lg border border-linea', props.alto ?? 'h-[560px]')}>
      <div className={cx('flex items-center gap-2.5 px-3 py-2.5', tema.cabecera)}>
        <span className={cx('flex h-8 w-8 items-center justify-center rounded-full', oscuro ? 'bg-[#5865f2]' : 'bg-white/20')} aria-hidden>
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{props.titulo}</p>
          {props.subtitulo && <p className="truncate text-xs opacity-80">{props.subtitulo}</p>}
        </div>
      </div>

      <div ref={cuerpo} className={cx('flex flex-1 flex-col-reverse overflow-y-auto p-3', tema.cuerpo)}>
        <div className="space-y-2">
        {mensajes.length === 0 && <p className={cx('mt-8 text-center text-xs', tema.hora)}>Sin mensajes. Escribe abajo o usa un mensaje de ejemplo.</p>}
        {mensajes.map((m) => {
          const mio = m.direction === 'in';
          if (oscuro) {
            // Discord: filas con avatar y nombre en lugar de burbujas.
            return (
              <div key={m.id} className="flex gap-2.5 rounded px-1 py-1 hover:bg-black/10">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white" style={{ background: mio ? props.colorPersona : '#5865f2' }} aria-hidden>
                  {mio ? props.nombrePersona[0] : <Sparkles className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-medium text-white">{mio ? props.nombrePersona : NOMBRE_BOT}</span>
                    {!mio && <span className="ml-1.5 rounded bg-[#5865f2] px-1 text-[10px] font-semibold text-white">BOT</span>}
                    <span className={cx('ml-2 text-[11px]', tema.hora)}>{hora(m.createdAt)}</span>
                  </p>
                  <div className={tema.bot}>
                    <Contenido m={m} onBoton={props.onBoton} onResponder={props.onResponder} puedeResponder={props.puedeResponder} tema={tema} oscuro />
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div key={m.id} className={cx('flex', mio ? 'justify-end' : 'justify-start')}>
              <div className={cx('max-w-[85%] px-2.5 py-1.5', mio ? tema.mio : tema.bot)}>
                {!mio && channel === 'teams' && <p className="mb-0.5 text-xs font-semibold text-[#5b5fc7]">{NOMBRE_BOT}</p>}
                <Contenido m={m} onBoton={props.onBoton} onResponder={props.onResponder} puedeResponder={props.puedeResponder} tema={tema} oscuro={false} />
                <p className={cx('mt-0.5 text-right text-[10px]', tema.hora)}>{hora(m.createdAt)}</p>
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {props.respondiendo && (
        <div className={cx('flex items-center gap-2 border-l-4 border-[#1f8f5f] px-3 py-1.5 text-xs', oscuro ? 'bg-[#2b2d31] text-[#dbdee1]' : 'bg-white')}>
          <CornerUpLeft className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            Respondiendo a <strong>{props.respondiendo.nombre}</strong>: {props.respondiendo.mensaje.text?.split('\n')[0]}
          </span>
          <button onClick={props.onCancelarRespuesta} aria-label="Cancelar respuesta">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <form
        className={cx('flex items-center gap-2 p-2', tema.barra)}
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        {props.herramientas}
        <input
          className={cx('min-w-0 flex-1 px-3 py-2 text-sm outline-none', tema.entrada)}
          placeholder={props.placeholder ?? 'Escribe un mensaje'}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-label="Mensaje"
        />
        <button type="submit" disabled={!texto.trim() || enviando} className={cx('flex h-9 w-9 shrink-0 items-center justify-center disabled:opacity-40', tema.enviar)} aria-label="Enviar">
          <SendHorizontal className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
