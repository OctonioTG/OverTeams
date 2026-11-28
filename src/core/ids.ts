let contador = 0;
/** Identificador corto y único para la demo. */
export function nuevoId(prefijo: string): string {
  contador = (contador + 1) % 1_000_000;
  return `${prefijo}-${Date.now().toString(36)}${contador.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
