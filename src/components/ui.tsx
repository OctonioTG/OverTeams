'use client';
import { GitBranch, Globe, Hash, Mail, MessageCircle, Send, Users } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Color, ItemView } from '@/core/estado';
import type { ChannelId } from '@/core/types';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

export const pct = (n: number) => `${Math.round(n * 100)}%`;

export function moneda(n: number): string {
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
}

const COLOR_CHIP: Record<Color, string> = {
  rojo: 'bg-rojo-suave text-rojo',
  amarillo: 'bg-ambar-suave text-ambar',
  verde: 'bg-verde-suave text-verde',
  gris: 'bg-linea/60 text-tenue',
};

export function ChipEstado({ color, children }: { color: Color; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', COLOR_CHIP[color])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}

export function Barra({ valor, color = 'pino', className }: { valor: number; color?: 'pino' | Color; className?: string }) {
  const fondo = { pino: 'bg-pino', rojo: 'bg-rojo', amarillo: 'bg-ambar', verde: 'bg-verde', gris: 'bg-tenue' }[color];
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-linea/70', className)} role="progressbar" aria-valuenow={Math.round(valor * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', fondo)} style={{ width: pct(valor) }} />
    </div>
  );
}

/**
 * Riel de etapas: un segmento por etapa. Terminada = lleno, en curso = rayado
 * (con cantidades, se llena en proporción), pendiente = vacío.
 */
export function RielEtapas({ vista, compacto = false }: { vista: ItemView; compacto?: boolean }) {
  const q = vista.item.quantity;
  return (
    <div className={cx('flex w-full gap-0.5', compacto ? 'h-2' : 'h-3')} aria-label={`Etapa actual: ${vista.etapaActual ?? 'terminado'}`}>
      {vista.filas.map((f) => {
        const parcial = f.status === 'in_progress' && q > 1 ? f.doneCount / q : null;
        return (
          <div key={f.etapa} title={`${f.etapa}: ${f.status === 'done' ? 'terminada' : f.status === 'in_progress' ? (q > 1 ? `${f.doneCount}/${q}` : 'en curso') : 'pendiente'}`} className="relative flex-1 overflow-hidden rounded-[3px] bg-linea/80">
            {f.status === 'done' && <div className="absolute inset-0 bg-pino" />}
            {f.status === 'in_progress' && <div className="rayado absolute inset-y-0 left-0" style={{ width: parcial !== null ? `${Math.max(parcial * 100, 8)}%` : '100%' }} />}
          </div>
        );
      })}
    </div>
  );
}

export function Avatar({ nombre, color, size = 'md' }: { nombre: string; color: string; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', size === 'sm' ? 'h-6 w-6 text-[11px]' : 'h-8 w-8 text-sm')}
      style={{ background: color }}
      aria-hidden
    >
      {nombre.slice(0, 1)}
    </span>
  );
}

const ICONO_CANAL: Record<ChannelId, typeof MessageCircle> = {
  whatsapp: MessageCircle,
  discord: Hash,
  teams: Users,
  telegram: Send,
  email: Mail,
  web: Globe,
  repo: GitBranch,
};
const COLOR_CANAL: Record<ChannelId, string> = {
  whatsapp: '#1f8f5f',
  discord: '#5865f2',
  teams: '#5b5fc7',
  telegram: '#2a9fd6',
  email: '#6b7280',
  web: '#6b7280',
  repo: '#24292f',
};

export function IconoCanal({ canal, className = 'h-4 w-4' }: { canal: ChannelId; className?: string }) {
  const Icono = ICONO_CANAL[canal];
  return <Icono className={className} style={{ color: COLOR_CANAL[canal] }} aria-label={canal} />;
}

export function Boton({ variante = 'normal', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'primario' | 'normal' | 'suave' }) {
  return (
    <button
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50',
        variante === 'primario' && 'bg-pino text-white hover:bg-pino-fuerte',
        variante === 'normal' && 'border border-linea bg-superficie hover:bg-fondo',
        variante === 'suave' && 'text-pino hover:bg-pino-suave',
        className,
      )}
    />
  );
}

export function Panel({ titulo, accion, children, className }: { titulo?: ReactNode; accion?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-lg border border-linea bg-superficie', className)}>
      {(titulo || accion) && (
        <header className="flex items-center justify-between gap-2 border-b border-linea px-4 py-2.5">
          <h2 className="text-sm font-semibold">{titulo}</h2>
          {accion}
        </header>
      )}
      {children}
    </section>
  );
}

/** Texto con formato de chat: *negritas* y saltos de línea. */
export function TextoChat({ texto }: { texto: string }) {
  return (
    <>
      {texto.split('\n').map((linea, i) => (
        <span key={i} className="block min-h-[1em]">
          {linea.split(/(\*[^*]+\*)/g).map((parte, j) =>
            parte.startsWith('*') && parte.endsWith('*') && parte.length > 2 ? <strong key={j}>{parte.slice(1, -1)}</strong> : <span key={j}>{parte}</span>,
          )}
        </span>
      ))}
    </>
  );
}
