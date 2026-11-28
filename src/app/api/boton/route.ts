/** Un botón del bot fue presionado (aclaraciones del integrante o confirmaciones del PM). */
import { NextResponse } from 'next/server';
import { resolverAclaracion } from '@/core/pipeline';
import { botonPm } from '@/core/pmChat';
import type { BotonPayload } from '@/core/types';
import { getDb, saveDb } from '@/data/store';

export async function POST(req: Request) {
  const { messageId, personId, payload } = (await req.json()) as { messageId: string; personId: string; payload: BotonPayload };
  const db = getDb();
  const mensaje = db.chat.find((c) => c.id === messageId);
  if (mensaje?.botonesUsados) return NextResponse.json({ ok: false, error: 'Ya se respondió' }, { status: 409 });
  if (mensaje) mensaje.botonesUsados = true;
  const etiqueta = mensaje?.botones?.find((b) => JSON.stringify(b.payload) === JSON.stringify(payload))?.label;
  // La elección aparece en la conversación como respuesta de la persona.
  if (mensaje && etiqueta) {
    db.chat.push({ id: `${messageId}-r`, personId, channel: mensaje.channel, direction: 'in', text: etiqueta, workspaceId: mensaje.workspaceId, createdAt: new Date().toISOString() });
  }
  if (payload.tipo === 'aclarar_proyecto' || payload.tipo === 'aclarar_elemento') await resolverAclaracion(db, payload);
  else await botonPm(db, personId, payload);
  saveDb();
  return NextResponse.json({ ok: true });
}
