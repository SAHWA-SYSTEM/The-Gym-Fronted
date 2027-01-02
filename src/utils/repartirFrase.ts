/** Reparte lo dicho entre los campos del formulario. Funciones puras: no tocan la página. */
import { cifras, comoDias, comoFecha, comoHora, FRASE_DIAS, llano, plano, raices } from './dictadoCampos';
import type { Campo } from './camposPantalla';

export const RELLENO = /^(?:[\s,;:.]*(?:a|al|un|una|el|la|los|las|su|mi|en|de|y|e|con|nuev[oa]|clientes?|soci[oa]s?|miembros?|personas?|usuari[oa]s?|alumn[oa]s?|emplead[oa]s?|personal|colaborador(?:a)?|entrenador(?:a)?|recepcionista|gerente|coach|llamad[oa]|que se llama|se llama|a nombre de|nombre|campo|datos|estos|siguientes|pon(?:le|me|er|gas|ga)?|quiero que|como|por favor|no|perdon|es|the|my|in|with|new|member|client|staff|employee|named|called|please)(?![a-z0-9]))+[\s,;:.]*/;
const COLA = /(?:[\s,;.]+(?:y|e|con|como|para|es|son|va|van|no|perdon|mis|su|sus|el|la|los|las|de|mi|al|en|tambien|ademas|por favor|and|with|his|her|the|my|please))*[\s,;.:¿?¡!]*$/;
const NEXO = /^[\s:=,.]*(?:(?:es|son|sea|seria|debe ser|igual a|va a ser|con|a|en|pon(?:le|me|er|gas|ga)?|escribe|is|to|put)(?![a-z0-9])[\s:,.]*){0,3}/;

/** «Silvestre Jesús EN EL nombre», «… COMO nombre»: el valor va antes del campo. */
const HACIA = /(?:^|[\s,;.])(?:va(?:n)?\s+en|es|son|en|como|para|in|as|for)(?:\s+(?:el|la|los|las|mi|su|the|his|her))?(?:\s+campo(?:\s+del?)?)?\s*$/;
const ARRANQUE = /^(?:[\s,;:.]*(?:y|e|no|perdon|digo|quiero que|pon(?:le|me|er|gas|ga)?|escribe|es|era|and|put)(?![a-z0-9]))*[\s,;:.]*/;
/** «El nombre está mal»: señala el campo, pero no dice qué poner. */
const ESTA_MAL = /^(?:(?:ese|esa|eso|no|ya|lo|la|me|te|hay|un|una|esta|estan|quedo|salio|es|pusiste|equivoque|equivocaste|equivocado|equivocada|error|mal|incorrect[oa]|asi|correct[oa]|corrige(?:lo|la)?|corregir|cambia(?:lo|la|r)?|wrong|incorrect|fix|it|is)\s*)+$/;
export interface Parte { campo: Campo; valor: string; /** Dijo el campo exacto después del valor: va completo, sin repartir apellidos. */ literal?: boolean; /** Dijo «apellido» o «apellidos» sin decir cuál. */ apellidos?: boolean }

