/**
 * Los campos del formulario que está a la vista, sea cual sea la pantalla: se leen de la página (etiqueta, tipo y si es
 * obligatorio) y se llenan como si la persona los hubiera escrito. Nunca se leen contraseñas ni archivos, y aquí no hay
 * nada que guarde o envíe: eso lo toca la persona.
 *
 * Lo que la página no dice sola se marca en la plantilla:
 *   data-fito="no"        nada de aquí (interruptores que guardan al tocarlos)
 *   data-fito="llenar"    aquí las casillas esperan al botón de guardar (en una ventana ya se entiende)
 *   data-fito="hora"      reloj propio; recibe el evento `fito-poner` con «18:30» y dice su valor en data-valor
 *   data-fito="dias"      recibe `fito-poner` con las posiciones de los días (0 = lunes)
 *   data-fito="opciones"  botones de los que se elige uno
 *   data-fito="persona"   buscador con sus resultados (botones o casillas)
 *   data-fito="final"     el botón que guarda, si su texto no lo dice
 * data-etiqueta y data-fito-alias («multa|recargo») dan el nombre del campo y otras formas de decirlo.
 */
import { regionActual } from '@/utils/region';
import { nextTick } from 'vue';
import { tx } from '@/composables/useUiLang';
import { comoCorreo, comoCurp, comoFecha, comoHora, comoNumero, comoTelefono, comoDias, conMayusculas, cualOpcion, limpiarNombre, llano, plano } from './dictadoCampos';

export type TipoCampo = 'texto' | 'nombre' | 'curp' | 'numero' | 'telefono' | 'correo' | 'fecha' | 'hora' | 'opcion' | 'lista' | 'casilla' | 'dias' | 'persona';
export type Significado = 'nombres' | 'paterno' | 'materno' | 'nacimiento' | 'celular' | 'correo' | 'curp' | 'altura' | '';
export interface Campo { el: HTMLElement; clave: string; tipo: TipoCampo; etiqueta: string; es: Significado; alias: string[]; requerido: boolean; vacio: boolean }

const visible = (el: HTMLElement) => el.checkVisibility?.() ?? true;
const FUERA = '.asis-raiz, .asis-flota, nav, [aria-hidden="true"], [inert]';
const CONTROLES = 'input, textarea, select, [role="radiogroup"], button[aria-haspopup="listbox"]';
const LEIBLES = `${CONTROLES}, [role="group"], [contenteditable="true"], [data-fito="hora"], [data-fito="dias"], [data-fito="opciones"], [data-fito="persona"]`;
const NO_LEER = /^(?:password|file|hidden|search|checkbox|radio|range|color|button|submit|reset|image)$/;

/** ¿Hay una ventana, aunque todavía esté cargando? */
export const hayVentana = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].some((d) => !d.closest('.asis-raiz') && visible(d));
/** El diálogo de encima, si tiene algo que llenar; `raizVisible`: ese o, si no hay, la pantalla. */
export function ventanaAbierta(): HTMLElement | undefined {
  const dialogos = [...document.querySelectorAll<HTMLElement>('[role="dialog"], .modal-wrapper')].filter((d) => !d.closest('.asis-raiz') && visible(d) && d.querySelector(`${CONTROLES}, [data-fito]`));
  return dialogos[dialogos.length - 1];
}
export function raizVisible(): HTMLElement {
  return ventanaAbierta() ?? document.querySelector<HTMLElement>('main') ?? document.body;
}

