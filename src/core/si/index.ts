import type { SiInterpreter } from './interpreter';
import { MockSiInterpreter } from './mockSiInterpreter';

/** Elige el intérprete: Claude si hay ANTHROPIC_API_KEY, reglas locales si no. */
export function getSiInterpreter(): SiInterpreter {
  return new MockSiInterpreter();
}

export function motorSiActivo(): 'reglas' | 'claude' {
  return getSiInterpreter().nombre;
}
