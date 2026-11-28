/**
 * Selección de implementación de la SI.
 * Con ANTHROPIC_API_KEY en .env se usa Claude; sin ella, reglas locales (sin internet).
 */
import { claudeDisponible } from './claudeCliente';
import { ClaudePmAssistant } from './claudePmAssistant';
import { ClaudeSiInterpreter } from './claudeSiInterpreter';
import type { SiInterpreter } from './interpreter';
import { MockSiInterpreter } from './mockSiInterpreter';
import { MockPmAssistant, type PmAssistant } from './pmAssistant';

export function getSiInterpreter(): SiInterpreter {
  return claudeDisponible() ? new ClaudeSiInterpreter() : new MockSiInterpreter();
}

/** Mismo patrón para el asistente del chat del PM. */
export function getPmAssistant(): PmAssistant {
  return claudeDisponible() ? new ClaudePmAssistant() : new MockPmAssistant();
}

export function motorSiActivo(): 'reglas' | 'claude' {
  return getSiInterpreter().nombre;
}