function textoDe(nodo: Element | null | undefined): string {
  if (!nodo) return '';
  const copia = nodo.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('input, select, textarea, button, small, em, i, svg, ul, .req, .opt, .badge, .ff-ui-field__req, .lv-msg').forEach((x) => x.remove());
  return (copia.textContent ?? '').replace(/\((?:opcional|optional)\)|\*/gi, '').replace(/\s+/g, ' ').replace(/[\s:$]+$/, '').trim();
}
function etiquetaDe(el: HTMLElement, raiz: HTMLElement): { texto: string; nodo: Element | null } {
  const escrita = el.dataset.etiqueta ?? (el.getAttribute('type') === 'checkbox' ? '' : el.closest<HTMLElement>('[data-etiqueta]:not([data-fito])')?.dataset.etiqueta);
  if (escrita) return { texto: escrita, nodo: null };
  const ids = el.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)).find(Boolean) ?? null;
  const propia = ids ?? (el as HTMLInputElement).labels?.[0] ?? null;
  if (propia && textoDe(propia)) return { texto: textoDe(propia), nodo: propia };
  // Sin `for`: la etiqueta del bloque, siempre que el bloque sea de un solo campo.
  for (let p = el.parentElement, n = 0; p && p !== raiz && n < 4; p = p.parentElement, n++) {
    if (p.querySelectorAll(CONTROLES).length > 1 && !(el.getAttribute('role') === 'radiogroup' && p.querySelectorAll('[role="radiogroup"], input:not([type="radio"]), select, textarea').length === 1)) break;
    const l = p.querySelector(':scope > label, :scope > .label');
    if (l && textoDe(l)) return { texto: textoDe(l), nodo: l };
  }
  // «Nivel: Principiante» dice el valor; «Lunes: abre», en una hora, es parte del nombre.
  const aria = el.getAttribute('aria-label')?.replace(/:(.*)$/, (el as HTMLInputElement).type === 'time' ? '$1' : '').trim();
  return { texto: aria || (el as HTMLInputElement).placeholder || '', nodo: null };
}

/** Otras formas de nombrar un campo según su etiqueta. */
const SENTIDOS: [RegExp, Significado, string[]][] = [
  [/^(?:apellido paterno|primer apellido|paternal|last name|first last name)/, 'paterno', ['apellido paterno', 'primer apellido', 'paterno', 'apellidos', 'apellido', 'last names', 'last name']],
  [/^(?:apellido materno|segundo apellido|maternal|second last name)/, 'materno', ['apellido materno', 'segundo apellido', 'materno', 'second last name']],
  [/^(?:nombres?(?: s)?|nombre completo|names?(?: s)?|first names?|full name)$/, 'nombres', ['nombres', 'nombre completo', 'nombre', 'se llama', 'first name', 'name']],
  [/nacimiento|birth/, 'nacimiento', ['fecha de nacimiento', 'nacimiento', 'nacio el', 'nacio', 'nacida el', 'nacido el', 'nacida', 'nacido', 'cumpleanos', 'birth date', 'birthday', 'date of birth']],
  [/celular|telefono|phone|movil/, 'celular', ['numero de celular', 'numero de telefono', 'celular', 'telefono', 'cel', 'cellphone', 'phone number', 'phone']],
  [/correo|e ?mail/, 'correo', ['correo electronico', 'correo', 'e mail', 'email', 'mail']],
  [/^curp\b/, 'curp', ['curp']],
  [/^(?:altura|estatura|height)/, 'altura', ['altura', 'estatura', 'mide', 'height']],
  [/^(?:peso|weight)/, '', ['peso', 'pesa', 'weight']],
  [/^(?:tarifa|plan|paquete)|enrollment rate/, '', ['tarifa de inscripcion', 'tarifa', 'paquete', 'plan', 'rate']],
  [/^periodo|period$/, '', ['periodo', 'period']],
  [/metodo de pago|payment method/, '', ['metodo de pago', 'forma de pago', 'paga con', 'payment method']],
  [/^(?:folio|referenc)/, '', ['folio', 'referencia', 'reference']],
  [/^(?:precio|price)/, '', ['precio', 'price']], [/^(?:costo|cost)/, '', ['costo', 'cost']],
  [/^(?:cupo|capacidad|capacity)/, '', ['cupo', 'capacidad', 'lugares', 'capacity']],
  [/inicio|start/, '', ['hora de inicio', 'empieza', 'inicia', 'inicio', 'start']], [/^(?:hora de )?(?:fin|termino)\b|end time/, '', ['hora de fin', 'termina', 'fin', 'end']],
  [/^(?:hora de )?entrada|entry/, '', ['hora de entrada', 'entra', 'entrada']], [/^(?:hora de )?salida|exit/, '', ['hora de salida', 'sale', 'salida']],
  [/^(?:descripcion|description)/, '', ['descripcion', 'description']], [/^(?:especialidad|specialty)/, '', ['especialidad', 'specialty']],
  [/^(?:rol|puesto|role)\b/, '', ['rol', 'puesto', 'role']], [/^(?:codigo postal|cp|postal code)/, '', ['codigo postal', 'postal code']],
  [/^nombre\b|\bname$/, '', ['nombre', 'name']], [/^(?:existencias?|stock|piezas)/, '', ['existencias', 'piezas', 'stock']],
];

