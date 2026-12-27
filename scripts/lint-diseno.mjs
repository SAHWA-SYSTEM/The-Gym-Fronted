#!/usr/bin/env node
/**
 * Lint de diseño (sin dependencias). Dos reglas del sistema de diseño de SAHWA:
 *
 * 1. Colores sueltos (trinquete). Cuenta los colores escritos a mano (#hex, rgb/rgba, hsl/hsla) en los <style>
 *    de los .vue y en los .css, fuera de los archivos de tokens. No cuentan:
 *      - el respaldo de una variable: var(--color-botones, #e04a6d)
 *      - negro y blanco puros (sombras, velos): #000, #fff, rgba(0,0,0,.3), rgba(255,255,255,.1)
 *    El conteo de cada archivo no puede subir respecto a scripts/lint-diseno.base.json, y los archivos nuevos
 *    empiezan en 0. Para colores usa tokens: --ui-* (system.css), --ff-* (tokens.css) o los del tema --color-*.
 *
 * 2. Clases que chocan con Tailwind 4. Tailwind genera utilidades globales para cualquier palabra del código
 *    (.fixed { position: fixed }, .hidden { display: none }, …). Si un componente usa una de esas palabras como
 *    clase propia (la define en su CSS) pero su CSS no fija esa propiedad, la utilidad se cuela y rompe el layout
 *    (le pasó a la etiqueta "Fijo" de Agenda con la clase `fixed`). Esto es error siempre.
 *
 *   node scripts/lint-diseno.mjs               revisa (sale con 1 si hay errores)
 *   node scripts/lint-diseno.mjs --actualizar  reescribe la base con los conteos actuales (solo tras bajar colores)
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const BASE = join(RAIZ, 'scripts', 'lint-diseno.base.json');

/** Archivos donde se DEFINEN los tokens: ahí los colores escritos a mano son correctos. */
export const ARCHIVOS_TOKENS = [
  'src/assets/design/tokens.css',
  'src/assets/design/system.css',
  'src/components/Member/memberTheme.css',
  'src/assets/global-theme.css', // valores por defecto del tema de la sede (--color-*, --bg-*)
];

/** Utilidades de Tailwind que cambian el layout, agrupadas por la propiedad que fijan. */
export const UTILIDADES_TAILWIND = {
  position: ['static', 'fixed', 'absolute', 'relative', 'sticky'],
  display: ['block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid', 'inline-grid', 'hidden', 'contents', 'table', 'flow-root', 'list-item'],
  visibility: ['visible', 'invisible', 'collapse'],
};

