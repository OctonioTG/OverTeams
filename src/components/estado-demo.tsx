'use client';
/**
 * Estado compartido de la demo: espacio de trabajo activo, usuario actual y
 * los datos que se refrescan en vivo (polling cada 1.5 s).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { post } from '@/lib/api';
import type { EstadoDemo } from '@/server/estado';

type Ctx = {
  data: EstadoDemo | null;
  wsId: string | null;
  setWsId: (id: string) => void;
  usuarioId: string | null;
  setUsuarioId: (id: string) => void;
  refrescar: () => Promise<void>;
  enviar: <T = unknown>(url: string, body: unknown) => Promise<T>;
  error: string | null;
};

const DemoContext = createContext<Ctx | null>(null);

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}
function guardar(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento local: solo se pierde la preferencia.
  }
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<EstadoDemo | null>(null);
  const [wsId, setWsIdState] = useState<string | null>(null);
  const [usuarioId, setUsuarioIdState] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<string | null>(null);

  useEffect(() => {
    const ws = leer('rastreador.ws');
    wsRef.current = ws;
    setWsIdState(ws);
    setUsuarioIdState(leer('rastreador.usuario'));
  }, []);

  const refrescar = useCallback(async () => {
    try {
      const r = await fetch(`/api/estado${wsRef.current ? `?ws=${encodeURIComponent(wsRef.current)}` : ''}`, { cache: 'no-store' });
      if (!r.ok) throw new Error(`Error ${r.status}`);
      const nuevo = (await r.json()) as EstadoDemo;
      setData(nuevo);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    refrescar();
    const t = setInterval(refrescar, 1500);
    return () => clearInterval(t);
  }, [refrescar, wsId]);

  // El usuario actual por defecto es el PM del espacio.
  useEffect(() => {
    if (!data) return;
    const valido = data.personas.find((p) => p.id === usuarioId && p.rol === 'pm');
    if (!valido) {
      const pm = data.personas.find((p) => p.rol === 'pm');
      if (pm) setUsuarioIdState(pm.id);
    }
  }, [data, usuarioId]);

  const setWsId = useCallback(
    (id: string) => {
      wsRef.current = id;
      setWsIdState(id);
      guardar('rastreador.ws', id);
      setData((d) => (d ? { ...d, workspace: { ...d.workspace, id } } : d));
      refrescar();
    },
    [refrescar],
  );
  const setUsuarioId = useCallback((id: string) => {
    setUsuarioIdState(id);
    guardar('rastreador.usuario', id);
  }, []);

  const enviar = useCallback(
    async <T,>(url: string, body: unknown) => {
      const r = await post<T>(url, body);
      await refrescar();
      return r;
    },
    [refrescar],
  );

  const value = useMemo(() => ({ data, wsId, setWsId, usuarioId, setUsuarioId, refrescar, enviar, error }), [data, wsId, setWsId, usuarioId, setUsuarioId, refrescar, enviar, error]);
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): Ctx {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemo debe usarse dentro de DemoProvider');
  return ctx;
}
