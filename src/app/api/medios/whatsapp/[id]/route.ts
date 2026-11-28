/**
 * Muestra en el dashboard una foto o audio recibido por WhatsApp.
 * Meta no da enlaces públicos: se descarga con el token, y solo para miembros del espacio.
 */
import { NextResponse } from 'next/server';
import { descargarMedio, whatsappConfigurado } from '@/channels/whatsappApi';
import { esMiembro } from '@/core/permisos';
import { conDb } from '@/data/store';
import { obtenerSesion, prohibido, rechazarSinSesion, respuestaSinAcceso } from '@/server/sesion';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sinSesion = await rechazarSinSesion();
  if (sinSesion) return sinSesion;
  const { id } = await params;
  const ruta = `/api/medios/whatsapp/${id}`;
  const permitido = await conDb(async (db) => {
    const sesion = await obtenerSesion(db);
    if (sesion.tipo === 'demo') return true;
    if (sesion.tipo !== 'persona') return respuestaSinAcceso(sesion);
    const evento = db.events.find((e) => e.imageUrl === ruta || e.audioUrl === ruta);
    return Boolean(evento && esMiembro(sesion.persona, evento.workspaceId));
  });
  if (permitido instanceof NextResponse) return permitido;
  if (!permitido) return prohibido();
  if (!whatsappConfigurado()) return NextResponse.json({ error: 'WhatsApp no está configurado' }, { status: 404 });

  const medio = await descargarMedio(id);
  if (!medio) return NextResponse.json({ error: 'El archivo ya no está disponible en WhatsApp' }, { status: 404 });
  return new Response(medio.datos, { headers: { 'Content-Type': medio.tipo, 'Cache-Control': 'private, max-age=86400' } });
}