const quitarComentarios = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** CSS de un archivo: el contenido de sus <style> si es .vue, todo si es .css. */
export function extraerCss(texto, esVue) {
  if (!esVue) return quitarComentarios(texto);
  const bloques = [...texto.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  return quitarComentarios(bloques.join('\n'));
}

const NEUTRO = /^(#000|#000000|#fff|#ffffff|rgba?\(\s*(0\s*,\s*0\s*,\s*0|255\s*,\s*255\s*,\s*255)\s*(,\s*[\d.]+%?\s*)?\))$/i;
const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\([^)]*\)/g;

/** Cuenta colores escritos a mano, sin contar respaldos de var() ni negro/blanco puros. */
export function contarColores(css) {
  // Respaldos: var(--x, <color>) → se quita el color (puede haber var() anidados en el respaldo).
  const sinRespaldos = css.replace(/(var\(\s*--[\w-]+\s*,\s*)(#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?)\([^)]*\))/g, '$1');
  let n = 0;
  for (const m of sinRespaldos.matchAll(COLOR)) if (!NEUTRO.test(m[0].replace(/\s+/g, ' '))) n++;
  return n;
}

const tokens = (t) => t.split(/\s+/).filter(Boolean);

/**
 * Elementos de la plantilla con sus clases: estáticas (class="") y las cadenas literales de :class="".
 * Se trabaja por elemento porque basta con que CUALQUIER clase del elemento fije la propiedad en el CSS del
 * componente: el CSS propio (sin capa) gana a las utilidades de Tailwind (que viven en @layer).
 */
export function elementosDePlantilla(texto) {
  const inicio = texto.indexOf('<template');
  const fin = texto.lastIndexOf('</template>');
  const plantilla = inicio >= 0 && fin > inicio ? texto.slice(inicio, fin) : '';
  const elementos = [];
  for (const m of plantilla.matchAll(/<[a-zA-Z][\w-]*\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const attrs = m[1];
    const clases = new Set();
    for (const c of attrs.matchAll(/(?<![:\w-])class="([^"]*)"/g)) tokens(c[1]).forEach((x) => clases.add(x));
    for (const c of attrs.matchAll(/:class="([^"]*)"/g)) {
      for (const lit of c[1].matchAll(/'([^']+)'|`([^`$]+)`/g)) tokens(lit[1] || lit[2]).forEach((x) => clases.add(x));
    }
    if (clases.size) elementos.push(clases);
  }
  return elementos;
}

/**
 * Choques con Tailwind: en un elemento, una clase que es utilidad de layout, que el CSS del componente usa como
 * clase propia (tiene reglas con ese nombre) y sin que ninguna regla de las clases de ese elemento fije la
 * propiedad: la utilidad global se aplica y cambia el layout sin que nadie lo haya pedido.
 */
export function choquesTailwind(texto, css) {
  const reglas = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1], cuerpo: m[2] }));
  const reglasDe = (clase) => {
    const patron = new RegExp(`\\.${clase.replace(/[-/\\^$*+?.()|[\]{}:]/g, '\\$&')}(?![\\w-])`);
    return reglas.filter((r) => patron.test(r.selector));
  };
  const choques = [];
  const vistos = new Set();
  for (const clases of elementosDePlantilla(texto)) {
    for (const [propiedad, nombres] of Object.entries(UTILIDADES_TAILWIND)) {
      for (const nombre of nombres) {
        if (!clases.has(nombre) || vistos.has(nombre)) continue;
        if (!reglasDe(nombre).length) continue; // se usa como utilidad de Tailwind a propósito
        const fijaPropiedad = new RegExp(`(^|[;\\s{])${propiedad}\\s*:`);
        const fija = [...clases].some((c) => reglasDe(c).some((r) => fijaPropiedad.test(r.cuerpo)));
        if (!fija) { choques.push({ clase: nombre, propiedad }); vistos.add(nombre); }
      }
    }
  }
  return choques;
}

function archivos(dir) {
  const res = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) res.push(...archivos(ruta));
    else if (/\.(vue|css)$/.test(nombre)) res.push(ruta);
  }
  return res;
}

function principal() {
  const actualizar = process.argv.includes('--actualizar');
  const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : {};
  const conteos = {};
  const errores = [];
  let mejoras = 0;

  for (const ruta of archivos(join(RAIZ, 'src'))) {
    const rel = relative(RAIZ, ruta).split(sep).join('/');
    const texto = readFileSync(ruta, 'utf8');
    const esVue = rel.endsWith('.vue');
    const css = extraerCss(texto, esVue);

    if (esVue) {
      for (const c of choquesTailwind(texto, css)) {
        errores.push(`${rel}: la clase "${c.clase}" choca con la utilidad de Tailwind (fija ${c.propiedad}). Renómbrala (p. ej. "${c.clase}-x" o un nombre en español).`);
      }
    }
    if (ARCHIVOS_TOKENS.includes(rel)) continue;
    const n = contarColores(css);
    if (n) conteos[rel] = n;
    const permitido = base[rel] ?? 0;
    if (n > permitido) {
      errores.push(`${rel}: ${n} colores escritos a mano (máximo ${permitido}). Usa tokens --ui-*/--ff-*/--color-* en lugar de #hex o rgb().`);
    } else if (n < permitido && !actualizar) mejoras++;
  }

  if (actualizar) {
    const ordenado = Object.fromEntries(Object.entries(conteos).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(BASE, JSON.stringify(ordenado, null, 2) + '\n');
    console.log(`lint-diseno: base actualizada (${Object.keys(ordenado).length} archivos, ${Object.values(ordenado).reduce((a, b) => a + b, 0)} colores).`);
  }
  // Al actualizar la base, los conteos de colores dejan de ser error; los choques con Tailwind nunca.
  const pendientes = actualizar ? errores.filter((e) => e.includes('Tailwind')) : errores;
  if (pendientes.length) {
    console.error(`lint-diseno: ${pendientes.length} problema(s):\n  - ${pendientes.join('\n  - ')}`);
    process.exit(1);
  } else {
    const total = Object.values(conteos).reduce((a, b) => a + b, 0);
    console.log(`lint-diseno: OK (${total} colores heredados por migrar${mejoras ? `; ${mejoras} archivo(s) bajaron: corre --actualizar para fijarlo` : ''}).`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) principal();
