/**
 * Verifica que en el repo solo se use "SI" / "Súper Inteligencia".
 * Busca (sin distinguir mayúsculas, palabras completas) las siglas prohibidas
 * y la frase completa en español e inglés. Las siglas también se detectan como
 * segmento de un identificador en camelCase o snake_case.
 *
 * Las palabras prohibidas se arman por partes para que este archivo no se reporte a sí mismo.
 */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(__dirname, '..');

const SIGLAS = new Set(['i' + 'a', 'a' + 'i']);
const FRASES = ['inteligencia ' + 'artificial', 'artificial ' + 'intelligence'];

/** Nombres técnicos externos permitidos. Se quitan del texto antes de revisar. */
const EXCEPCIONES = ['@anthropic-' + 'a' + 'i/sdk', 'ANTHROPIC_API_KEY', 'ClaudeSiInterpreter'];

const DIRECTORIOS_IGNORADOS = new Set(['node_modules', '.next', '.git', 'out', 'coverage']);
const ARCHIVOS_IGNORADOS = new Set(['package-lock.json', 'next-env.d.ts', 'db.json']);
const EXTENSIONES_BINARIAS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.mp3', '.ogg', '.woff', '.woff2']);

type Hallazgo = { archivo: string; linea: number; texto: string; palabra: string };

function listarArchivos(dir: string): string[] {
  const salida: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    const info = statSync(ruta);
    if (info.isDirectory()) {
      if (!DIRECTORIOS_IGNORADOS.has(nombre)) salida.push(...listarArchivos(ruta));
    } else if (!ARCHIVOS_IGNORADOS.has(nombre) && !EXTENSIONES_BINARIAS.has(path.extname(nombre).toLowerCase())) {
      salida.push(ruta);
    }
  }
  return salida;
}

/** Divide un identificador como `miValorX_otro-dato` en segmentos. */
function segmentos(palabra: string): string[] {
  return palabra
    .split(/[_-]/)
    .flatMap((p) => p.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/))
    .filter(Boolean);
}

function buscarEnTexto(texto: string): { linea: number; palabra: string; texto: string }[] {
  const hallazgos: { linea: number; palabra: string; texto: string }[] = [];
  texto.split('\n').forEach((lineaOriginal, i) => {
    let linea = lineaOriginal;
    for (const ex of EXCEPCIONES) linea = linea.split(ex).join(' ');

    const baja = linea.toLowerCase();
    for (const frase of FRASES) {
      if (baja.includes(frase)) hallazgos.push({ linea: i + 1, palabra: frase, texto: lineaOriginal.trim() });
    }
    // Palabras con letras Unicode; el guion y el guion bajo separan segmentos.
    for (const palabra of linea.match(/[\p{L}\p{N}_-]+/gu) ?? []) {
      for (const seg of segmentos(palabra)) {
        if (SIGLAS.has(seg.toLowerCase())) hallazgos.push({ linea: i + 1, palabra: seg, texto: lineaOriginal.trim() });
      }
    }
  });
  return hallazgos;
}

function principal() {
  const hallazgos: Hallazgo[] = [];
  for (const archivo of listarArchivos(RAIZ)) {
    const rel = path.relative(RAIZ, archivo);
    // También se revisan los nombres de archivos y carpetas.
    for (const h of buscarEnTexto(rel)) hallazgos.push({ archivo: rel, linea: 0, texto: '(nombre de archivo)', palabra: h.palabra });
    for (const h of buscarEnTexto(readFileSync(archivo, 'utf8'))) hallazgos.push({ archivo: rel, ...h });
  }
  // Mensajes de commit: solo los que aún no subes. Los ya publicados en GitHub
  // no se pueden corregir sin reescribir el historial, así que no se revisan.
  try {
    let rango = '';
    try {
      execSync('git rev-parse --abbrev-ref --symbolic-full-name @{upstream}', { cwd: RAIZ, stdio: 'pipe' });
      rango = '@{upstream}..HEAD';
    } catch {
      // Sin rama remota configurada: se revisan todos los commits locales.
    }
    const log = execSync(`git log --format=%B ${rango}`, { cwd: RAIZ, encoding: 'utf8' });
    for (const h of buscarEnTexto(log)) hallazgos.push({ archivo: '(mensajes de commit sin subir)', ...h });
  } catch {
    // Sin git disponible: se omite esta revisión.
  }

  if (hallazgos.length === 0) {
    console.log('✔ Terminología correcta: solo se usa "SI" / "Súper Inteligencia".');
    return;
  }
  console.error(`✘ Se encontraron ${hallazgos.length} usos de terminología no permitida:\n`);
  for (const h of hallazgos) console.error(`  ${h.archivo}:${h.linea}  [${h.palabra}]  ${h.texto}`);
  process.exit(1);
}

principal();
