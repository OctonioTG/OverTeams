'use client';
/** Simuladores de canales: lo que vería cada integrante en su propia app de chat. */
import { Camera, GitCommitHorizontal, GitMerge, GitPullRequest, Bug, Mic, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NOMBRE_CANAL } from '@/core/canales';
import { hace } from '@/core/fechas';
import type { BotonPayload, ChatChannelId, ChatMessage, MensajeRapido } from '@/core/types';
import { rawDeChat, rawDeRepo, type Envio, type EventoRepo } from '@/lib/raw';
import type { EstadoDemo } from '@/server/estado';
import { useDemo } from '../estado-demo';
import { Boton, IconoCanal, cx } from '../ui';
import { VentanaChat } from './VentanaChat';

type Pestaña = ChatChannelId | 'repo';

const FOTOS = [
  { archivo: 'foto-taller.svg', label: 'Taller' },
  { archivo: 'alacena.svg', label: 'Alacena' },
  { archivo: 'closet.svg', label: 'Closet' },
  { archivo: 'puerta.svg', label: 'Puerta' },
  { archivo: 'sillas.svg', label: 'Sillas' },
  { archivo: 'captura-pantalla.svg', label: 'Captura de app' },
  { archivo: 'obra.svg', label: 'Obra' },
];

function Menu({ icono, etiqueta, children, oscuro }: { icono: React.ReactNode; etiqueta: string; children: (cerrar: () => void) => React.ReactNode; oscuro?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setAbierto((x) => !x)} className={cx('flex h-9 w-9 items-center justify-center rounded-full', oscuro ? 'text-[#b5bac1] hover:bg-white/10' : 'text-[#54656f] hover:bg-black/5')} aria-label={etiqueta} title={etiqueta} aria-expanded={abierto}>
        {icono}
      </button>
      {abierto && (
        <div className="absolute bottom-11 left-0 z-20 w-64 rounded-lg border border-linea bg-superficie p-1 text-sm text-tinta shadow-lg">
          {children(() => setAbierto(false))}
        </div>
      )}
    </div>
  );
}

