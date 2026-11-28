'use client';
/** Primer acceso: el usuario aún no pertenece a ningún espacio de trabajo. */
import { UserButton, useUser } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PantallaAcceso } from '@/components/PantallaAcceso';
import { Boton } from '@/components/ui';
import { TEMPLATES } from '@/core/templates';
import { post } from '@/lib/api';

export default function Bienvenida() {
  const { user } = useUser();
  const router = useRouter();
  const [nombre, setNombre] = useState('');
  const [templateId, setTemplateId] = useState('carpinteria');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const correo = user?.primaryEmailAddress?.emailAddress;

  async function enviar(body: unknown) {
    setEnviando(true);
    setError(null);
    try {
      await post('/api/bienvenida', body);
      router.replace('/dashboard');
    } catch (e) {
      setError((e as Error).message);
      setEnviando(false);
    }
  }

  return (
    <PantallaAcceso>
      <div className="w-full max-w-md space-y-5 rounded-lg border border-linea bg-superficie p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold">Te damos la bienvenida{user?.firstName ? `, ${user.firstName}` : ''}</h1>
            <p className="mt-1 text-sm text-tenue">
              {correo ? <>Tu correo <strong>{correo}</strong> todavía no pertenece a ningún espacio de trabajo.</> : 'Tu cuenta todavía no pertenece a ningún espacio de trabajo.'} Si tu equipo ya usa Over Teams, pide a tu PM que te agregue con este correo.
            </p>
          </div>
          <UserButton />
        </div>

        <form
          className="space-y-3 border-t border-linea pt-5"
          onSubmit={(e) => {
            e.preventDefault();
            enviar({ tipo: 'crear_espacio', nombre, templateId });
          }}
        >
          <h2 className="text-sm font-semibold">Crear mi espacio de trabajo</h2>
          <label className="block text-sm">
            <span className="text-tenue">Nombre del equipo o negocio</span>
            <input className="mt-1 w-full rounded-md border border-linea px-2 py-1.5" placeholder="ej. Carpintería El Roble" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="text-tenue">Tipo de equipo</span>
            <select className="mt-1 w-full rounded-md border border-linea px-2 py-1.5" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-tenue">{TEMPLATES.find((t) => t.id === templateId)?.descripcion}</span>
          </label>
          <Boton variante="primario" type="submit" disabled={enviando} className="w-full">
            Crear espacio
          </Boton>
        </form>

        <div className="border-t border-linea pt-5">
          <h2 className="text-sm font-semibold">¿Solo quieres conocerlo?</h2>
          <p className="mt-1 text-sm text-tenue">Entra como PM a los espacios de ejemplo (carpintería, software y escolar).</p>
          <Boton className="mt-3 w-full" disabled={enviando} onClick={() => enviar({ tipo: 'ejemplos' })}>
            Ver los espacios de ejemplo
          </Boton>
        </div>
        {error && <p className="text-sm text-rojo">{error}</p>}
      </div>
    </PantallaAcceso>
  );
}
