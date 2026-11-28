import { NextResponse } from 'next/server';
import { generarResumen } from '@/core/notificaciones';
import { getDb, saveDb } from '@/data/store';

export async function POST(req: Request) {
  const { workspaceId, pmId } = (await req.json()) as { workspaceId: string; pmId: string };
  const texto = await generarResumen(getDb(), workspaceId, pmId, new Date());
  saveDb();
  return NextResponse.json({ ok: true, texto });
}