function SimuladorChat({ data, canal, personaId, setPersonaId }: { data: EstadoDemo; canal: ChatChannelId; personaId: string; setPersonaId: (id: string) => void }) {
  const { enviar } = useDemo();
  const candidatos = data.personas.filter((p) => p.rol === 'integrante' && p.identidades[canal]);
  const persona = candidatos.find((p) => p.id === personaId) ?? candidatos[0];
  const mensajes = useMemo(() => (persona ? data.chat.filter((c) => c.personId === persona.id && c.channel === canal) : []), [data.chat, persona, canal]);
  const audios = data.tpl.mensajesRapidos.filter((m) => m.audio).map((m) => m.audio!);

  if (!persona) {
    return <p className="rounded-lg border border-dashed border-linea p-6 text-center text-sm text-tenue">Nadie en {data.workspace.nombre} usa {NOMBRE_CANAL[canal]}. Prueba otra pestaña.</p>;
  }

  const mandar = (e: Envio) => enviar('/api/simular', { channel: canal, raw: rawDeChat(canal, persona, data.workspace.id, e) });
  const boton = (m: ChatMessage, payload: BotonPayload) => enviar('/api/boton', { messageId: m.id, personId: persona.id, payload });
  const oscuro = canal === 'discord';

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm">
        <span className="text-tenue">Escribe como</span>
        <select className="rounded-md border border-linea bg-superficie px-2 py-1" value={persona.id} onChange={(e) => setPersonaId(e.target.value)}>
          {candidatos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} · {p.identidades[canal]}
            </option>
          ))}
        </select>
      </label>
      <VentanaChat
        channel={canal}
        titulo={canal === 'discord' ? `# avances-${data.workspace.nombre.toLowerCase().split(' ').slice(-1)[0]}` : 'Over Teams (SI)'}
        subtitulo={`Bot de ${data.workspace.nombre} · Súper Inteligencia (SI)`}
        mensajes={mensajes}
        nombrePersona={persona.nombre}
        colorPersona={persona.color}
        onEnviar={async (t) => { await mandar({ text: t }); }}
        onBoton={boton}
        herramientas={
          <>
            <Menu icono={<Camera className="h-5 w-5" />} etiqueta="Mandar foto de ejemplo" oscuro={oscuro}>
              {(cerrar) => (
                <ul>
                  {FOTOS.map((f) => (
                    <li key={f.archivo}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-fondo"
                        onClick={() => {
                          cerrar();
                          mandar({ imagen: `/placeholders/${f.archivo}` });
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/placeholders/${f.archivo}`} alt="" className="h-6 w-8 rounded object-cover" />
                        Foto: {f.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Menu>
            <Menu icono={<Mic className="h-5 w-5" />} etiqueta="Mandar audio de ejemplo" oscuro={oscuro}>
              {(cerrar) => (
                <AudioDeEjemplo
                  sugeridos={audios}
                  onEnviar={(t) => {
                    cerrar();
                    mandar({ audio: t });
                  }}
                />
              )}
            </Menu>
          </>
        }
      />
    </div>
  );
}

function AudioDeEjemplo({ sugeridos, onEnviar }: { sugeridos: string[]; onEnviar: (t: string) => void }) {
  const [texto, setTexto] = useState('');
  return (
    <div className="p-1">
      <p className="px-1 pb-1 text-xs text-tenue">El audio simulado llega con este texto como transcripción.</p>
      {sugeridos.map((s) => (
        <button key={s} type="button" className="block w-full rounded px-2 py-1.5 text-left hover:bg-fondo" onClick={() => onEnviar(s)}>
          🎤 “{s}”
        </button>
      ))}
      <form
        className="mt-1 flex gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim()) onEnviar(texto.trim());
        }}
      >
        <input className="min-w-0 flex-1 rounded border border-linea px-2 py-1 text-sm" placeholder="Lo que dice el audio…" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Boton type="submit" variante="primario" className="px-2">
          Enviar
        </Boton>
      </form>
    </div>
  );
}

function SimuladorRepo({ data }: { data: EstadoDemo }) {
  const { enviar } = useDemo();
  const devs = data.personas.filter((p) => p.identidades.repo);
  const [devId, setDevId] = useState(devs[0]?.id ?? '');
  const elementos = data.proyectos.flatMap((p) => p.items);
  const [itemId, setItemId] = useState('');
  const [mensaje, setMensaje] = useState('');
  const dev = devs.find((d) => d.id === devId) ?? devs[0];
  const vistaItem = elementos.find((i) => i.item.id === itemId);
  const eventos = data.eventos.filter((e) => e.channel === 'repo');

  useEffect(() => {
    if (!itemId && elementos.length) setItemId(elementos.find((i) => i.item.campos.rama)?.item.id ?? elementos[0].item.id);
  }, [elementos, itemId]);

  if (!dev) return <p className="rounded-lg border border-dashed border-linea p-6 text-center text-sm text-tenue">Nadie en este espacio tiene cuenta de repositorio ligada.</p>;

  const simular = (tipo: EventoRepo) => enviar('/api/simular', { channel: 'repo', raw: rawDeRepo(tipo, dev, data.workspace.id, vistaItem?.item ?? null, mensaje) });
  const v = data.tpl.vocabulario;

  return (
    <div className="overflow-hidden rounded-lg border border-[#d0d7de] bg-white">
      <div className="flex items-center gap-2 border-b border-[#d0d7de] bg-[#f6f8fa] px-3 py-2.5 text-sm">
        <IconoCanal canal="repo" />
        <span className="font-semibold">equipo / app</span>
        <span className="ml-auto text-xs text-[#57606a]">Webhooks simulados → núcleo</span>
      </div>
      <div className="space-y-3 p-3 text-sm">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs text-[#57606a]">Autor</span>
            <select className="mt-0.5 w-full rounded-md border border-[#d0d7de] px-2 py-1.5" value={dev.id} onChange={(e) => setDevId(e.target.value)}>
              {devs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.identidades.repo} ({d.nombre})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-[#57606a]">{v.elemento} (define la rama)</span>
            <select className="mt-0.5 w-full rounded-md border border-[#d0d7de] px-2 py-1.5" value={itemId} onChange={(e) => setItemId(e.target.value)}>
              {elementos.map((i) => (
                <option key={i.item.id} value={i.item.id}>
                  {i.item.nombre} · {i.etapaActual ?? 'Hecho'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="font-mono text-xs text-[#57606a]">
          rama: <span className="rounded bg-[#ddf4ff] px-1 text-[#0969da]">{String(vistaItem?.item.campos.rama ?? `feature/${(vistaItem?.item.nombre ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-')}`)}</span>
          {vistaItem?.item.campos.pr ? ` · PR #${vistaItem.item.campos.pr}` : ''}
        </p>
        <input className="w-full rounded-md border border-[#d0d7de] px-2 py-1.5 font-mono text-xs" placeholder="Mensaje del commit o título del PR (opcional)" value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Boton onClick={() => simular('commit')}>
            <GitCommitHorizontal className="h-4 w-4" aria-hidden /> Commit
          </Boton>
          <Boton onClick={() => simular('pr_abierto')}>
            <GitPullRequest className="h-4 w-4 text-[#1a7f37]" aria-hidden /> PR abierto
          </Boton>
          <Boton onClick={() => simular('pr_fusionado')}>
            <GitMerge className="h-4 w-4 text-[#8250df]" aria-hidden /> PR fusionado
          </Boton>
          <Boton onClick={() => simular('issue_bug')}>
            <Bug className="h-4 w-4 text-rojo" aria-hidden /> Issue (bug)
          </Boton>
        </div>
      </div>
      <ul className="max-h-[300px] divide-y divide-[#d8dee4] overflow-y-auto border-t border-[#d0d7de] font-mono text-xs">
        {eventos.length === 0 && <li className="px-3 py-3 text-[#57606a]">Sin eventos todavía.</li>}
        {eventos.map((e) => (
          <li key={e.id} className="px-3 py-2">
            <span className="text-[#57606a]">{hace(e.receivedAt, new Date(data.now))} · {e.senderIdentity} · {e.kind}</span>
            <p className="truncate text-[#24292f]">{e.text}</p>
            <p className="truncate text-pino">→ {e.si?.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Simuladores() {
  const { data, enviar } = useDemo();
  const [pestaña, setPestaña] = useState<Pestaña>('whatsapp');
  const [personas, setPersonas] = useState<Record<string, string>>({});
  if (!data) return null;

  const tieneRepo = data.tpl.fuentes.some((f) => f.channel === 'repo') || data.personas.some((p) => p.identidades.repo);
  const pestañas: Pestaña[] = ['whatsapp', 'discord', 'teams', ...(tieneRepo ? (['repo'] as const) : [])];

  async function rapido(m: MensajeRapido) {
    if (!data) return;
    const canal = m.channel ?? 'whatsapp';
    const persona = data.personas.find((p) => p.id === m.personaId) ?? data.personas.find((p) => p.rol === 'integrante' && p.identidades[canal]);
    if (!persona) return;
    setPestaña(canal);
    setPersonas((x) => ({ ...x, [canal]: persona.id }));
    await enviar('/api/simular', {
      channel: canal,
      raw: rawDeChat(canal, persona, data.workspace.id, { text: m.texto, imagen: m.imagen ? `/placeholders/${m.imagen}` : undefined, audio: m.audio }),
    });
  }

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Canales" className="flex gap-1 overflow-x-auto rounded-lg border border-linea bg-superficie p-1">
        {pestañas.map((p) => (
          <button key={p} role="tab" aria-selected={pestaña === p} onClick={() => setPestaña(p)} className={cx('flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm', pestaña === p ? 'bg-fondo font-medium' : 'text-tenue hover:text-tinta')}>
            <IconoCanal canal={p} /> {NOMBRE_CANAL[p]}
          </button>
        ))}
      </div>

      {data.tpl.mensajesRapidos.length > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1 text-xs text-tenue">
            <Zap className="h-3.5 w-3.5" aria-hidden /> Mensajes de ejemplo para la presentación
          </p>
          <div className="flex flex-wrap gap-1.5">
            {data.tpl.mensajesRapidos.map((m) => (
              <button key={m.etiqueta} onClick={() => rapido(m)} className="flex items-center gap-1 rounded-full border border-linea bg-superficie px-2.5 py-1 text-xs hover:border-pino hover:text-pino">
                <IconoCanal canal={m.channel ?? 'whatsapp'} className="h-3 w-3" /> {m.etiqueta}
              </button>
            ))}
          </div>
        </div>
      )}

      {pestaña === 'repo' ? (
        <SimuladorRepo data={data} />
      ) : (
        <SimuladorChat data={data} canal={pestaña} personaId={personas[pestaña] ?? ''} setPersonaId={(id) => setPersonas((x) => ({ ...x, [pestaña]: id }))} />
      )}
    </div>
  );
}
