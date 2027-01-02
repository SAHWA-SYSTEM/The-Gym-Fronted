/**
 * De lo que se dice a lo que va en un campo: «cuarenta y ocho uno…» → teléfono, «ana arroba gmail punto com» → correo,
 * «quince de marzo de mil novecientos noventa y ocho» → fecha. Funciones puras: null = no se entendió.
 */

import { CURP_ESTRUCTURA } from './curp';
import { enMexico } from './region';

/** Minúsculas y sin acentos, letra por letra: conserva el largo para poder cortar el texto original. */
export const llano = (t: string): string => Array.from(t.normalize('NFC'), (c) => (c.length > 1 ? c : c.normalize('NFD').charAt(0).toLowerCase())).join('');
/** Además, solo letras y números separados por un espacio. */
export const plano = (t: string): string => llano(t).replace(/[^a-z0-9]+/g, ' ').trim();

/* ── Números ── */
const lista = (inicio: number, palabras: string): [string, number][] => palabras.split(' ').map((p, i) => [p, inicio + i]);
const UNIDAD = new Map<string, number>([...lista(0, 'cero uno dos tres cuatro cinco seis siete ocho nueve'), ...lista(0, 'zero one two three four five six seven eight nine'), ['un', 1], ['una', 1]]);
const HASTA29 = new Map<string, number>([
  ...lista(10, 'diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'),
  ...lista(10, 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'), ['veintiun', 21],
]);
const DECENA = new Map<string, number>([['treinta', 30], ['cuarenta', 40], ['cincuenta', 50], ['sesenta', 60], ['setenta', 70], ['ochenta', 80], ['noventa', 90], ['twenty', 20], ['thirty', 30], ['forty', 40], ['fifty', 50], ['sixty', 60], ['seventy', 70], ['eighty', 80], ['ninety', 90]]);
const CENTENA = new Map<string, number>([['cien', 100], ['ciento', 100], ['doscientos', 200], ['trescientos', 300], ['cuatrocientos', 400], ['quinientos', 500], ['seiscientos', 600], ['setecientos', 700], ['ochocientos', 800], ['novecientos', 900]]);

/** Un número menor a mil desde la palabra `i`. */
function grupo(p: string[], i: number): [valor: number, sigue: number] | null {
  const inicio = i;
  let v = 0;
  const cien = CENTENA.get((p[i] ?? '').replace(/as$/, 'os'));
  if (cien) { v += cien; i++; }
  const palabra = p[i] ?? '';
  const decena = DECENA.get(palabra);
  if (decena) {
    v += decena; i++;
    const salto = p[i] === 'y' ? 1 : 0;
    const u = UNIDAD.get(p[i + salto] ?? '');
    if (u && (salto || /ty$/.test(palabra))) { v += u; i += salto + 1; }
  } else if (HASTA29.has(palabra)) { v += HASTA29.get(palabra)!; i++; } else if (UNIDAD.has(palabra)) { v += UNIDAD.get(palabra)!; i++; }
  return i > inicio ? [v, i] : null;
}
/** Cambia los números escritos con letra por cifras; lo demás queda igual (en minúsculas y sin acentos). */
export function numerosEnCifras(texto: string): string {
  const p = llano(texto).replace(/([,;])/g, ' $1 ').split(/\s+/).filter(Boolean);
  const salida: string[] = [];
  for (let i = 0; i < p.length;) {
    const g = p[i] === 'mil' ? ([1, i] as [number, number]) : grupo(p, i);
    if (!g) { salida.push(p[i]!); i++; continue; }
    let [v, sigue] = g;
    if (p[sigue] === 'mil') {
      v *= 1000; sigue++;
      const resto = grupo(p, sigue);
      if (resto) { v += resto[0]; sigue = resto[1]; }
    }
    salida.push(String(v));
    i = sigue;
  }
  return salida.join(' ').replace(/(\d) (?:punto|coma|point) (\d)/g, '$1.$2').replace(/(\d) y medi[oa]\b/g, '$1.5');
}
/** Como `numerosEnCifras`, pero respeta mayúsculas, acentos y signos de lo demás; «un», «una» y «uno» sueltos no cambian. */
export function cifras(texto: string): string {
  const crudas = texto.normalize('NFC').split(/\s+/).filter(Boolean);
  const cola = crudas.map((c) => /[,;.:!?]*$/.exec(c)![0]);
  const p = crudas.map((c, i) => llano(c.slice(0, c.length - cola[i]!.length)));
  const salida: string[] = [];
  for (let i = 0; i < p.length;) {
    // Una coma corta el número: «veinte, cinco» son dos.
    let tope = i;
    while (tope < p.length - 1 && !cola[tope]) tope++;
    const parte = p.slice(0, tope + 1);
    const g = parte[i] === 'mil' ? ([1, i] as [number, number]) : grupo(parte, i);
    if (!g || (/^(?:un|una|uno)$/.test(p[i]!) && g[1] === i + 1 && parte[i + 1] !== 'mil')) { salida.push(crudas[i]!); i++; continue; }
    let [v, sigue] = g;
    if (parte[sigue] === 'mil') {
      v *= 1000; sigue++;
      const resto = grupo(parte, sigue);
      if (resto) { v += resto[0]; sigue = resto[1]; }
    }
    salida.push(v + cola[sigue - 1]!);
    i = sigue;
  }
  return salida.join(' ').replace(/(\d) (?:punto|coma) (\d)/gi, '$1.$2').replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
}
export function comoNumero(texto: string): string | null {
  const t = numerosEnCifras(texto).replace(/(\d)\s*,\s*(?=\d{3}(?!\d))/g, '$1').replace(/(\d) (?=000\b)/g, '$1');
  const n = /\d+(?:[.,]\d+)?/.exec(t)?.[0];
  return n ? n.replace(',', '.') : null;
}
/** Teléfono dictado de uno en uno, por pares o de corrido: 10 dígitos en México, de 7 a 15 en los demás países. */
export function comoTelefono(texto: string): string | null {
  const d = numerosEnCifras(texto).replace(/\D/g, '').replace(/^(?:52|521)(?=\d{10}$)/, '');
  return (enMexico() ? d.length === 10 : d.length >= 7 && d.length <= 15) ? d : null;
}

/* ── Correo ── */
export function comoCorreo(texto: string): string | null {
  let t = ` ${llano(texto)} `.replace(/\s+(?:arroba|a roba)\s+/g, '@');
  if (!t.includes('@')) t = t.replace(/ at /, '@');
  t = t.replace(/\s*\b(?:punto|dot)\b\s*/g, '.').replace(/\s*\b(?:guion bajo|underscore)\b\s*/g, '_').replace(/\s*\b(?:guion(?: medio)?|dash)\b\s*/g, '-')
    .replace(/\s+/g, '').replace(/[.,;]+$/, '').replace(/@(gmail|hotmail|outlook|yahoo|icloud|live)(?:com)?$/, '@$1.com');
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(t) ? t : null;
}

/* ── Fechas y horas ── */
const MESES = ['ene|jan', 'feb', 'mar', 'abr|apr', 'may', 'jun', 'jul', 'ago|aug', 'sep|set', 'oct', 'nov', 'dic|dec'].map((m) => new RegExp(`^(?:${m})`));
const mes = (p: string) => MESES.findIndex((m) => m.test(p)) + 1;
const iso = (a: number, m: number, d: number): string | null => {
  const f = new Date(a, m - 1, d);
  return f.getFullYear() === a && f.getMonth() === m - 1 && f.getDate() === d ? `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
};
/** `conAnio`: sin año no sirve (una fecha de nacimiento); si no, se entiende el año en curso. */
export function comoFecha(texto: string, conAnio = false, hoy = new Date()): string | null {
  const t = numerosEnCifras(texto).replace(/\bprimer[oa]?\b/g, '1').replace(/(\d)(?:st|nd|rd|th)\b/g, '$1');
  const dia = /\b(hoy|today)\b/.test(t) ? 0 : /\b(ayer|yesterday)\b/.test(t) ? -1 : /\b(manana|tomorrow)\b/.test(t) ? 1 : null;
  if (dia !== null) return iso(hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate() + dia) ?? comoFechaDe(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dia));
  const anio = (a?: string) => {
    if (!a) return conAnio ? 0 : hoy.getFullYear();
    const n = Number(a);
    return n >= 1000 ? n : n > hoy.getFullYear() % 100 + 10 ? 1900 + n : 2000 + n;
  };
  let m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(t);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(t);
  if (m) return anio(m[3]) ? iso(anio(m[3]), Number(m[2]), Number(m[1])) : null;
  m = /\b(\d{1,2}) (?:de |del )?([a-z]{3,})(?: ?,? ?(?:de |del )?(?:ano )?(\d{2,4}))?\b/.exec(t);
  if (m && mes(m[2]!)) return anio(m[3]) ? iso(anio(m[3]), mes(m[2]!), Number(m[1])) : null;
  m = /\b([a-z]{3,}) (\d{1,2})(?: ?,? ?(\d{4}))?\b/.exec(t);
  if (m && mes(m[1]!)) return anio(m[3]) ? iso(anio(m[3]), mes(m[1]!), Number(m[2])) : null;
  return null;
}
const comoFechaDe = (f: Date) => iso(f.getFullYear(), f.getMonth() + 1, f.getDate());

export function comoHora(texto: string): string | null {
  const t = llano(texto).replace(/\ba\.? ?m\b\.?/g, 'am').replace(/\bp\.? ?m\b\.?/g, 'pm').replace(/ y media\b/g, ' 30').replace(/ y cuarto\b/g, ' 15');
  if (/\b(mediodia|noon)\b/.test(t)) return '12:00';
  const m = /\b(\d{1,2})(?:(?::| y | )(\d{2}))?\b/.exec(numerosEnCifras(t));
  if (!m) return null;
  let h = Number(m[1]);
  if (/\bpm\b|\b(tarde|noche|afternoon|evening)\b/.test(t) && h < 12) h += 12;
  else if (/\bam\b|\b(madrugada|morning)\b/.test(t) && h === 12) h = 0;
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : null;
}

/* ── Días de la semana ── */
const DIAS = ['lunes|mondays?', 'martes|tuesdays?', 'miercoles|wednesdays?', 'jueves|thursdays?', 'viernes|fridays?', 'sabados?|saturdays?', 'domingos?|sundays?'];
const UN_DIA = `(?:${DIAS.join('|')})`;
const diaDe = (p: string) => DIAS.findIndex((d) => new RegExp(`^(?:${d})$`).test(p));
/** «Lunes a viernes», «martes y jueves», «todos los días»… Sirve para buscarlos dentro de una frase ya en `llano`. */
export const FRASE_DIAS = `(?:(?:de |los |las |el |on )*(?:${UN_DIA}(?:\\s*(?:,|y|e|a|al|hasta|and|to|through)?\\s*(?:los |el )?(?=${UN_DIA})${UN_DIA})*|todos los dias|diario|diariamente|toda la semana|entre semana|dias habiles|(?:los )?fin(?:es)? de semana|every day|weekdays|weekends?))(?![a-z0-9])`;
/** Posiciones de los días dichos: 0 = lunes. Vacío si no dijo ninguno. */
export function comoDias(texto: string): number[] {
  const t = llano(texto);
  if (/\b(?:todos los dias|diario|diariamente|toda la semana|every day)\b/.test(t)) return [0, 1, 2, 3, 4, 5, 6];
  const dias = new Set<number>();
  if (/\b(?:entre semana|dias habiles|weekdays)\b/.test(t)) [0, 1, 2, 3, 4].forEach((d) => dias.add(d));
  if (/\b(?:fin(?:es)? de semana|weekends?)\b/.test(t)) [5, 6].forEach((d) => dias.add(d));
  const r = new RegExp(UN_DIA, 'g');
  let anterior: { d: number; fin: number } | null = null;
  for (let m = r.exec(t); m; m = r.exec(t)) {
    const d: number = diaDe(m[0]);
    if (anterior && /^\s+(?:a|al|hasta|to|through)\s+(?:el\s+)?$/.test(t.slice(anterior.fin, m.index))) for (let x: number = anterior.d; x !== d; x = (x + 1) % 7) dias.add(x);
    dias.add(d);
    anterior = { d, fin: m.index + m[0].length };
  }
  return [...dias].sort((a, b) => a - b);
}

/* ── Nombres ── */
const PARTICULA = /^(?:de|del|la|las|los|y|da|van|von)$/;
/** Segundos nombres comunes: «Juan Carlos» y «María José» son un nombre, no nombre y apellido. */
const SEGUNDOS = new Set('carlos jose maria luis angel antonio alberto eduardo fernando manuel miguel jesus guadalupe elena isabel fernanda alejandra alejandro andres daniel david enrique francisco javier jorge juan pablo pedro rafael ricardo roberto alfonso arturo ernesto gabriel gabriela carmen rosa teresa patricia sofia valentina paola andrea cristina beatriz adriana ana laura lucia luisa victoria emilio esteban ivan oscar raul ruben sergio alicia camila daniela karla monica silvia sandra veronica yolanda mariana natalia regina renata ximena silvestre salvador ignacio felipe santiago sebastian mateo diego hugo jaime joaquin julian julio marcos mario martin mauricio nicolas omar rodrigo samuel tomas vicente guillermo gerardo gustavo hector humberto ismael israel armando benjamin cesar edgar elias emmanuel enrique ernesto ezequiel fabian federico alma araceli berenice blanca brenda carolina cecilia clara claudia concepcion dolores edith esperanza esther eugenia fatima gloria guadalupe irene itzel ivonne jazmin jessica josefina juana julia leticia lilia lizbeth lourdes luz magdalena margarita mariela marisol martha mercedes miriam nancy norma olivia pilar raquel rocio rosario ruth sara susana vanessa viridiana'.split(' '));
export const conMayusculas = (t: string): string => t.trim().split(/\s+/).map((p, i) => (i && PARTICULA.test(p.toLowerCase()) ? p.toLowerCase() : p.charAt(0).toLocaleUpperCase('es') + (p === p.toLocaleUpperCase('es') ? p.slice(1).toLocaleLowerCase('es') : p.slice(1)))).join(' ');
/** Palabras de un nombre con «de la», «del»… pegadas a la que sigue. */
export function enPiezas(texto: string): string[] {
  const piezas: string[] = [];
  let junta = '';
  for (const p of conMayusculas(texto).split(' ')) {
    if (/^(?:de|del|la|las|los|y|da|van|von)$/i.test(p) && (piezas.length || /^(?:de|del|la)$/i.test(p))) { junta += `${piezas.length || junta ? p.toLowerCase() : p} `; continue; }
    piezas.push(junta + p);
    junta = '';
  }
  return piezas;
}
/** Palabras que nunca son parte de un nombre: si aparecen, la persona estaba diciendo otra cosa. */
const NO_ES_NOMBRE = /\b(?:que|puedes|quiero|todo|todos|elimina\w*|borra\w*|quita\w*|cambia\w*|corrige\w*|mal|porque|como|donde|cuando|cual|no|si|esta|estan|esto|eso|pusiste|campo|nombres?|apellidos?|curp|correo|the|what|wrong|delete|change)\b/;
/** Lo dictado para un nombre, sin signos ni «pon», «se llama»… `null` si no parece un nombre. */
export function limpiarNombre(texto: string, dePila = false): string | null {
  let t = texto.normalize('NFC').replace(/[^\p{L}\d\s'’-]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const quitar = (r: RegExp) => { const m = r.exec(llano(t)); if (m) t = (t.slice(0, m.index) + t.slice(m.index + m[0].length)).trim(); };
  quitar(/^(?:(?:y|e|a|es|son|no|pon|ponle|ponme|poner|escribe|se llama|and|put)\s+)+/);
  quitar(/(?:\s+(?:y|e|en|como|para|es|and|in|as))+$/);
  if (dePila) t = t.replace(/\s+(?:y|e|and)\s+/gi, ' '); // «Silvestre y Jesús»: son dos nombres
  return !t || /\d/.test(t) || t.split(' ').length > 7 || NO_ES_NOMBRE.test(llano(t)) ? null : t;
}
/** CURP dictada o escrita; solo si tiene la forma de una CURP (18 letras cualesquiera no lo son). */
export function comoCurp(texto: string): string | null {
  for (const t of [llano(texto), numerosEnCifras(texto)]) {
    const x = t.replace(/[^a-z0-9]/g, '').toUpperCase().slice(-18);
    if (CURP_ESTRUCTURA.test(x)) return x;
  }
  return null;
}
/** «Juan Carlos de la Cruz López» → nombre, apellido paterno y materno. */
export function separarNombre(texto: string): [nombre: string, paterno: string, materno: string] {
  const piezas = enPiezas(texto);
  let nombres = piezas.length >= 4 ? piezas.length - 2 : 1;
  while (piezas.length < 4 && nombres < piezas.length && SEGUNDOS.has(llano(piezas[nombres]!))) nombres++;
  return [piezas.slice(0, nombres).join(' '), piezas[nombres] ?? '', piezas.slice(nombres + 1).join(' ')];
}

/* ── Elegir de una lista ── */
const RAIZ: [RegExp, string][] = [[/^(?:mes|mensual\w*|monthly|month)$/, 'mes'], [/^(?:semana\w*|week\w*)$/, 'semana'], [/^(?:dia|diari[oa]|daily|day)$/, 'dia'], [/^(?:quincena\w*|biweekly)$/, 'quincena'], [/^(?:ano|anual\w*|yearly|annual)$/, 'ano'], [/^(?:recepcion\w*)$/, 'recepcion'], [/^(?:entrenador\w*|coach\w*)$/, 'coach'], [/^(?:efectivo|cash)$/, 'efectivo'], [/^(?:tarjeta|card)$/, 'tarjeta']];
export const raices = (t: string): string[] => plano(t).split(' ').filter((p) => p && !/^(?:el|la|los|las|un|una|de|con|por|en|the|with|by)$/.test(p)).map((p) => RAIZ.find(([r]) => r.test(p))?.[1] ?? p);
/** Posición de la opción que más se parece; -1 si ninguna o si hay empate. */
export function cualOpcion(dicho: string, opciones: readonly string[]): number {
  const d = raices(dicho);
  if (!d.length) return -1;
  const exacta = opciones.findIndex((o) => raices(o).join(' ') === d.join(' '));
  if (exacta >= 0) return exacta;
  const puntos = opciones.map((o) => { const r = raices(o); return d.filter((x) => r.some((y) => y === x || (x.length > 3 && y.startsWith(x)))).length; });
  const mejor = Math.max(...puntos);
  return mejor >= Math.ceil(d.length / 2) && mejor > 0 && puntos.filter((x) => x === mejor).length === 1 ? puntos.indexOf(mejor) : -1;
}