function distancia(a: string, b: string): number {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva.push(Math.min(fila[j]! + 1, nueva[j - 1]! + 1, fila[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    fila = nueva;
  }
  return fila[b.length]!;
}
/** El micrófono oye «Parceno» o «Marterdo» por paterno y materno. Solo se acepta tras «en» (con algo dicho antes) o muy parecido tras «apellido». */
function malOidos(t: string, campos: readonly Campo[]) {
  const r = /(^|[^a-z0-9])(en\s+(?:el\s+)?)?(apellido\s+)?([pm]a[a-z]{3,7})(?![a-z0-9])/g;
  const hallados: { campo: Campo; desde: number; hasta: number; exacto: boolean; vago: boolean }[] = [];
  for (let m = r.exec(t); m; m = r.exec(t)) {
    const [, borde = '', en = '', apellido = '', palabra = ''] = m;
    const es = palabra.startsWith('pa') ? 'paterno' : 'materno';
    const d = distancia(palabra, es);
    const campo = campos.find((c) => c.es === es);
    const desde = m.index + borde.length + en.length;
    const conValor = Boolean(en) && /[a-z]{2}/.test(t.slice(0, m.index).replace(/\b(?:no|y|en|el|la)\b/g, ''));
    if (campo && d > 0 && (d <= 1 ? Boolean(en || apellido) : conValor && d <= (apellido ? 3 : 2))) hallados.push({ campo, desde, hasta: desde + apellido.length + palabra.length, exacto: true, vago: false });
  }
  return hallados;
}

/** Parte la frase por los campos que menciona. `antes`: lo dicho sin decir para cuál es. Las posiciones de `llano` y `texto` coinciden. */
export function partirFrase(texto: string, campos: readonly Campo[], guiando = false): { antes: string; partes: Parte[] } {
  texto = texto.normalize('NFC');
  const t = llano(texto);
  const hallados = malOidos(t, campos);
  for (const campo of campos) {
    for (const [n, alias] of campo.alias.entries()) {
      const r = new RegExp(`(^|[^a-z0-9])(${alias.split(' ').join('[^a-z0-9]+')})(?![a-z0-9])`, 'g');
      for (let m = r.exec(t); m; m = r.exec(t)) { hallados.push({ campo, desde: m.index + m[1]!.length, hasta: m.index + m[0].length, exacto: n === 0, vago: /^(?:apellidos?|last names?)$/.test(alias) && campo.es === 'paterno' }); r.lastIndex = m.index + m[0].length; }
    }
  }
  // Gana el nombre más largo; a igual largo, el que se llama exactamente así y, luego, el que está vacío.
  hallados.sort((a, b) => a.desde - b.desde || b.hasta - a.hasta || Number(b.exacto) - Number(a.exacto) || Number(b.campo.vacio) - Number(a.campo.vacio));
  const cortes: typeof hallados = [];
  for (const h of hallados) {
    const previo = cortes[cortes.length - 1];
    if (h.desde < (previo?.hasta ?? 0)) continue;
    // Dentro de un texto largo («mi biografía es… con años de experiencia») no empieza otro campo, salvo tras una coma o una «y».
    if (previo?.campo.el.tagName === 'TEXTAREA' && t.slice(previo.hasta, h.desde).trim() && !/(?:,|\by)\s*(?:(?:con|el|la|los|las|de)\s+)*$/.test(t.slice(previo.hasta, h.desde))) continue;
    cortes.push(h);
  }
  const recortar = (desde: number, hasta: number, inicio: RegExp) => {
    const trozo = t.slice(desde, hasta);
    const a = inicio.exec(trozo)?.[0].length ?? 0;
    const cola = COLA.exec(trozo.slice(a))?.[0].length ?? 0;
    return texto.slice(desde + a, hasta - cola).trim();
  };
  const partes: Parte[] = [];
  /** Hasta dónde ya se usó el texto. */
  let usado = 0;
  let antes = '';
  cortes.forEach((c, i) => {
    const hueco = t.slice(usado, c.desde);
    const fin = cortes[i + 1]?.desde ?? t.length;
    const hacia = HACIA.exec(hueco);
    const previo = hacia ? recortar(usado, usado + hacia.index, usado ? ARRANQUE : RELLENO) : '';
    // «López y en el celular…»: la «y» separa, lo de antes no es del celular.
    let valor = previo && !/(?:^|\s)(?:y|and)\s*$/.test(hueco.slice(0, hacia!.index)) ? previo : '';
    // «No es Jesús, es Gutiérrez»: cuenta lo segundo.
    const noEs = /^[\s:,]*no (?:es|era|son) .+?[\s,;.]+(?:es|sino|son)\s+(?=[a-z0-9])/.exec(t.slice(c.hasta, fin));
    const despues = recortar(c.hasta + (noEs?.[0].length ?? 0), fin, NEXO);
    // «Silvestre, Jesús. Nombres.»: al final y sin decir más.
    if (!valor && guiando && cortes.length === 1 && !despues && !/(?:^|[\s,;.])(?:y|and)(?:\s+(?:el|la|su|the))?\s*$/.test(hueco)) valor = recortar(0, c.desde, RELLENO);
    if (valor) usado = c.hasta;
    else {
      if (!i) antes = recortar(0, c.desde, RELLENO);
      // Si lo que sigue ya es el valor del próximo campo («en el nombre, Ruiz en el apellido»), este queda sin valor.
      valor = despues;
      usado = fin;
    }
    partes.push({ campo: c.campo, valor: ESTA_MAL.test(llano(valor).replace(/[^a-z\s]/g, '')) ? '' : valor, ...(usado === c.hasta && !c.vago ? { literal: true } : {}), ...(c.vago ? { apellidos: true } : {}) });
  });
  if (!cortes.length) antes = recortar(0, t.length, RELLENO);
  return { antes: ESTA_MAL.test(llano(antes)) && cortes.length ? '' : antes, partes };
}

/* ── Una orden completa: «una clase de yoga los lunes a las 7 con 20 lugares» ── */
/** Marca lo que ya se usó, para que lo de un lado no se junte con lo del otro. */
const HUECO = ' ¦ ';
const hueco = (texto: string, desde: number, hasta: number) => `${texto.slice(0, desde)}${HUECO}${texto.slice(hasta)}`;
const SUFIJO = '(?:\\s*(?:a\\.? ?m\\b\\.?|p\\.? ?m\\b\\.?|(?:de|por|en) la (?:manana|tarde|noche|madrugada)|del (?:medio)?dia|horas?\\b|hrs?\\b))';
const HORA = `(?:las? )?(\\d{1,2}(?::\\d{2})?)(${SUFIJO})?`;
const RANGO = new RegExp(`(?:\\b(?:de|desde|entre)\\s+)?${HORA}\\s*(?:a|hasta|y|-)\\s*${HORA}`, 'g');
const A_LAS = new RegExp(`(?:\\b(?:a|desde|sobre|tipo)\\s+)?\\blas? (\\d{1,2}(?::\\d{2})?)(${SUFIJO})?|\\b(\\d{1,2}(?::\\d{2})?)(\\s*(?:am|pm|a\\.m\\.?|p\\.m\\.?))`);
const FECHA = /(?:\b(hasta el|hasta|antes del?|para el|para|del?|el|desde el)\s+)?(\d{1,2} de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?: (?:de |del )(?:\d{4}))?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|pasado manana|hoy|manana|ayer)(?![a-z0-9])/;
const DINERO = /(?:\b(?:a|de|en|por|con|cuesta|vale|son|precio)\s+)?(?:\$\s*(\d+(?:\.\d+)?)(?:\s*(?:pesos|mxn))?|(\d+(?:\.\d+)?)\s*(?:pesos|mxn|varos))(?![a-z0-9])/;
/** «20 lugares»: la unidad dice de qué campo es. */
const UNIDADES: [string, RegExp][] = [
  ['lugares|cupos?|personas|asistentes|spots|people', /cupo|capacidad|personas|lugares|capacity/],
  ['repeticiones|reps?', /^reps|repeticion/], ['series|sets', /^series|^sets/],
  ['segundos(?: de descanso)?', /descanso|rest/], ['minutos(?: de descanso)?', /descanso|minutos|duracion/],
  ['meses|mes|months?', /^mes|meses|months/], ['semanas?|weeks?', /semanas|weeks/], ['dias?|days?', /^dias|^days/], ['anos?', /^edad|^age/],
  ['kilos?|kgs?|kilogramos?', /^peso(?!.*inicial)|^carga|^meta|^weight|^load/], ['centimetros?|cms?', /^altura|^estatura|^height/],
  ['calorias?|kcal', /caloria|calorie/], ['litros?(?: de agua)?', /^agua|^water/], ['visitas|asistencias|veces', /visitas|asistencia/], ['comidas(?: al dia)?', /^comidas/], ['clases', /clases/],
  ['piezas|unidades|units', /existencia|cantidad|piezas|stock|quantity/], ['(?:pesos )?contados?|(?:pesos )?en caja', /contado|counted/], ['(?:pesos )?de fondo', /^fondo|opening/],
];
const NUMERICO = new Set<Campo['tipo']>(['numero', 'texto']);
const escapar = (t: string) => t.split(' ').join('[^a-z0-9]+');
/** ¿Lo que hay justo antes o después de un dato es el nombre de un campo? Entonces ya se sabe de quién es. */
function yaTieneDueno(t: string, desde: number, hasta: number, campos: readonly Campo[]): boolean {
  const alias = campos.flatMap((c) => c.alias).filter(Boolean).map(escapar).join('|');
  if (!alias) return false;
  return new RegExp(`(?:^|[^a-z0-9])(?:${alias})(?:[\\s:]+(?:es|de|a|al|en|con|por|son|sea|va|el|la))*[\\s:]*$`).test(t.slice(0, desde))
    || new RegExp(`^\\s*(?:en|como|para|es) (?:el |la )?(?:${alias})(?![a-z0-9])`).test(t.slice(hasta));
}
/** «Seis y media», «7 y cuarto», «4 series de 12», «3x12»: a una forma que se deja leer. */
export function preparar(dicho: string, ejercicio = false): string {
  const t = cifras(dicho)
    .replace(/(\blas? \d{1,2}) y media\b/gi, '$1:30').replace(/(\blas? \d{1,2}) y cuarto\b/gi, '$1:15').replace(/(\d{1,2}) y media(?= (?:de|a) la)/gi, '$1:30')
    .replace(/(\d) y medi[oa]\b/gi, '$1.5')
    .replace(/(\d+) series (?:de|por) (\d+(?:-\d+)?)(?: (?:repeticiones|reps))?/gi, '$1 series, $2 reps,');
  return ejercicio ? t.replace(/(\d+) ?[x×] ?(\d+(?:-\d+)?)(?: (?:repeticiones|reps))?/gi, '$1 series, $2 reps,') : t;
}

const VAGA = /^(?:otr[oa]s?|ningun[oa]?|elige.*|selecciona.*|tod[oa]s?|sin .*|si|no|libre|other|none|all|general|un|una)$/;
/** La opción que aparece completa dentro de la frase; la más larga si hay varias. */
export function opcionDicha(texto: string, opciones: readonly string[]): { n: number; desde: number; hasta: number } | null {
  const t = llano(texto);
  const palabras = [...t.matchAll(/[a-z0-9¦]+/g)].map((m) => ({ r: m[0] === '¦' ? '¦' : raices(m[0])[0] ?? '', i: m.index, f: m.index + m[0].length })).filter((x) => x.r);
  let mejor: { n: number; desde: number; hasta: number; largo: number } | null = null;
  let empate = false;
  opciones.forEach((o, n) => {
    if (VAGA.test(plano(o))) return;
    // «Clases de fuerza (60 min)»: basta con lo de antes del paréntesis.
    const r = raices(o.replace(/\(.*$/, '')).map((x) => x.replace(/(?<=[a-z]{3})s$/, ''));
    if (!r.length || (r.length === 1 && r[0]!.length < 3)) return;
    for (let k = 0; k + r.length <= palabras.length; k++) {
      if (!r.every((x, j) => palabras[k + j]!.r.replace(/(?<=[a-z]{3})s$/, '') === x)) continue;
      const largo = r.join(' ').length;
      if (!mejor || largo > mejor.largo) { mejor = { n, desde: palabras[k]!.i, hasta: palabras[k + r.length - 1]!.f, largo }; empate = false; } else if (largo === mejor.largo && mejor.n !== n) empate = true;
      break;
    }
  });
  if (empate) return null;
  if (mejor) return mejor;
  // «Con tarjeta»: la primera palabra basta si solo una opción empieza así.
  const inicio = opciones.map((o) => raices(o.replace(/\(.*$/, ''))[0] ?? '');
  for (const [k, x] of palabras.entries()) {
    const n = inicio.indexOf(x.r);
    if (x.r.length > 4 && n >= 0 && !VAGA.test(plano(opciones[n]!)) && inicio.lastIndexOf(x.r) === n && /(?:con|en|por|nivel|tipo)\s*$/.test(t.slice(0, x.i)) && k > 0) return { n, desde: x.i, hasta: x.f };
  }
  return null;
}
/** Quita de la frase una opción ya puesta, salvo que también sea parte del nombre («mensual estudiante»). */
export function quitarOpcion(texto: string, desde: number, hasta: number): string {
  const conector = /(?:^|[\s,¦])(?:(?:en|con|de tipo|tipo|nivel|categoria|como|por|para|a|pago|paga|periodo|es|de|del|los|las|el|la|mis?|sus?)\s+)+$/.exec(llano(texto).slice(0, desde));
  const suelta = /(?:^|[,¦])\s*$/.test(texto.slice(0, desde)) && /^\s*(?:[,¦]|$)/.test(texto.slice(hasta));
  return conector || suelta ? hueco(texto, desde - (conector?.[0].length ?? 0), hasta) : texto;
}

export interface Horario { dia: number; abre: string; cierra: string }
/** «Lunes a viernes de 6 a 22 y los domingos cerrado» → un renglón por día; sin horas = cerrado. */
export function horarioPorDia(dicho: string): Horario[] {
  const t = llano(preparar(dicho));
  const eventos: { i: number; dias?: number[]; horas?: [string, string] | null }[] = [];
  for (const m of t.matchAll(new RegExp(FRASE_DIAS, 'g'))) if (comoDias(m[0]).length) eventos.push({ i: m.index, dias: comoDias(m[0]) });
  const ocupado = [...t.matchAll(new RegExp(FRASE_DIAS, 'g'))].map((m) => [m.index, m.index + m[0].length] as const);
  for (const m of t.matchAll(RANGO)) { const h = rango(m); if (h && !ocupado.some(([a, b]) => m.index >= a && m.index < b && m.index + m[0].length <= b)) eventos.push({ i: m.index, horas: h }); }
  for (const m of t.matchAll(/\b(?:cerrad[oa]s?|cerramos|cierra|cerrar|closed)\b/g)) eventos.push({ i: m.index, horas: null });
  eventos.sort((a, b) => a.i - b.i);
  const salida = new Map<number, Horario>();
  eventos.forEach((e, k) => {
    if (e.horas === undefined) return;
    const antes = eventos[k - 1]?.dias;
    const dias = antes ?? eventos[k + 1]?.dias ?? (eventos.some((x) => x.dias) ? [] : [0, 1, 2, 3, 4, 5, 6]);
    for (const dia of dias) salida.set(dia, { dia, abre: e.horas?.[0] ?? '', cierra: e.horas?.[1] ?? '' });
  });
  return [...salida.values()].sort((a, b) => a.dia - b.dia);
}
/** Las dos horas de un rango; si solo una dice «de la tarde», la otra se acomoda. */
function rango(m: RegExpMatchArray): [string, string] | null {
  const [, h1 = '', s1 = '', h2 = '', s2 = ''] = m;
  const fin = comoHora(`${h2} ${s2}`);
  const solo = !s1 && s2 ? comoHora(`${h1} ${s2}`) : null;
  const inicio = solo && fin && solo < fin ? solo : comoHora(`${h1} ${s1}`);
  return inicio && fin ? [inicio, fin] : null;
}

export interface Reparto { partes: Parte[]; /** Lo que no se pudo colocar. */ sobra: string }
interface Pistas { titulo?: RegExp; suelto?: RegExp; futuro?: boolean }
/** Coloca montos, horas, fechas y cantidades por su forma; lo demás, por el campo que nombre; y lo que queda es el título. */
export function repartirOrden(dicho: string, campos: readonly Campo[], pistas: Pistas = {}): Reparto {
  let r = dicho;
  const partes: Parte[] = [];
  const usado = (c: Campo) => partes.some((p) => p.campo.clave === c.clave);
  const libre = (f: (c: Campo) => boolean) => campos.find((c) => !usado(c) && f(c));
  const poner = (campo: Campo | undefined, valor: string, desde: number, hasta: number): boolean => {
    if (!campo) return false;
    partes.push({ campo, valor, literal: true });
    r = hueco(r, desde, hasta);
    return true;
  };
  const datos = campos.filter((c) => c.tipo !== 'casilla');

  /* Horas. «De 6 a 22» solo si el formulario pide dos. */
  const horas = campos.filter((c) => c.tipo === 'hora');
  if (horas.length >= 2) {
    for (const m of llano(r).matchAll(RANGO)) {
      if (/^\s*(?:pesos|piezas|lugares|kilos|reps|series|personas|de [a-z])/.test(llano(r).slice(m.index + m[0].length)) || yaTieneDueno(llano(r), m.index, m.index + m[0].length, campos.filter((c) => c.tipo === 'numero'))) continue;
      const h = rango(m);
      if (!h) continue;
      partes.push({ campo: horas[0]!, valor: h[0], literal: true }, { campo: horas[1]!, valor: h[1], literal: true });
      r = hueco(r, m.index, m.index + m[0].length);
      break;
    }
  }
  const una = horas.length ? A_LAS.exec(llano(r)) : null;
  if (una && !usado(horas[0]!) && !yaTieneDueno(llano(r), una.index, una.index + una[0].length, horas.slice(1))) poner(horas[0], comoHora(una[0]) ?? una[0], una.index, una.index + una[0].length);

  /* «En el salón 2». */
  const sala = /\b(?:en )?(?:el |la )?((?:salon|sala|cancha|alberca|patio|area|estudio|room)(?: (?:de [a-z]+|[a-z]|\d+|principal|grande|chic[oa]))?)(?![a-z0-9])/.exec(llano(r));
  if (sala) {
    const campo = libre((c) => c.tipo === 'texto' && /ubicacion|^sala|salon|location/.test(plano(c.etiqueta)));
    const desde = sala.index + sala[0].length - sala[1]!.length;
    const dicha = r.slice(desde, sala.index + sala[0].length);
    if (campo) poner(campo, dicha.charAt(0).toUpperCase() + dicha.slice(1), sala.index, sala.index + sala[0].length);
  }

  /* Fechas. */
  for (let n = 0; n < 2; n++) {
    const t = llano(r);
    const m = FECHA.exec(t);
    if (!m || yaTieneDueno(t, m.index, m.index + m[0].length, campos)) break;
    let f = m[2] === 'pasado manana' ? comoFecha('manana') : comoFecha(m[2]!);
    if (f && m[2] === 'pasado manana') { const d = new Date(`${f}T12:00:00`); d.setDate(d.getDate() + 1); f = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
    // «3 de enero» dicho en diciembre es el que viene.
    if (f && pistas.futuro && !/\d{4}/.test(m[2]!) && f < comoFecha('hoy')!) f = `${Number(f.slice(0, 4)) + 1}${f.slice(4)}`;
    const limite = /^(?:hasta|antes)/.test(m[1] ?? '');
    const campo = (limite ? libre((c) => c.tipo === 'fecha' && /limite|fin|termin|hasta|meta|vence/.test(plano(c.etiqueta))) : undefined) ?? libre((c) => c.tipo === 'fecha' && c.es !== 'nacimiento');
    if (!f || !poner(campo, f, m.index, m.index + m[0].length)) break;
  }

  /* «120 de proteína», «20 gramos de grasa». */
  for (const c of campos.filter((x) => x.tipo === 'numero')) {
    if (usado(c)) continue;
    const t = llano(r);
    const m = new RegExp(`(?:\\b(?:con|y|a)\\s+)?(?<![\\d.])(\\d+(?:\\.\\d+)?)\\s*(?:g|gr|gramos|cm|centimetros|kg|kilos|litros|%|por ciento)?\\s+(?:de|en)\\s+(?:la |el )?(?:${c.alias.map(escapar).join('|')})(?![a-z0-9])(?!\\s+(?:de\\s+)?\\d)`).exec(t);
    if (m) poner(c, m[1]!, m.index, m.index + m[0].length);
  }

  /* Cantidades con unidad y dinero. */
  for (const [unidad, campo] of UNIDADES) {
    const t = llano(r);
    const m = new RegExp(`(?:\\b(?:de|con|para|por|en|a|durante|cada)\\s+)?(?<![\\d.])(\\d+(?:[.-]\\d+)?)\\s*(?:${unidad})(?![a-z0-9])`).exec(t);
    if (m && !yaTieneDueno(t, m.index, m.index + m[0].length, datos)) poner(libre((c) => NUMERICO.has(c.tipo) && campo.test(plano(c.etiqueta))), m[1]!, m.index, m.index + m[0].length);
  }
  for (let n = 0; n < 2; n++) {
    const t = llano(r);
    const m = DINERO.exec(t);
    if (!m || yaTieneDueno(t, m.index, m.index + m[0].length, datos.filter((c) => !/^(?:precio|price)/.test(plano(c.etiqueta))))) break;
    if (!poner((pistas.suelto && libre((c) => pistas.suelto!.test(plano(c.etiqueta)))) || libre((c) => c.tipo === 'numero' && /precio|monto|importe|price|amount/.test(plano(c.etiqueta))), (m[1] ?? m[2])!, m.index, m.index + m[0].length)) break;
  }

  /* Los que nombra: «cupo 20», «con costo 12». Cada valor acaba donde empieza lo que ya se usó. */
  const dichos = partirFrase(r, campos.filter((c) => !usado(c) && c.tipo !== 'casilla'));
  const sobras = [dichos.antes];
  for (const p of dichos.partes) {
    const [crudo = '', ...mas] = p.valor.split('¦').map((x) => x.trim());
    // «Costo de 20 y»: sin el «de» ni la «y» que quedaron.
    const valor = crudo.replace(p.campo.tipo === 'numero' ? /^(?:de|del|a|por)\s+/i : /^$/, '').replace(/(?:[\s,;]+(?:y|e|con|por|a|de|and|with))+$/i, '');
    sobras.push(...mas);
    if (valor && !usado(p.campo)) partes.push({ ...p, valor });
  }
  const limpio = (x: string) => { const t = llano(x); const a = RELLENO.exec(t)?.[0].length ?? 0; return x.slice(a, x.length - (COLA.exec(t.slice(a))?.[0].length ?? 0)).trim(); };
  let sobra = sobras.flatMap((x) => x.split('¦')).map(limpio).filter((x) => /[a-z0-9]/.test(llano(x))).join(' ');

  sobra = sobra.replace(/(?:^|\s)que (?:dura|duren?|duran|vale|cuesta|sea|incluye)(?: (?:de|por))?(?: \d+ [a-zñáéíóú]+)?/gi, ' ').trim();
  if (/^(?:(?:al|por|cada|a la)\s+)?(?:mes|semana|dia)$/.test(llano(sobra))) sobra = ''; // «12 visitas al mes»
  const suelto = pistas.suelto && libre((c) => pistas.suelto!.test(plano(c.etiqueta)));
  const numero = suelto ? /(?:^|\s)(?:(?:a|por|de|en|con)\s+)?(\d+(?:\.\d+)?)(?=\s|$)/.exec(sobra) : null;
  if (suelto && numero) { partes.push({ campo: suelto, valor: numero[1]!, literal: true }); sobra = limpio(`${sobra.slice(0, numero.index)} ${sobra.slice(numero.index + numero[0].length)}`); }
  const titulo = pistas.titulo && libre((c) => pistas.titulo!.test(plano(c.etiqueta)) && !['opcion', 'lista', 'dias'].includes(c.tipo));
  // «Por aniversario», en un motivo, es «Aniversario».
  if (titulo && /^(?:motivo|reason)/.test(plano(titulo.etiqueta))) sobra = sobra.replace(/^(?:por|for)\s+/i, '');
  if (titulo && sobra) { partes.push({ campo: titulo, valor: sobra, literal: true }); sobra = ''; }
  return { partes, sobra };
}
/** Casillas que nombra: «con lugar fijo» la marca, «sin lugar fijo» la quita. */
export function casillasDichas(dicho: string, campos: readonly Campo[]): { campo: Campo; valor: string; desde: number; hasta: number }[] {
  const t = llano(dicho);
  return campos.filter((c) => c.tipo === 'casilla').flatMap((campo) => {
    for (const a of campo.alias) {
      const m = new RegExp(`(?:^|[^a-z0-9])((?:(?:con|sin|no|quita(?:le)?|desactiva|activa|marca|pon(?:le)?|que sea|es|y)\\s+(?:(?:el|la|los|las)\\s+)?)*)(${escapar(a)})(?![a-z0-9])`).exec(t);
      if (m) return [{ campo, valor: /\b(?:sin|no|quita|quitale|desactiva)\b/.test(m[1]!) ? 'no' : 'si', desde: m.index, hasta: m.index + m[0].length }];
    }
    return [];
  });
}
