/** Utilidades de texto para reconocer frases en mensajes informales en español. */

/** Minúsculas, sin acentos ni signos (conserva # y /). */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9#/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** ¿El texto (normalizado) contiene la frase como palabras completas? */
export function contieneFrase(textoNorm: string, frase: string): boolean {
  const f = normalizar(frase);
  if (!f) return false;
  return ` ${textoNorm} `.includes(` ${f} `);
}

/** Devuelve la frase más larga de la lista que aparezca en el texto. */
export function mejorFrase(textoNorm: string, frases: string[]): string | null {
  let mejor: string | null = null;
  for (const f of frases) {
    if (contieneFrase(textoNorm, f) && (!mejor || normalizar(f).length > normalizar(mejor).length)) mejor = f;
  }
  return mejor;
}

export function contieneAlguna(textoNorm: string, frases: string[]): boolean {
  return frases.some((f) => contieneFrase(textoNorm, f));
}

const NUMEROS: Record<string, number> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20,
};

/** Primer número del texto (dígitos o palabra), ignorando códigos tipo #014 y fracciones 8/12. */
export function extraerNumero(textoNorm: string): number | null {
  const limpio = textoNorm.replace(/#\d+/g, ' ').replace(/\d+\/\d+/g, ' ');
  for (const token of limpio.split(' ')) {
    if (/^\d+$/.test(token)) return Number(token);
    if (token in NUMEROS) return NUMEROS[token];
  }
  return null;
}

/** Palabras significativas (sin artículos ni preposiciones). */
const VACIAS = new Set([
  'el', 'la', 'los', 'las', 'de', 'del', 'a', 'al', 'en', 'y', 'o', 'un', 'una', 'que', 'como', 'va', 'van',
  'me', 'mi', 'se', 'lo', 'le', 'con', 'por', 'para', 'es', 'esta', 'este', 'cual', 'ya', 'hoy',
]);

export function palabrasClave(textoNorm: string): string[] {
  return textoNorm.split(' ').filter((w) => w.length > 1 && !VACIAS.has(w));
}
