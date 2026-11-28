/** Qué piezas de producción están activas según las variables de entorno. */
export function loginActivo(): boolean {
  return Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}
