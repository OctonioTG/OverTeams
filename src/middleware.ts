/**
 * Clerk lee la sesión en cada petición. La protección se hace en cada página
 * (server/acceso.ts) y en cada ruta de la API (server/sesion.ts), no por rutas aquí.
 * Sin claves de Clerk, la app funciona como demo abierta.
 */
import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const conLogin = Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export default conLogin ? clerkMiddleware() : () => NextResponse.next();

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
