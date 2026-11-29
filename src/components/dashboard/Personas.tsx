'use client';
/** Alta de integrantes y PM: su correo (para entrar al dashboard) y sus cuentas en cada canal. */
import { Mail, Pencil, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { NOMBRE_CANAL } from '@/core/canales';
import type { ChannelId, ChatChannelId, Rol } from '@/core/types';
import type { EstadoApp, PersonaVista } from '@/server/estado';
import { useApp } from '../estado-app';
import { Avatar, Boton, IconoCanal, Panel } from '../ui';

const CANALES: ChatChannelId[] = ['whatsapp', 'discord', 'teams', 'telegram', 'email', 'web'];
const IDENTIDADES: { canal: ChannelId; placeholder: string }[] = [
  { canal: 'whatsapp', placeholder: '+52 55 1234 5678' },
  { canal: 'discord', placeholder: 'usuario de Discord' },
  { canal: 'teams', placeholder: 'correo de Teams' },
  { canal: 'telegram', placeholder: 'usuario de Telegram' },
  { canal: 'repo', placeholder: 'usuario del repositorio' },
];

type Formulario = {
  personId?: string;
  nombre: string;
  correo: string;
  rol: Rol;
  canal: ChatChannelId;
  identidades: Partial<Record<ChannelId, string>>;
};

const vacio: Formulario = { nombre: '', correo: '', rol: 'integrante', canal: 'whatsapp', identidades: {} };
const entrada = 'w-full rounded-lg border border-linea bg-superficie px-2 py-1.5 text-sm';

function desdePersona(p: PersonaVista): Formulario {
  return { personId: p.id, nombre: p.nombre, correo: p.correo ?? '', rol: p.rol ?? 'integrante', canal: p.canal, identidades: { ...p.identidades } };
}

export function Personas({ data }: { data: EstadoApp }) {
  const { enviar } = useApp();
  const [form, setForm] = useState<Formulario | null>(null);
  const [error, setError] = useState<string | null>(null);
  const v = data.tpl.vocabulario;

  async function guardar() {
    if (!form || !form.nombre.trim()) return;
    setError(null);
    try {
      await enviar('/api/acciones', { tipo: 'guardar_persona', workspaceId: data.workspace.id, ...form });
      setForm(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function quitar(p: PersonaVista) {
    if (!confirm(`¿Quitar a ${p.nombre} de ${data.workspace.nombre}? Sus reportes se conservan y sus ${v.elementos.toLowerCase()} quedan sin responsable.`)) return;
    await enviar('/api/acciones', { tipo: 'quitar_persona', workspaceId: data.workspace.id, personId: p.id });
  }

  return (
    <Panel
      titulo="Personas"
      descripcion="Quién recibe los avisos y con qué cuenta escribe en cada canal."
      accion={
        <Boton variante="primario" className="whitespace-nowrap" onClick={() => setForm({ ...vacio })}>
          <UserPlus className="h-4 w-4" aria-hidden /> Agregar
        </Boton>
      }
    >
      <ul className="divide-y divide-linea border-t border-linea">
        {data.personas.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
            <Avatar nombre={p.nombre} color={p.color} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {p.nombre} <span className="font-normal text-tenue">· {p.rol === 'pm' ? 'PM' : p.rol === 'cliente' ? 'Cliente' : v.integrante}</span>
              </p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-tenue">
                {p.correo ? <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {p.correo}</span> : <span className="italic">Sin acceso al panel</span>}
                {Object.entries(p.identidades).map(([canal, valor]) => (
                  <span key={canal} className="inline-flex items-center gap-1">
                    <IconoCanal canal={canal as ChannelId} className="h-3 w-3" /> {valor}
                  </span>
                ))}
              </p>
            </div>
            <button className="rounded p-1 text-tenue hover:bg-fondo hover:text-tinta" aria-label={`Editar a ${p.nombre}`} onClick={() => setForm(desdePersona(p))}>
              <Pencil className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>

      {form && (
        <form
          className="space-y-3 border-t border-linea bg-fondo p-4"
          onSubmit={(e) => {
            e.preventDefault();
            guardar();
          }}
        >
          <h3 className="text-sm font-semibold">{form.personId ? `Editar a ${form.nombre}` : 'Nueva persona'}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-tenue">Nombre</span>
              <input className={entrada} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
            </label>
            <label className="block text-sm">
              <span className="text-tenue">Correo para entrar al dashboard</span>
              <input type="email" className={entrada} value={form.correo} placeholder="opcional" onChange={(e) => setForm({ ...form, correo: e.target.value })} />
            </label>
            <label className="block text-sm">
              <span className="text-tenue">Rol</span>
              <select className={entrada} value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value as Rol })}>
                <option value="integrante">{v.integrante}</option>
                <option value="pm">PM</option>
                <option value="cliente">Cliente</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-tenue">Canal donde recibe mensajes</span>
              <select className={entrada} value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value as ChatChannelId })}>
                {CANALES.map((c) => (
                  <option key={c} value={c}>
                    {NOMBRE_CANAL[c]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <fieldset>
            <legend className="text-sm text-tenue">Cuentas ligadas (así la SI sabe quién escribe)</legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {IDENTIDADES.map(({ canal, placeholder }) => (
                <label key={canal} className="flex items-center gap-2 text-sm">
                  <IconoCanal canal={canal} />
                  <input
                    className={entrada}
                    aria-label={NOMBRE_CANAL[canal]}
                    placeholder={placeholder}
                    value={form.identidades[canal] ?? ''}
                    onChange={(e) => setForm({ ...form, identidades: { ...form.identidades, [canal]: e.target.value } })}
                  />
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p className="text-sm text-rojo">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Boton variante="primario" type="submit">
              Guardar
            </Boton>
            <Boton type="button" onClick={() => setForm(null)}>
              Cancelar
            </Boton>
            {form.personId && form.personId !== data.yo && (
              <Boton type="button" variante="suave" className="ml-auto text-rojo hover:bg-rojo-suave" onClick={() => quitar(data.personas.find((p) => p.id === form.personId)!).then(() => setForm(null))}>
                Quitar del espacio
              </Boton>
            )}
          </div>
        </form>
      )}
    </Panel>
  );
}
