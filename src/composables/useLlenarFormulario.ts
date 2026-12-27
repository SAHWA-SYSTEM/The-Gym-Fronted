/**
 * Fito llena formularios platicando: «regístrame con nombre Ana Pérez» abre el registro y escribe los datos; en
 * cualquier otra pantalla, «ayúdame a llenar» pregunta campo por campo y «pon el precio en 350» cambia uno.
 * Todo pasa en este dispositivo: lo dictado no viaja al servidor. Fito nunca guarda, solo señala el botón.
 */
import { tx } from '@/composables/useUiLang';
import { enPiezas, limpiarNombre, llano, plano, separarNombre } from '@/utils/dictadoCampos';
import { botonesNuevo, botonFinal, leerCampos, llenarCampo, opcionesDe, senalar, vaciarCampo, type Campo, type TipoCampo } from '@/utils/camposPantalla';
import type { OpcionRespuesta, RespuestaAsistente } from '@/composables/useAsistente';

/** `leer`: lo que se dice en voz alta (sin los botones de ayuda). */
export type RespuestaFormulario = RespuestaAsistente & { leer: string };
interface Destino { existe: (ruta: string) => boolean; estaEn: (ruta: string) => boolean; ir: (ruta: string) => void; aLaVista: () => void }

const CORTESIA = /^(?:(?:oye|hola|hey|ok|okay|fito|por favor|please|quiero que|quiero|quisiera|necesito que|necesito|me puedes|puedes|podrias|ayudame a|ayudame|vamos a|can you|i want to|help me)[\s,]+)+/;
const ALTA = /^(?:registr(?:a|ame|ar|arme|alo|ala|ale|es)|inscrib(?:e|eme|ir|irme|elo|ela)|(?:da|dame|dar|darme|dale|dalo|dala) de alta(?: a)?|agrega(?:me|r)?|anota(?:me|r)?|register|sign up|sign me up|enroll|add)(?![a-z])/;
const SOCIO = /\b(?:soci[oa]s?|clientes?|miembros?|usuari[oa]s?|personas?|alumn[oa]s?|members?|clients?)\b/;
const PERSONAL = /\b(?:personal|emplead[oa]s?|colaborador(?:a|es)?|entrenador(?:a|es)?|coach(?:es)?|recepcionistas?|gerentes?|staff|employees?|trainers?)\b/;
const OTRA_COSA = /\b(?:pagos?|ventas?|productos?|entradas?|asistencias?|clases?|gastos?|cortes?|tareas?|promocion\w*|medidas?|eventos?|sucursal\w*|sedes?|reserva\w*|rutinas?|ejercicios?|notas?|metas?|huellas?|rostro|tarifas?|gimnasios?|payments?|sales?|products?|class(?:es)?|tasks?|check ?ins?)\b/;
const VERBO = /^(?:pon(?:le|me|er|erle|gas|ga)?|cambia(?:le|r|me)?|escribe(?:le|me)?|escribir|llena(?:r|le)?|anota(?:r|le)?|agrega(?:le|r)?|corrige|corregir|coloca(?:r|le)?|selecciona(?:r)?|elige|elegir|marca(?:r)?|set|put|change|write|fill|select|choose)(?![a-z])/;
const AYUDA = /^(?:(?:llena(?:r|me|lo|la)?|completa(?:r)?|rellena(?:r)?|fill|fill in|fill out|complete)(?: (?:el|la|los|las|este|esta|esto|estos|un|the|this|it|formulario|form|campos|fields|datos|pantalla|registro|screen|conmigo|todo))*|(?:con )?(?:el |este |the |this )?(?:formulario|form)|(?:con )?(?:esta|esto|this)(?: pantalla| screen)?|me ayudas (?:a llenar|con (?:esto|esta pantalla|el formulario))(?: \w+){0,2})$/;
const SALTA = /^(?:salta(?:lo|la|r|telo)?|sigue|siguiente|omite(?:lo)?|omitir|despues|no (?:lo |la )?(?:tengo|se|tiene|sabe)|paso|ninguno|skip(?: it)?|next|i don t know)(?: ese| esa| este| esta| campo| por favor)*$/;
const FALTA = /^(?:que (?:mas )?(?:me )?(?:falta|sigue)(?: por llenar)?|cuales faltan|what s (?:left|missing|next))$/;
const LISTO = /^(?:listo|ya|ya quedo|ya esta|es todo|eso es todo|seria todo|termina(?:r|mos|ste)?|ya no|no gracias|cancela(?:r)?|dejalo(?: asi)?|para|detente|done|that s (?:all|it)|stop|cancel)(?: gracias| por favor| fito)*$/;
const GUARDA = /^(?:guarda(?:r|lo|la|me)?|registra(?:r|lo|la)?(?: ya)?|envia(?:r|lo)?|confirma(?:r)?|save(?: it)?|submit)(?: (?:los )?(?:cambios|datos)| changes| ya| por favor)*$/;
const TODO = /^(?:(?:borra|elimina|quita|limpia|vacia)(?:r|lo|los|me|le)*(?: (?:los|lo|las|la|el))? (?:tod[oa]s?|que (?:pusiste|escribiste)|campos|datos|formulario)\b.*|(?:empieza|empezar|empecemos|vuelve a empezar|volver a empezar|comienza)(?: (?:de nuevo|otra vez|desde cero|de cero))?|(?:clear|delete|erase) (?:all|everything).*|start over)$/;
const MAL = /^(?:no )?(?:esta(?:n)? mal|(?:lo |los |la )?(?:pusiste|escribiste|pones|hiciste) mal|te equivocaste|me equivoque|asi no(?: es| era)?|no (?:es|era) asi|that s wrong|wrong)(?: fito)?$/;
const BORRA = /^(?:borra(?:le|r)?|elimina(?:le|r)?|limpia(?:r)?|quita(?:le|r)?|vacia(?:r)?|clear|erase)(?![a-z])/;
const PREGUNTA = /[¿?]|^(?:cuant|cuand|donde|quien|como |cual|que |por que|busca|muestra|ensena|dime|abre|llevame|ve a|how |what |who |when |where |show |open |take me)/;
const RELLENO = /^(?:[\s,;:.]*(?:a|al|un|una|el|la|los|las|su|mi|en|de|y|e|con|nuev[oa]|clientes?|soci[oa]s?|miembros?|personas?|usuari[oa]s?|alumn[oa]s?|emplead[oa]s?|personal|colaborador(?:a)?|llamad[oa]|que se llama|se llama|a nombre de|nombre|campo|datos|estos|siguientes|pon(?:le|me|er|gas|ga)?|quiero que|como|por favor|no|perdon|es|the|my|in|with|new|member|client|staff|employee|named|called|please)(?![a-z0-9]))+[\s,;:.]*/;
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
  for (const h of hallados) if (h.desde >= (cortes[cortes.length - 1]?.hasta ?? 0)) cortes.push(h);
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

