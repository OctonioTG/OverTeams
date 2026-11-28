import { Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';

/** Marco de las pantallas de entrada y registro. */
export function PantallaAcceso({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-2 text-lg font-semibold">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-pino text-white" aria-hidden>
          <Sparkles className="h-4 w-4" />
        </span>
        Over Teams
      </div>
      {children}
    </main>
  );
}
