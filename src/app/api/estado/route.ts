import { NextResponse } from 'next/server';
import { getDb } from '@/data/store';
import { construirEstado } from '@/server/estado';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  const ws = new URL(req.url).searchParams.get('ws');
  return NextResponse.json(construirEstado(getDb(), ws));
}
