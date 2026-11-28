'use client';
import { UserButton } from '@clerk/nextjs';
import { RotateCcw, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDemo } from './estado-demo';
import { cx } from './ui';

export function Encabezado() {
  const { data, setWsId, usuarioId, setUsuarioId, enviar } = useDemo();
  const ruta = usePathname();
  const pms = data?.personas.filter((p) => p.rol === 'pm') ?? [];

  async function reiniciar() {
    if (!confirm('¿Restaurar los datos de ejemplo? Se perderán los mensajes de esta sesión.')) return;
    await enviar('/api/reiniciar', {});
  }

  return (
    <header className="sticky top-0 z-30 border-b border-linea bg-superficie/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
        <Link href="/demo" className="flex items-center gap-2 font-semibold">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-pino text-white" aria-hidden>
            <Sparkles className="h-4 w-4" />
          </span>
          <span>Over Teams</span>
        </Link>

        <nav className="flex gap-1 text-sm" aria-label="Secciones">
          {[
            ['/demo', 'Demo'],
            ['/dashboard', 'Dashboard'],
          ].map(([href, label]) => (
            <Link key={href} href={href} className={cx('rounded-md px-2.5 py-1', ruta.startsWith(href) ? 'bg-pino-suave font-medium text-pino' : 'text-tenue hover:text-tinta')}>
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5">
            <span className="text-tenue">Espacio</span>
            <select
              className="max-w-[220px] rounded-md border border-linea bg-superficie px-2 py-1 font-medium"
              value={data?.workspace.id ?? ''}
              onChange={(e) => setWsId(e.target.value)}
            >
              {data?.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.nombre}
                </option>
              ))}
            </select>
          </label>
          {!data?.login && (
          <label className="flex items-center gap-1.5">
            <span className="text-tenue">Viendo como</span>
            <select className="rounded-md border border-linea bg-superficie px-2 py-1" value={usuarioId ?? ''} onChange={(e) => setUsuarioId(e.target.value)}>
              {pms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} (PM)
                </option>
              ))}
            </select>
          </label>
          )}
          <span
            className="hidden items-center gap-1 rounded-full bg-pino-suave px-2.5 py-1 text-xs text-pino md:inline-flex"
            title={data?.motor === 'claude' ? 'La Súper Inteligencia (SI) usa Claude' : 'La Súper Inteligencia (SI) usa reglas locales; agrega ANTHROPIC_API_KEY para usar Claude'}
          >
            <Sparkles className="h-3 w-3" aria-hidden />
            SI: {data?.motor === 'claude' ? 'Claude' : 'reglas locales'}
          </span>
          {data?.login ? (
            <UserButton />
          ) : (
          <button onClick={reiniciar} className="rounded-md p-1.5 text-tenue hover:bg-fondo hover:text-tinta" title="Restaurar datos de ejemplo" aria-label="Restaurar datos de ejemplo">
            <RotateCcw className="h-4 w-4" />
          </button>
          )}
        </div>
      </div>
    </header>
  );
}
