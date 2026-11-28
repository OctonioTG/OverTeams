import type { ReactNode } from 'react';

/** Marco de las pantallas de entrada, registro y bienvenida: fondo negro con el logo oficial. */
export function PantallaAcceso({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-noche px-4 py-12">
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/overteams-logo-oscuro.svg" alt="Over Teams" className="mx-auto h-12 w-auto sm:h-14" />
        <p className="mt-3 text-sm text-noche-tenue">El avance de tu equipo, en un solo lugar.</p>
      </div>
      {children}
    </main>
  );
}
