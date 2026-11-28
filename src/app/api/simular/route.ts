/**
 * Entrada simulada de cualquier canal. En producción, cada plataforma tendrá
 * su propio webhook (/api/webhooks/<canal>) que hará exactamente esto mismo:
 * adapter.toIncoming(raw) → procesarEvento.
 */
import { NextResponse } from 'next/server';
import { getAdapter } from '@/channels';
import { procesarEvento } from '@/core/pipeline';
import type { ChannelId } from '@/core/types';
import { getDb, saveDb } from '@/data/store';

export async function POST(req: Request) {
  const { channel, raw } = (await req.json()) as { channel: ChannelId; raw: unknown };
  const adapter = getAdapter(channel);
  if (!adapter) return NextResponse.json({ error: `Canal desconocido: ${channel}` }, { status: 400 });
  const db = getDb();
  const resultado = await procesarEvento(db, adapter.toIncoming(raw));
  saveDb();
  return NextResponse.json({ ok: true, estado: resultado.evento.estado, respuesta: resultado.respuesta });
}
