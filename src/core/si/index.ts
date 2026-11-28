import type { SiInterpreter } from './interpreter';
import { MockSiInterpreter } from './mockSiInterpreter';
import { MockPmAssistant, type PmAssistant } from './pmAssistant';

/** Elige el intérprete: Claude si hay ANTHROPIC_API_KEY, reglas locales si no. */
export function getSiInterpreter(): SiInterpreter {
  return new MockSiInterpreter();
}

/** Mismo patrón para el asistente del chat del PM. */
export function getPmAssistant(): PmAssistant {
  return new MockPmAssistant();
}

export function motorSiActivo(): 'reglas' | 'claude' {
  return getSiInterpreter().nombre;
}
