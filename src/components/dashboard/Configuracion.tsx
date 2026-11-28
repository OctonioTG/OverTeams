'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { ReglaAlerta, Vocabulario } from '@/core/types';
import type { EstadoApp } from '@/server/estado';
import { useApp } from '../estado-app';
import { Boton, Panel } from '../ui';
import { Personas } from './Personas';

const CAMPOS_VOCAB: { key: keyof Vocabulario; label: string }[] = [
  { key: 'proyecto', label: 'Nivel 1 (singular)' },
  { key: 'proyectos', label: 'Nivel 1 (plural)' },
  { key: 'elemento', label: 'Nivel 2 (singular)' },
  { key: 'elementos', label: 'Nivel 2 (plural)' },
  { key: 'integrante', label: 'Integrante (singular)' },
  { key: 'integrantes', label: 'Integrante (plural)' },
];

function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="text-tenue">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const entrada = 'w-full rounded-lg border border-linea bg-superficie px-2 py-1.5 text-sm';

function EditarEspacio({ data }: { data: EstadoApp }) {
  const { enviar } = useApp();
  const [nombre, setNombre] = useState(data.workspace.nombre);
  const [vocab, setVocab] = useState<Vocabulario>(data.tpl.vocabulario);
  const [etapas, setEtapas] = useState(data.tpl.etapasDefault.join('\n'));
  const [reglas, setReglas] = useState<ReglaAlerta[]>(data.tpl.reglasAlerta);
  const [guardado, setGuardado] = useState(false);

  // Al cambiar de espacio se recargan los valores.
  useEffect(() => {
    setNombre(data.workspace.nombre);
    setVocab(data.tpl.vocabulario);
    setEtapas(data.tpl.etapasDefault.join('\n'));
    setReglas(data.tpl.reglasAlerta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.workspace.id]);

  async function guardar() {
    const lista = etapas.split('\n').map((e) => e.trim()).filter(Boolean);
    await enviar('/api/acciones', { tipo: 'guardar_config', workspaceId: data.workspace.id, nombre, config: { vocabulario: vocab, etapas: lista, reglasAlerta: reglas } });
    setGuardado(true);
    setTimeout(() => setGuardado(false), 2000);
  }

  const plantilla = data.templates.find((t) => t.id === data.workspace.templateId);

  return (
    <Panel titulo="Cómo se trabaja en este espacio" descripcion={`Plantilla: ${plantilla?.nombre}. Cambia los nombres, las etapas y cuándo avisar.`}>
      <div className="space-y-5 border-t border-linea p-5">
        {data.workspace.templateId !== 'personalizado' && (
          <p className="rounded-lg bg-fondo px-3 py-2 text-xs text-tenue">
            Este espacio usa la plantilla “{plantilla?.nombre}”. Lo que cambies aquí sobrescribe la plantilla solo para este espacio.
          </p>
        )}
        <Campo label="Nombre">
          <input className={entrada} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </Campo>

        <fieldset>
          <legend className="text-sm font-medium">Vocabulario</legend>
          <p className="text-xs text-tenue">Así se llama cada nivel en la interfaz y en los mensajes del bot.</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {CAMPOS_VOCAB.map((c) => (
              <Campo key={c.key} label={c.label}>
                <input className={entrada} value={String(vocab[c.key])} onChange={(e) => setVocab({ ...vocab, [c.key]: e.target.value })} />
              </Campo>
            ))}
            <Campo label="Género del nivel 1">
              <select className={entrada} value={vocab.generoProyecto} onChange={(e) => setVocab({ ...vocab, generoProyecto: e.target.value as 'f' | 'm' })}>
                <option value="f">Femenino (la)</option>
                <option value="m">Masculino (el)</option>
              </select>
            </Campo>
            <Campo label="Género del nivel 2">
              <select className={entrada} value={vocab.generoElemento} onChange={(e) => setVocab({ ...vocab, generoElemento: e.target.value as 'f' | 'm' })}>
                <option value="f">Femenino (la)</option>
                <option value="m">Masculino (el)</option>
              </select>
            </Campo>
          </div>
        </fieldset>

        <Campo label="Etapas (una por línea, en orden)">
          <textarea className={`${entrada} min-h-[150px] font-mono`} value={etapas} onChange={(e) => setEtapas(e.target.value)} />
        </Campo>

        <fieldset>
          <legend className="text-sm font-medium">Reglas de alerta</legend>
          <ul className="mt-2 space-y-2">
            {reglas.map((r, i) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-[140px] font-medium">{r.etiqueta}</span>
                {r.tipo === 'campo_requerido' ? (
                  <span className="text-tenue">
                    si “{r.campo}” está vacío después de “{r.trasEtapa}”
                  </span>
                ) : (
                  <>
                    <span className="text-tenue">{r.tipo === 'detenido' ? 'sin avances durante' : `en “${r.etapa}” más de`}</span>
                    <input
                      type="number"
                      min={1}
                      className="w-16 rounded-lg border border-linea px-2 py-1"
                      value={r.dias}
                      onChange={(e) => setReglas(reglas.map((x, j) => (j === i ? ({ ...x, dias: Number(e.target.value) } as ReglaAlerta) : x)))}
                    />
                    <span className="text-tenue">días</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </fieldset>

        <div className="flex items-center gap-3">
          <Boton variante="primario" onClick={guardar}>
            Guardar cambios
          </Boton>
          {guardado && <span className="text-sm text-verde">Cambios guardados</span>}
        </div>
      </div>
    </Panel>
  );
}

function Crear({ data }: { data: EstadoApp }) {
  const { enviar, setWsId, usuarioId } = useApp();
  const v = data.tpl.vocabulario;
  const [espacio, setEspacio] = useState({ nombre: '', templateId: 'personalizado' });
  const [proyecto, setProyecto] = useState({ nombre: '', cliente: '', fechaEntrega: '' });
  const [elemento, setElemento] = useState({ projectId: '', nombre: '', alias: '', responsableId: '', quantity: 1, peso: 1 });

  async function crearEspacio() {
    if (!espacio.nombre.trim() || !usuarioId) return;
    const r = await enviar<{ id: string }>('/api/acciones', { tipo: 'crear_espacio', ...espacio, pmId: usuarioId });
    setEspacio({ nombre: '', templateId: 'personalizado' });
    setWsId(r.id);
  }
  async function crearProyecto() {
    if (!proyecto.nombre.trim() || !proyecto.fechaEntrega) return;
    await enviar('/api/acciones', { tipo: 'crear_proyecto', workspaceId: data.workspace.id, ...proyecto, fechaEntrega: `${proyecto.fechaEntrega}T18:00:00` });
    setProyecto({ nombre: '', cliente: '', fechaEntrega: '' });
  }
  async function crearElemento() {
    if (!elemento.projectId || !elemento.nombre.trim()) return;
    await enviar('/api/acciones', {
      tipo: 'crear_elemento',
      ...elemento,
      alias: elemento.alias.split(',').map((a) => a.trim()).filter(Boolean),
      responsableId: elemento.responsableId || null,
    });
    setElemento({ ...elemento, nombre: '', alias: '' });
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Panel titulo={`${v.generoProyecto === 'f' ? 'Nueva' : 'Nuevo'} ${v.proyecto.toLowerCase()}`} descripcion={`Lo que entregas a un cliente: con fecha de entrega y ${v.elementos.toLowerCase()}.`}>
        <form className="space-y-3 border-t border-linea p-5" onSubmit={(e) => { e.preventDefault(); crearProyecto(); }}>
          <Campo label="Nombre">
            <input className={entrada} value={proyecto.nombre} onChange={(e) => setProyecto({ ...proyecto, nombre: e.target.value })} required />
          </Campo>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Cliente (opcional)">
              <input className={entrada} value={proyecto.cliente} onChange={(e) => setProyecto({ ...proyecto, cliente: e.target.value })} />
            </Campo>
            <Campo label="Fecha de entrega">
              <input type="date" className={entrada} value={proyecto.fechaEntrega} onChange={(e) => setProyecto({ ...proyecto, fechaEntrega: e.target.value })} required />
            </Campo>
          </div>
          <Boton variante="primario" type="submit">Crear {v.proyecto.toLowerCase()}</Boton>
        </form>
      </Panel>

      <Panel titulo={`Agregar ${v.elemento.toLowerCase()}`} descripcion={`Cada ${v.elemento.toLowerCase()} avanza por las etapas y tiene un responsable.`}>
        <form className="space-y-3 border-t border-linea p-5" onSubmit={(e) => { e.preventDefault(); crearElemento(); }}>
          <Campo label={v.proyecto}>
            <select className={entrada} value={elemento.projectId} onChange={(e) => setElemento({ ...elemento, projectId: e.target.value })} required>
              <option value="">Elige…</option>
              {data.proyectos.map((p) => (
                <option key={p.project.id} value={p.project.id}>
                  {p.project.codigo} {p.project.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Nombre">
              <input className={entrada} value={elemento.nombre} onChange={(e) => setElemento({ ...elemento, nombre: e.target.value })} required />
            </Campo>
            <Campo label="Otras formas de llamarlo (separadas por coma)">
              <input className={entrada} value={elemento.alias} placeholder="ej. banner, portada" onChange={(e) => setElemento({ ...elemento, alias: e.target.value })} />
            </Campo>
            <Campo label="Responsable">
              <select className={entrada} value={elemento.responsableId} onChange={(e) => setElemento({ ...elemento, responsableId: e.target.value })}>
                <option value="">Sin asignar</option>
                {data.personas.filter((p) => p.rol === 'integrante').map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Cantidad">
                <input type="number" min={1} className={entrada} value={elemento.quantity} onChange={(e) => setElemento({ ...elemento, quantity: Number(e.target.value) })} />
              </Campo>
              <Campo label="Peso">
                <input type="number" min={0.5} step={0.5} className={entrada} value={elemento.peso} onChange={(e) => setElemento({ ...elemento, peso: Number(e.target.value) })} />
              </Campo>
            </div>
          </div>
          <Boton variante="primario" type="submit">Agregar {v.elemento.toLowerCase()}</Boton>
        </form>
      </Panel>

      <Panel titulo="Nuevo espacio de trabajo" descripcion="Para otro equipo o negocio, con su propio vocabulario y etapas." className="lg:col-span-2">
        <form className="space-y-3 border-t border-linea p-5" onSubmit={(e) => { e.preventDefault(); crearEspacio(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Nombre">
              <input className={entrada} placeholder="ej. Agencia Brillo" value={espacio.nombre} onChange={(e) => setEspacio({ ...espacio, nombre: e.target.value })} required />
            </Campo>
            <Campo label="Plantilla">
              <select className={entrada} value={espacio.templateId} onChange={(e) => setEspacio({ ...espacio, templateId: e.target.value })}>
                {data.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          <p className="text-xs text-tenue">{data.templates.find((t) => t.id === espacio.templateId)?.descripcion}</p>
          <Boton variante="primario" type="submit">Crear espacio</Boton>
        </form>
      </Panel>
    </div>
  );
}

export function Configuracion({ data }: { data: EstadoApp }) {
  return (
    <div className="space-y-6">
      <Personas data={data} />
      <Crear data={data} />
      <EditarEspacio data={data} />
    </div>
  );
}