const quitar = (texto: string, r: RegExp) => { const m = r.exec(llano(texto.normalize('NFC'))); return m ? texto.normalize('NFC').slice(m[0].length).trim() : texto; };
const limpiar = (texto: string) => quitar(texto.replace(/^[¡!¿\s]+/, ''), CORTESIA);

export function useLlenarFormulario(destino: Destino) {
  let guiando = false;
  let preguntado = '';
  const saltados = new Set<string>();
  /** Campos que Fito llenó: «borra todo» quita solo estos. */
  const escritos = new Set<string>();
  function detener() { guiando = false; preguntado = ''; saltados.clear(); }

  const decir = (texto: string, resto: Partial<RespuestaFormulario> = {}): RespuestaFormulario => ({ texto, leer: texto, ...resto });
  const ayudas = (): OpcionRespuesta[] => [{ texto: tx('Saltar', 'Skip'), mensaje: tx('Salta', 'Skip') }, { texto: tx('Terminar', 'Finish'), mensaje: tx('Listo', 'Done') }];
  const nombreDe = (c: Campo) => (/^[A-ZÁÉÍÓÚÑ]{2,}/.test(c.etiqueta) ? c.etiqueta : c.etiqueta.toLowerCase());
  const enLista = (t: string[]) => (t.length > 1 ? `${t.slice(0, -1).join(', ')} ${tx('y', 'and')} ${t[t.length - 1]}` : t[0] ?? '');

  function pregunta(c: Campo): string {
    switch (c.es) {
      case 'nombres': return tx('¿Cómo se llama?', "What's the name?");
      case 'paterno': return tx('¿Cuál es su apellido paterno?', "What's the last name?");
      case 'materno': return tx('¿Y el apellido materno?', "And the second last name?");
      case 'nacimiento': return tx('¿Qué día nació? Dime día, mes y año.', 'What is the birth date? Say day, month and year.');
      case 'celular': return tx('¿Cuál es el celular, a 10 dígitos?', "What's the 10-digit phone number?");
      case 'correo': return tx('¿Cuál es el correo?', "What's the email?");
      case 'curp': return tx('¿Cuál es la CURP? Si es más fácil, escríbela en su campo y di «sigue».', "What's the CURP? If it's easier, type it in its field and say “next”.");
      default: return c.tipo === 'opcion' || c.tipo === 'lista' ? tx(`¿Qué eliges en ${nombreDe(c)}?`, `What do you choose for ${nombreDe(c)}?`) : tx(`¿Qué pongo en ${nombreDe(c)}?`, `What should I put in ${nombreDe(c)}?`);
    }
  }
  const problema = (c: Campo, tipo: TipoCampo): string => ({
    telefono: tx('El celular lleva 10 dígitos y no los entendí completos.', "The phone number has 10 digits and I didn't get them all."),
    correo: tx('Ese correo no me quedó claro. Dilo así: «ana arroba gmail punto com».', 'I didn\'t get that email. Say it like: “ana at gmail dot com”.'),
    fecha: c.es === 'nacimiento' ? tx('Necesito día, mes y año, como «15 de marzo de 1998».', 'I need day, month and year, like “March 15 1998”.') : tx('No entendí la fecha. Dila así: «3 de enero».', 'I didn\'t get the date. Say it like “January 3”.'),
    hora: tx('No entendí la hora. Dila así: «6 y media de la tarde».', 'I didn\'t get the time. Say it like “6:30 pm”.'),
    curp: tx('Eso no parece una CURP: lleva 18 letras y números. Para cambiar otro dato, dime cuál, como «el nombre es Ana».', 'That doesn\'t look like a CURP: it has 18 letters and numbers. To change something else, tell me which, like “the name is Ana”.'),
    numero: tx(`En ${nombreDe(c)} va un número.`, `${c.etiqueta} needs a number.`),
    opcion: tx(`No encontré esa opción en ${nombreDe(c)}.`, `I couldn't find that option in ${nombreDe(c)}.`),
    lista: tx(`No encontré esa opción en ${nombreDe(c)}.`, `I couldn't find that option in ${nombreDe(c)}.`),
    nombre: tx('No entendí el nombre.', "I didn't get the name."),
    texto: tx('No te entendí.', "I didn't get that."),
  }[tipo]);

  /** Lo que falta: primero lo obligatorio; si el formulario no marca nada, todo lo vacío. */
  function faltantes(campos = leerCampos()): Campo[] {
    const vacios = campos.filter((c) => c.vacio && !saltados.has(c.clave));
    return campos.some((c) => c.requerido) ? vacios.filter((c) => c.requerido) : vacios;
  }
  async function preguntar(c: Campo, antes: string): Promise<RespuestaFormulario> {
    guiando = true;
    preguntado = c.clave;
    destino.aLaVista();
    senalar(c.el);
    const opciones = c.tipo === 'opcion' || c.tipo === 'lista' ? await opcionesDe(c) : [];
    if ((c.tipo === 'opcion' || c.tipo === 'lista') && !opciones.length) { saltados.add(c.clave); return seguir(antes); }
    const texto = [antes, pregunta(c)].filter(Boolean).join(' ');
    const elegibles = opciones.slice(0, 5);
    return decir(texto, { leer: elegibles.length ? `${texto} ${enLista(elegibles)}.` : texto, opciones: [...elegibles.map((o) => ({ texto: o, mensaje: o })), ...ayudas()] });
  }
  async function seguir(antes = ''): Promise<RespuestaFormulario> {
    const falta = faltantes()[0];
    return falta ? preguntar(falta, antes) : cerrar(antes);
  }
  function cerrar(antes = ''): RespuestaFormulario {
    const campos = leerCampos();
    const pendientes = campos.filter((c) => c.vacio && c.requerido).map(nombreDe);
    detener();
    destino.aLaVista();
    const boton = botonFinal();
    if (boton) senalar(boton);
    const toca = boton ? tx(`Revisa los datos y toca «${boton.textContent!.trim()}».`, `Check the details and tap “${boton.textContent!.trim()}”.`) : tx('Revisa los datos antes de guardar.', 'Check the details before saving.');
    return decir([antes, pendientes.length ? tx(`Aún falta ${enLista(pendientes)}.`, `Still missing: ${enLista(pendientes)}.`) : tx('Eso es todo lo necesario.', "That's everything needed."), toca].filter(Boolean).join(' '), { gesto: pendientes.length ? undefined : 'feliz' });
  }

  async function enOtroCampo(menos: Campo, valor: string): Promise<string | null> {
    for (const c of leerCampos()) {
      if (!c.vacio || c.clave === menos.clave || c.tipo === menos.tipo || !['correo', 'fecha', 'curp', 'telefono'].includes(c.tipo)) continue;
      const r = await llenarCampo(c, valor);
      if (!r.problema) { escritos.add(c.clave); return `${nombreDe(c)}: ${r.valor}`; }
    }
    return null;
  }

  /** Escribe lo dicho y cuenta qué quedó y qué no. */
  async function llenar(antes: string, partes: Parte[]): Promise<RespuestaFormulario> {
    const campos = leerCampos();
    const tareas: Parte[] = partes.filter((p) => p.valor);
    const asignado = (es: Campo['es']) => partes.some((p) => p.campo.es === es);
    // «Ana Pérez López» de corrido: se reparte si hay campos de apellido y no los dijo aparte.
    const repartir = ({ campo: c, valor, literal, apellidos }: Parte): Parte[] => {
      const [paterno, materno] = [campos.find((x) => x.es === 'paterno'), campos.find((x) => x.es === 'materno')];
      const limpio = c.tipo === 'nombre' && !literal ? limpiarNombre(valor, c.es === 'nombres') : null;
      if (!limpio) return [{ campo: c, valor }];
      if (c.es === 'nombres' && paterno && !asignado('paterno') && (paterno.vacio || enPiezas(limpio).length > 2)) {
        const [n, p, m] = separarNombre(limpio);
        return [{ campo: c, valor: n }, ...(p ? [{ campo: paterno, valor: p }] : []), ...(m && materno && !asignado('materno') ? [{ campo: materno, valor: m }] : [])];
      }
      // «Apellidos Guadalupe Gutiérrez», o los dos de corrido cuando preguntó el paterno.
      const piezas = enPiezas(limpio);
      if (c.es === 'paterno' && materno && piezas.length === 2 && !asignado('materno') && (apellidos || !partes.length)) return [{ campo: c, valor: piezas[0]! }, { campo: materno, valor: piezas[1]! }];
      return [{ campo: c, valor: limpio }];
    };
    const anterior = campos.find((c) => c.clave === preguntado);
    if (antes && anterior && !partes.some((p) => p.campo.clave === anterior.clave)) tareas.unshift({ campo: anterior, valor: antes });
    const hechos: string[] = [];
    const fallas: { campo: Campo; tipo: TipoCampo }[] = [];
    let ultimo: Campo | null = null;
    const puestos = tareas.flatMap(repartir);
    for (const t of puestos) {
      const campo = leerCampos().find((c) => c.clave === t.campo.clave) ?? t.campo; // elegir algo pudo redibujar la pantalla
      const r = await llenarCampo(campo, t.valor);
      if (r.problema && !partes.length) {
        // Pidió la CURP y le dijeron la fecha: si el dato solo puede ser de otro campo vacío, va ahí.
        const otro = await enOtroCampo(campo, t.valor);
        if (otro) { hechos.push(otro); continue; }
      }
      if (r.problema) fallas.push({ campo, tipo: r.problema });
      else { hechos.push(`${nombreDe(campo)}: ${r.valor}`); saltados.delete(campo.clave); escritos.add(campo.clave); ultimo = campo; }
    }
    // Un segundo nombre que había quedado como apellido: al decir el nombre completo, se quita de ahí.
    const nombre = puestos.find((x) => x.campo.es === 'nombres');
    const apellido = leerCampos().find((c) => c.es === 'paterno' && !c.vacio);
    if (nombre && apellido && !puestos.some((x) => x.campo.es === 'paterno') && escritos.has(apellido.clave) && plano(nombre.valor).split(' ').includes(plano((apellido.el as HTMLInputElement).value))) vaciarCampo(apellido);
    destino.aLaVista();
    const listo = hechos.length ? tx(`Puse ${enLista(hechos)}.`, `I set ${enLista(hechos)}.`) : '';
    const falla = fallas[0];
    if (falla) return preguntarDeNuevo(falla.campo, [listo, problema(falla.campo, falla.tipo)].filter(Boolean).join(' '));
    const sinValor = partes.find((p) => !p.valor); // «cambia el correo», sin decir cuál
    if (sinValor) return preguntar(sinValor.campo, listo);
    if (guiando) return seguir(listo);
    if (ultimo) senalar(ultimo.el);
    return decir(listo, { gesto: 'feliz' });
  }
  async function preguntarDeNuevo(c: Campo, texto: string): Promise<RespuestaFormulario> {
    const r = await preguntar(c, texto);
    const leer = r.leer.slice(r.texto.length);
    return { ...r, texto, leer: texto + leer };
  }

  async function esperarFormulario(ruta: string): Promise<boolean> {
    for (let n = 0; n < 80; n++) {
      if (destino.estaEn(ruta) && leerCampos().length >= 3) return true;
      await new Promise((r) => { window.setTimeout(r, 100); });
    }
    return false;
  }
  function borrarEscrito(): boolean {
    const mios = leerCampos().filter((c) => escritos.has(c.clave) && !c.vacio && vaciarCampo(c));
    escritos.clear();
    return mios.length > 0;
  }
  async function registrar(resto: string, ruta: string): Promise<RespuestaFormulario> {
    if (!destino.estaEn(ruta)) destino.ir(ruta);
    detener();
    borrarEscrito();
    if (!(await esperarFormulario(ruta))) return decir(tx('La pantalla de registro tardó en abrir. Cuando la veas, dime «ayúdame a llenar».', 'The sign-up screen is taking a while. When you see it, say “help me fill this”.'));
    guiando = true;
    const campos = leerCampos();
    const { antes, partes } = partirFrase(resto, campos, true);
    const nombres = campos.find((c) => c.es === 'nombres');
    if (antes && nombres && !partes.some((p) => p.campo === nombres)) partes.unshift({ campo: nombres, valor: antes });
    return partes.length ? llenar('', partes) : seguir(tx('Vamos a llenarlo juntos.', "Let's fill it in together."));
  }
  async function ayudarALlenar(): Promise<RespuestaFormulario | null> {
    saltados.clear();
    if (leerCampos().length) {
      guiando = true;
      const r = await seguir(tx('Claro, vamos uno por uno.', "Sure, let's go one by one."));
      return guiando ? r : decir(tx('Todo está lleno. Dime qué cambio, por ejemplo «cambia el correo».', 'Everything is filled in. Tell me what to change, like “change the email”.'));
    }
    const botones = botonesNuevo();
    if (botones.length === 1) return abrir(botones[0]!);
    if (botones.length > 1) {
      const nombres = botones.slice(0, 5).map((b) => b.textContent!.trim());
      return decir(tx('¿Qué quieres llenar?', 'What do you want to fill in?'), { leer: tx(`¿Qué quieres llenar? ${enLista(nombres)}.`, `What do you want to fill in? ${enLista(nombres)}.`), opciones: nombres.map((n) => ({ texto: n, mensaje: n })) });
    }
    return sinFormulario();
  }
  async function abrir(boton: HTMLButtonElement): Promise<RespuestaFormulario> {
    detener();
    destino.aLaVista();
    boton.click();
    for (let n = 0; n < 20 && !leerCampos().length; n++) await new Promise((r) => { window.setTimeout(r, 100); });
    if (!leerCampos().length) return sinFormulario();
    guiando = true;
    return seguir(tx('Lo abrí. Vamos uno por uno.', "I opened it. Let's go one by one."));
  }
  function sinFormulario(): RespuestaFormulario {
    return decir(tx('Aquí no hay un formulario abierto. Ábrelo y dime «ayúdame a llenar».', 'There is no open form here. Open one and say “help me fill this”.'));
  }

  /** Respuesta de Fito si el mensaje era para llenar algo; null = que lo conteste el servidor. */
  async function atender(mensaje: string): Promise<RespuestaFormulario | null> {
    const dicho = limpiar(mensaje);
    const t = plano(dicho);
    const crudo = llano(dicho);

    const alta = ALTA.exec(crudo);
    if (alta) {
      const resto = dicho.normalize('NFC').slice(alta[0].length).trim();
      const r = plano(resto);
      const inicio = r.split(' ').slice(0, 4).join(' ');
      const ruta = PERSONAL.test(inicio) ? 'register-staff' : 'register-clients';
      const nuevo = PERSONAL.test(inicio) || SOCIO.test(inicio) || /^(?:con|a) (?:el |mi )?nombre\b|\bse llama\b|^llamad[oa]\b|^(?:me )?con (?:los |estos )?(?:datos|siguientes)|^named\b|^with (?:the )?name\b/.test(r)
        || (/^(?:registra|inscrib|da|register|enroll)/.test(alta[0]) && (/^a [a-z]/.test(r) || (/(?:me|rme)$/.test(alta[0]) && !r)));
      // «Registra un pago de Ana» o «inscríbeme a la clase» son otra cosa: las atiende el servidor.
      if (nuevo && !OTRA_COSA.test(inicio) && destino.existe(ruta)) return registrar(resto, ruta);
    }

    if (AYUDA.test(t) || /^(?:llenar|fill)$/.test(t)) return ayudarALlenar();
    const campos = leerCampos();
    if (!campos.length) {
      detener();
      const boton = botonesNuevo().find((b) => plano(b.textContent ?? '') === t); // «Agregar tarifa»: el botón que ve en pantalla
      return boton ? abrir(boton) : null;
    }

    if (TODO.test(t) && (guiando || escritos.size)) {
      const habia = borrarEscrito();
      detener();
      guiando = true;
      return seguir(habia ? tx('Listo, borré lo que puse. Empezamos de nuevo.', "Done, I cleared what I wrote. Let's start over.") : tx('Aún no he escrito nada.', "I haven't written anything yet."));
    }
    if (guiando) {
      if (MAL.test(t)) return decir(tx('Perdón. Dime cuál corrijo, por ejemplo «el nombre es Silvestre Jesús».', 'Sorry. Tell me which one to fix, like “the name is Ana”.'));
      if (SALTA.test(t)) {
        const actual = campos.find((c) => c.clave === preguntado);
        if (actual?.vacio) saltados.add(preguntado);
        return seguir();
      }
      if (LISTO.test(t)) return cerrar();
      if (FALTA.test(t)) {
        const f = faltantes(campos);
        return f[0] ? preguntar(f[0], tx(`Falta ${enLista(f.map(nombreDe))}.`, `Missing: ${enLista(f.map(nombreDe))}.`)) : cerrar();
      }
      if (GUARDA.test(t)) return cerrar(tx('Guardar te toca a ti, para que lo revises antes.', 'Saving is up to you, so you can check it first.'));
    }
    const borra = BORRA.exec(crudo);
    if (borra) {
      const { partes, antes } = partirFrase(dicho.slice(borra[0].length), campos);
      const c = partes.length === 1 && !partes[0]!.valor && !antes ? partes[0]!.campo : null;
      if (c && vaciarCampo(c)) { destino.aLaVista(); senalar(c.el); return decir(tx(`Borré ${nombreDe(c)}.`, `I cleared ${nombreDe(c)}.`)); }
      return null;
    }

    const verbo = VERBO.exec(crudo);
    const { antes, partes } = partirFrase(verbo ? dicho.normalize('NFC').slice(verbo[0].length) : dicho, campos, guiando);
    if (guiando) {
      // El micrófono a veces pone «¿…?» a lo que no es pregunta: cuenta cómo empieza la frase, no los signos.
      const pregunta = PREGUNTA.test(crudo.replace(/[¿?]/g, '')) || (/[¿?]/.test(mensaje) && !partes.length && t.split(' ').length > 4);
      if (partes.length && !pregunta) return llenar(antes, partes);
      if (pregunta || !antes) return null; // pregunta otra cosa a medio llenar: contesta el servidor y luego se sigue
      // La respuesta tal cual: aquí «de la Cruz» es apellido, no relleno.
      return llenar(/^(?:de|del|la|los|las)\s/.test(crudo) ? dicho : antes, []);
    }
    // Sin estar llenando, solo cuenta si es claro: «pon el precio en 350», no «el precio de la mensualidad».
    if (PREGUNTA.test(crudo) || /[¿?]/.test(mensaje) || !partes.length) return null;
    const ajeno = partes.some((p) => /^(?:de|del|of)\s/.test(llano(p.valor)));
    if (ajeno || (antes && verbo)) return null;
    return (verbo && partes.every((p) => p.valor || partes.length === 1)) || (partes.length > 1 && partes.every((p) => p.valor) && !antes) ? llenar('', partes) : null;
  }

  return { atender, detener, guiando: () => guiando, hayFormulario: () => leerCampos().filter((c) => c.vacio).length > 1 };
}