const DIA_CORTO = /^(?:lun|mar|mie|jue|vie|sab|dom|mon|tue|wed|thu|fri|sat|sun)/;
const nombreDia = (b: Element) => plano(b.getAttribute('title') || b.getAttribute('aria-label') || b.textContent || '');
const botonesDe = (el: HTMLElement) => [...el.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled && (el.dataset.fito === 'opciones' || b.hasAttribute('aria-pressed')));
/** Lo que se puede tocar en un `data-fito="persona"`: resultados de la búsqueda o casillas con nombre. */
/** El texto con espacios entre sus partes: «LH» y «Luis» no se pegan. */
const enPartes = (x: Element) => { const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); const t: string[] = []; while (w.nextNode()) t.push(w.currentNode.textContent ?? ''); return t.join(' '); };
const personasDe = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('li button, label')].filter((x) => visible(x) && (x.tagName === 'BUTTON' || x.querySelector('input[type="checkbox"]')));
function tipoDe(el: HTMLElement, es: Significado): TipoCampo | null {
  const i = el as HTMLInputElement;
  const marca = el.dataset.fito;
  if (marca === 'hora' || marca === 'dias' || marca === 'persona') return marca;
  if (marca === 'opciones') return 'opcion';
  if (el.getAttribute('role') === 'group') {
    const b = botonesDe(el);
    if (b.length < 2) return null;
    return b.length === 7 && b.every((x) => DIA_CORTO.test(nombreDia(x))) ? 'dias' : 'opcion';
  }
  if (el.getAttribute('role') === 'radiogroup' || el.tagName === 'SELECT') return 'opcion';
  if (el.tagName === 'BUTTON') return 'lista';
  if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') return 'texto';
  if (i.type === 'checkbox') return 'casilla';
  if (i.type === 'date') return 'fecha';
  if (i.type === 'time') return 'hora';
  if (es === 'celular' || i.type === 'tel') return 'telefono';
  if (es === 'correo' || i.type === 'email') return 'correo';
  if (es === 'curp') return 'curp';
  if (i.type === 'number' || /^(?:decimal|numeric)$/.test(i.inputMode ?? el.getAttribute('inputmode') ?? '')) return 'numero';
  if (es === 'nombres' || es === 'paterno' || es === 'materno') return 'nombre';
  return el.tagName === 'INPUT' && !/^(?:text|url|)$/.test(i.type) ? null : 'texto';
}
function estaVacio(el: HTMLElement, tipo: TipoCampo): boolean {
  if (el.tagName === 'INPUT' && el.dataset.valor) return false; // lo escrito ya se volvió una lista (correos)
  if (tipo === 'casilla') return false;
  if (tipo === 'lista') return Boolean(el.querySelector('.placeholder'));
  if (tipo === 'persona') return !el.querySelector('input:checked') && !el.dataset.valor;
  if (tipo === 'dias') return el.dataset.valor === undefined ? !el.querySelector('[aria-pressed="true"]') : !el.dataset.valor;
  if (el.dataset.fito === 'opciones' || el.getAttribute('role') === 'group') return false; // chips: se cambian si lo piden, no se preguntan
  if (el.getAttribute('role') === 'radiogroup') return !el.querySelector('[aria-checked="true"], input:checked');
  if (el.dataset.fito === 'hora') return !el.dataset.valor;
  return !String((el as HTMLInputElement).value ?? el.textContent ?? '').trim();
}
export function leerCampos(raiz = raizVisible()): Campo[] {
  const vistos = new Map<string, number>();
  const campos = [...raiz.querySelectorAll<HTMLElement>(LEIBLES)].flatMap((el): Campo[] => {
    const i = el as HTMLInputElement;
    const casilla = i.type === 'checkbox' && el.tagName === 'INPUT';
    if (el.closest(FUERA) || el.closest('[data-fito="no"]') || i.disabled || i.readOnly) return [];
    if (casilla ? !(el.closest('[role="dialog"]') || el.closest('[data-fito="llenar"]')) || !visible(el.closest('label') ?? el) : (el.tagName === 'INPUT' && NO_LEER.test(i.type)) || !visible(el)) return [];
    // Lo que va dentro de otro campo no cuenta aparte.
    if (el.parentElement?.closest('[data-fito="persona"], [data-fito="opciones"], [data-fito="hora"], [data-fito="dias"]')) return [];
    if (el.getAttribute('role') === 'radiogroup' && !el.querySelector('[role="radio"]:not([disabled]), input[type="radio"]:not([disabled])')) return [];
    const { texto, nodo } = etiquetaDe(el, raiz);
    const p = plano(texto);
    if (!p || (/^(?:buscar|busca|search|filtrar|filter)\b|\b(?:rapid|sugerid)|^(?:quick|suggested|vista|resumen)\b/.test(p) && el.dataset.fito !== 'persona') || /contrasena|password|tarjeta|cvv|clabe/.test(p) && el.tagName === 'INPUT') return [];
    const sentido = casilla ? undefined : SENTIDOS.find(([r]) => r.test(p));
    const es = sentido?.[1] ?? '';
    const tipo = tipoDe(el, es);
    if (!tipo) return [];
    const n = (vistos.get(p) ?? 0) + 1;
    vistos.set(p, n);
    return [{
      el, tipo, es, etiqueta: texto, clave: `${p}|${n}`, alias: [...new Set([p, plano(texto.replace(/\(.*$/, '')) || p, ...(el.dataset.fitoAlias?.split('|') ?? []), ...(sentido?.[2] ?? [])])],
      requerido: i.required === true || el.getAttribute('aria-required') === 'true' || /^(?:precio|costo|monto|price|cost|amount)/.test(p) || Boolean(nodo && (nodo.querySelector('.req, .required, .ff-ui-field__req') || /\*/.test(nodo.textContent ?? ''))),
      vacio: estaVacio(el, tipo),
    }];
  });
  // «Nombre» a secas es de una persona solo si también piden sus datos; si no, es el de una clase, un producto…
  const dePersona = campos.some((c) => ['paterno', 'nacimiento', 'celular', 'correo'].includes(c.es));
  return dePersona ? campos : campos.map((c) => (c.es === 'nombres' ? { ...c, es: '', tipo: 'texto' } : c));
}

/* ── Llenar ── */
const espera = (ms: number) => new Promise<void>((r) => { window.setTimeout(r, ms); });
function escribir(el: HTMLElement, valor: string) {
  const i = el as HTMLInputElement;
  if (el.getAttribute('contenteditable') === 'true') { el.textContent = valor; el.dispatchEvent(new Event('input', { bubbles: true })); return; }
  i.value = el.tagName !== 'SELECT' && i.maxLength > 0 ? valor.slice(0, i.maxLength) : valor;
  for (const e of ['input', 'change', 'blur']) el.dispatchEvent(new Event(e, { bubbles: e !== 'blur' }));
}
const textoOpcion = (o: Element) => (o.querySelector('strong, .opt-name')?.textContent ?? textoDe(o)).replace(/\s+/g, ' ').trim();
async function abrirLista(boton: HTMLElement): Promise<HTMLElement[]> {
  const caja = () => document.getElementById(boton.getAttribute('aria-controls') ?? '') ?? boton.parentElement?.querySelector<HTMLElement>('[role="listbox"]');
  if (!caja()) boton.click();
  for (let n = 0; n < 10 && !caja(); n++) { await nextTick(); if (!caja()) await espera(30); }
  return [...(caja()?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
}
async function cerrarLista(boton: HTMLElement) {
  await nextTick();
  if (boton.getAttribute('aria-expanded') === 'true') boton.click();
  await nextTick();
}
/** Lo que se puede elegir en un campo de opciones. */
export async function opcionesDe(c: Campo): Promise<string[]> {
  if (c.tipo === 'lista') {
    const textos = (await abrirLista(c.el)).map(textoOpcion);
    await cerrarLista(c.el);
    return textos;
  }
  if (c.tipo === 'persona') return personasDe(c.el).slice(0, 5).map(textoOpcion);
  return nodosOpcion(c).map(textoOpcion);
}
const nodosOpcion = (c: Campo): HTMLElement[] => (c.el.tagName === 'SELECT'
  ? [...(c.el as HTMLSelectElement).options].filter((o) => !o.disabled && o.value !== '')
  : c.el.getAttribute('role') !== 'radiogroup' ? botonesDe(c.el)
    : [...c.el.querySelectorAll<HTMLInputElement>('[role="radio"]:not([disabled]), input[type="radio"]:not([disabled])')].map((r) => (r.tagName === 'INPUT' ? r.closest('label') ?? r : r)));

const sinPlural = (p: string) => p.replace(/(?<=[a-z]{3})(?:es|s)$/, '');
/** ¿Están todas las palabras de `nombre` en `texto`? Sin importar plurales, acentos ni orden. */
export function esDe(nombre: string, texto: string): boolean {
  const palabras = plano(texto).split(' ').map(sinPlural);
  const buscadas = plano(nombre).split(' ').filter((p) => p && !/^(?:de|del|la|las|los|el|y)$/.test(p)).map(sinPlural);
  return buscadas.length > 0 && buscadas.every((b) => palabras.some((p) => p === b || (b.length > 2 && p.startsWith(b))));
}
/** Busca a la persona y la elige; con varias parecidas, no adivina. */
async function elegirPersona(el: HTMLElement, dicho: string): Promise<string | null> {
  const nombre = dicho.replace(/^\s*(?:a|al|para|de|el|la)\s+/i, '').replace(/[.,;¿?¡!]+/g, ' ').trim();
  const buscador = el.querySelector<HTMLInputElement>('input:not([type="checkbox"])');
  const primera = nombre.split(/\s+/)[0] ?? '';
  if (!primera) return null;
  for (const intento of [primera, primera.slice(0, 3)]) {
    if (buscador) escribir(buscador, intento);
    for (let n = 0; n < 15; n++) {
      await espera(buscador ? 120 : 20);
      const hallados = personasDe(el).filter((x) => esDe(nombre, enPartes(x)));
      const exacta = hallados.filter((x) => plano(textoOpcion(x)) === plano(nombre));
      const elegida = exacta.length === 1 ? exacta[0] : hallados.length === 1 && n > 2 ? hallados[0] : undefined;
      if (elegida) {
        const texto = textoOpcion(elegida);
        if (!elegida.querySelector('input:checked')) elegida.click();
        await nextTick();
        return texto;
      }
      if (hallados.length > 1 && n > 5) return null;
    }
  }
  return null;
}

const DIAS_CORTOS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sa', 'do'];
const DIAS_ES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const DIAS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export type Resultado = { valor: string; problema?: undefined } | { valor?: undefined; problema: TipoCampo };
/** Pone lo dicho en el campo; `problema` si no tiene la forma que el campo necesita. */
export async function llenarCampo(c: Campo, dicho: string): Promise<Resultado> {
  const mal: Resultado = { problema: c.tipo };
  if (c.tipo === 'persona') { const quien = await elegirPersona(c.el, dicho); return quien ? { valor: quien } : mal; }
  if (c.tipo === 'casilla') {
    const poner = !/^(?:no|sin|quita\w*|desactiva\w*|apaga\w*|false|off)\b/.test(plano(dicho));
    if ((c.el as HTMLInputElement).checked !== poner) c.el.click();
    await nextTick();
    return { valor: poner ? tx('sí', 'yes') : 'no' };
  }
  if (c.tipo === 'dias') {
    const dias = comoDias(dicho);
    if (!dias.length) return mal;
    if (c.el.dataset.fito === 'dias') c.el.dispatchEvent(new CustomEvent('fito-poner', { detail: dias }));
    else for (const b of botonesDe(c.el)) if ((b.getAttribute('aria-pressed') === 'true') !== dias.some((d) => comoDias(nombreDia(b)).includes(d) || nombreDia(b).startsWith(DIAS_CORTOS[d]!))) b.click();
    await nextTick();
    return { valor: dias.length === 7 ? tx('todos los días', 'every day') : dias.map((d) => tx(DIAS_ES[d]!, DIAS_EN[d]!)).join(', ') };
  }
  if (c.tipo === 'opcion' || c.tipo === 'lista') {
    const nodos = c.tipo === 'lista' ? await abrirLista(c.el) : nodosOpcion(c);
    const textos = nodos.map(textoOpcion);
    const n = cualOpcion(dicho, textos);
    const nodo = nodos[n];
    if (nodo) { if (c.el.tagName === 'SELECT') escribir(c.el, (nodo as HTMLOptionElement).value); else if (nodo.getAttribute('aria-pressed') !== 'true') nodo.click(); }
    if (c.tipo === 'lista') await cerrarLista(c.el);
    await nextTick();
    return nodo ? { valor: textos[n]! } : mal;
  }
  const limpio = dicho.replace(/\s+/g, ' ').replace(/[\s.,;]+$/, '').trim();
  let valor: string | null = limpio;
  if (c.tipo === 'telefono') valor = comoTelefono(dicho);
  else if (c.tipo === 'correo') valor = comoCorreo(dicho);
  else if (c.tipo === 'fecha') valor = comoFecha(dicho, c.es === 'nacimiento');
  else if (c.tipo === 'hora') valor = comoHora(dicho);
  else if (c.tipo === 'nombre') { const n = limpiarNombre(dicho, c.es === 'nombres'); valor = n && conMayusculas(n); }
  else if (c.tipo === 'curp') valor = comoCurp(dicho);
  else if (c.tipo === 'numero') {
    valor = comoNumero(dicho);
    if (valor && c.es === 'altura' && Number(valor) < 3) valor = String(Math.round(Number(valor) * 100)); // «uno setenta y cinco»: el campo es en cm
  } else valor = limpio.charAt(0).toLocaleUpperCase('es') + limpio.slice(1);
  if (!valor) return mal;
  if (c.el.dataset.fito === 'hora') c.el.dispatchEvent(new CustomEvent('fito-poner', { detail: valor }));
  else escribir(c.el, valor);
  await nextTick();
  if (c.tipo === 'fecha') return { valor: new Date(`${valor}T12:00:00`).toLocaleDateString(regionActual(), { day: 'numeric', month: 'long', year: 'numeric' }) };
  return { valor };
}
export function vaciarCampo(c: Campo): boolean {
  if (['opcion', 'lista', 'casilla', 'dias', 'persona'].includes(c.tipo) || c.el.dataset.fito === 'hora') return false;
  escribir(c.el, '');
  return true;
}

/** Lo señala un momento para que se vea qué cambió. */
export function senalar(el: HTMLElement) {
  const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView?.({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
  el.animate?.([{ outline: '3px solid var(--ui-accent)', outlineOffset: '3px' }, { outline: '3px solid var(--ui-accent)', outlineOffset: '3px', offset: 0.7 }, { outline: '3px solid transparent', outlineOffset: '3px' }], { duration: 1800 });
}

const NO_ES_FINAL = /^(?:agregar|anadir|crear|add) (?:dia|ejercicio|imagen|foto\w*|fecha$)|^siguiente (?:semana|mes)/;
/** El botón que termina el formulario: Fito lo señala, nunca lo toca. `cerca`: el último campo que llenó. */
export function botonFinal(cerca?: HTMLElement | null, raiz = raizVisible()): HTMLButtonElement | null {
  const util = (b: HTMLButtonElement) => !b.closest(FUERA) && visible(b);
  const marcado = [...raiz.querySelectorAll<HTMLButtonElement>('button[data-fito="final"], [data-fito="final"] button')].filter(util).pop();
  if (marcado) return marcado;
  const suyo = cerca?.isConnected ? [...cerca.closest('form')?.querySelectorAll<HTMLButtonElement>('button[type="submit"], button:not([type])') ?? []].filter(util).pop() : null;
  if (suyo) return suyo;
  const botones = [...raiz.querySelectorAll<HTMLButtonElement>('button')].filter((b) => util(b) && /^(?:guardar|registrar|crear|agregar|anadir|publicar|enviar|continuar|siguiente|anotar|cobrar|cerrar caja|asignar|generar|armar|save|register|create|add|next|send|charge|assign)\b/.test(plano(b.textContent ?? '')) && !NO_ES_FINAL.test(plano(b.textContent ?? '')));
  return botones.filter((b) => b.type === 'submit' && b.form).pop() ?? botones.pop() ?? null;
}
const TOCABLES = 'button, a[href], [role="tab"], [role="button"]';
export interface Tocable { el: HTMLElement; nombre: string }
/** Botones a la vista cuyo texto, etiqueta o título cumple `dice`. Solo se usa con los que abren algo. */
export function botonesQue(dice: RegExp, raiz: ParentNode = document.querySelector('main') ?? document.body): HTMLElement[] {
  const cumple = (t: string | null) => Boolean(t) && dice.test(plano(t!));
  return [...raiz.querySelectorAll<HTMLElement>(TOCABLES)].filter((b) => !b.closest(FUERA) && !(b as HTMLButtonElement).disabled && visible(b) && (cumple(b.getAttribute('aria-label')) || cumple(b.textContent) || cumple(b.querySelector('strong, b')?.textContent ?? null) || cumple(b.getAttribute('title'))));
}
/** De los botones iguales de una lista («Cobrar»), el nombre del renglón de cada uno. */
export function renglones(dice: RegExp): Tocable[] {
  const botones = botonesQue(dice);
  const suFila = (el: HTMLElement) => el.closest('tr, li, article');
  return botones.map((el): Tocable => {
    const aria = plano(el.getAttribute('aria-label') ?? '').replace(dice, '').trim();
    if (aria) return { el, nombre: (el.getAttribute('aria-label') ?? '').replace(/^[^:]*:\s*/, '').trim() };
    let fila: HTMLElement = el;
    for (let p = el.parentElement, n = 0; p && n < 7 && p.tagName !== 'MAIN' && botones.filter((b) => p!.contains(b)).length === 1; p = p.parentElement, n++) fila = p;
    return { el, nombre: ((fila.querySelector('h3, h4') ?? fila.querySelector('strong, b'))?.textContent ?? fila.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) };
  }).filter((x, i, todos) => { // el nombre y el lápiz del mismo renglón abren lo mismo
    const antes = todos[i - 1];
    return !(antes && suFila(x.el) && antes.nombre === x.nombre && suFila(antes.el) === suFila(x.el));
  });
}
/** Escribe en el buscador de la pantalla. */
export function buscarEnLista(texto: string): boolean {
  const el = [...document.querySelectorAll<HTMLInputElement>('main input[type="search"]')].find((x) => !x.closest(FUERA) && visible(x));
  if (el) escribir(el, texto);
  return Boolean(el);
}
/** Botones de la pantalla que abren un formulario nuevo («Nueva clase», «Agregar tarifa»). */
export function botonesNuevo(): HTMLButtonElement[] {
  const vistos = new Set<string>();
  return [...(document.querySelector('main') ?? document.body).querySelectorAll<HTMLButtonElement>('button')].filter((b) => {
    const t = plano(b.textContent ?? '');
    if (b.closest(FUERA) || b.disabled || b.closest('form, [role="radiogroup"], [data-fito]') || b.hasAttribute('aria-pressed') || !visible(b) || vistos.has(t) || !/^(?:nuev[oa]|agregar|crear|new|add|create) \w/.test(t) || t.length > 32 || /foto|imagen|video|photo|image/.test(t)) return false;
    vistos.add(t);
    return true;
  });
}
