/** Mensaje del PM al bot por su chat (consulta, acción o respuesta a una notificación). */
import { NextResponse } from 'next/server';
import { atenderPm } from '@/core/pmChat';
import { getDb, saveDb } from '@/data/store';

export async function POST(req: Request) {
  const { pmId, text, replyToNotificationId } = (await req.json()) as { pmId: string; text: string; replyToNotificationId?: string };
  if (!text?.trim()) return NextResponse.json({ error: 'Mensaje vacío' }, { status: 400 });
  try {
    const r = await atenderPm(getDb(), pmId, text.trim(), { replyToNotificationId });
    saveDb();
    return NextResponse.json({ ok: true, respuesta: r.text });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
