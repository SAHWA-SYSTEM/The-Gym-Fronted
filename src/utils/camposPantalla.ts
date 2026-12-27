/**
 * Los campos del formulario que está a la vista, sea cual sea la pantalla: se leen de la página (etiqueta, tipo y si es
 * obligatorio) y se llenan como si la persona los hubiera escrito. Nunca se leen contraseñas, archivos ni casillas de
 * consentimiento, y aquí no hay nada que guarde o envíe: eso lo toca la persona.
 */
import { regionActual } from '@/utils/region';
import { nextTick } from 'vue';
import { tx } from '@/composables/useUiLang';
import { comoCorreo, comoCurp, comoFecha, comoHora, comoNumero, comoTelefono, conMayusculas, cualOpcion, limpiarNombre, llano, plano } from './dictadoCampos';

export type TipoCampo = 'texto' | 'nombre' | 'curp' | 'numero' | 'telefono' | 'correo' | 'fecha' | 'hora' | 'opcion' | 'lista';
export type Significado = 'nombres' | 'paterno' | 'materno' | 'nacimiento' | 'celular' | 'correo' | 'curp' | 'altura' | '';
export interface Campo { el: HTMLElement; clave: string; tipo: TipoCampo; etiqueta: string; es: Significado; alias: string[]; requerido: boolean; vacio: boolean }

const visible = (el: HTMLElement) => el.checkVisibility?.() ?? true;
const FUERA = '.asis-raiz, .asis-flota, nav, [aria-hidden="true"], [inert]';
const CONTROLES = 'input, textarea, select, [role="radiogroup"], button[aria-haspopup="listbox"]';
const NO_LEER = /^(?:password|file|hidden|search|checkbox|radio|range|color|button|submit|reset|image)$/;

/** El diálogo de encima, si tiene algo que llenar; `raizVisible`: ese o, si no hay, la pantalla. */
export function ventanaAbierta(): HTMLElement | undefined {
  const dialogos = [...document.querySelectorAll<HTMLElement>('[role="dialog"], .modal-wrapper')].filter((d) => !d.closest('.asis-raiz') && visible(d) && d.querySelector(CONTROLES));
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
  const ids = el.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)).find(Boolean) ?? null;
  const propia = ids ?? (el as HTMLInputElement).labels?.[0] ?? null;
  if (propia && textoDe(propia)) return { texto: textoDe(propia), nodo: propia };
  // Sin `for`: la etiqueta del bloque, siempre que el bloque sea de un solo campo.
  for (let p = el.parentElement, n = 0; p && p !== raiz && n < 4; p = p.parentElement, n++) {
    if (p.querySelectorAll(CONTROLES).length > 1 && !(el.getAttribute('role') === 'radiogroup' && p.querySelectorAll('[role="radiogroup"], input:not([type="radio"]), select, textarea').length === 1)) break;
    const l = p.querySelector(':scope > label, :scope > .label');
    if (l && textoDe(l)) return { texto: textoDe(l), nodo: l };
  }
  const aria = el.getAttribute('aria-label')?.replace(/:.*$/, '').trim();
  return { texto: aria || (el as HTMLInputElement).placeholder || '', nodo: null };
}

/** Otras formas de nombrar un campo según su etiqueta. */
const SENTIDOS: [RegExp, Significado, string[]][] = [
  [/^(?:apellido paterno|primer apellido|paternal|last name|first last name)/, 'paterno', ['apellido paterno', 'primer apellido', 'paterno', 'apellidos', 'apellido', 'last names', 'last name']],
  [/^(?:apellido materno|segundo apellido|maternal|second last name)/, 'materno', ['apellido materno', 'segundo apellido', 'materno', 'second last name']],
  [/^(?:nombres?(?: s)?|nombre completo|names?(?: s)?|first names?|full name)$/, 'nombres', ['nombres', 'nombre completo', 'nombre', 'se llama', 'first name', 'name']],
  [/nacimiento|birth/, 'nacimiento', ['fecha de nacimiento', 'nacimiento', 'nacio el', 'nacio', 'cumpleanos', 'birth date', 'birthday', 'date of birth']],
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

export function leerCampos(raiz = raizVisible()): Campo[] {
  const vistos = new Map<string, number>();
  const campos = [...raiz.querySelectorAll<HTMLElement>(CONTROLES)].flatMap((el): Campo[] => {
    const i = el as HTMLInputElement;
    if (el.closest(FUERA) || i.disabled || i.readOnly || (el.tagName === 'INPUT' && NO_LEER.test(i.type)) || !visible(el)) return [];
    if (el.getAttribute('role') === 'radiogroup' && !el.querySelector('[role="radio"]:not([disabled])')) return [];
    const { texto, nodo } = etiquetaDe(el, raiz);
    const p = plano(texto);
    if (!p || /^(?:buscar|busca|search|filtrar|filter)\b/.test(p) || /contrasena|password|tarjeta|cvv|clabe/.test(p) && el.tagName === 'INPUT') return [];
    const sentido = SENTIDOS.find(([r]) => r.test(p));
    const es = sentido?.[1] ?? '';
    const tipo: TipoCampo = el.getAttribute('role') === 'radiogroup' || el.tagName === 'SELECT' ? 'opcion' : el.tagName === 'BUTTON' ? 'lista'
      : i.type === 'date' ? 'fecha' : i.type === 'time' ? 'hora' : es === 'celular' || i.type === 'tel' ? 'telefono' : es === 'correo' || i.type === 'email' ? 'correo'
        : es === 'curp' ? 'curp' : i.type === 'number' || /^(?:decimal|numeric)$/.test(i.inputMode ?? el.getAttribute('inputmode') ?? '') ? 'numero'
          : es === 'nombres' || es === 'paterno' || es === 'materno' ? 'nombre' : 'texto';
    if (tipo === 'texto' && el.tagName === 'INPUT' && !/^(?:text|url|)$/.test(i.type)) return [];
    const n = (vistos.get(p) ?? 0) + 1;
    vistos.set(p, n);
    return [{
      el, tipo, es, etiqueta: texto, clave: `${p}|${n}`, alias: [...new Set([p, ...(sentido?.[2] ?? [])])],
      requerido: i.required === true || el.getAttribute('aria-required') === 'true' || /^(?:precio|costo|monto|price|cost|amount)/.test(p) || Boolean(nodo && (nodo.querySelector('.req, .required, .ff-ui-field__req') || /\*/.test(nodo.textContent ?? ''))),
      vacio: tipo === 'lista' ? Boolean(el.querySelector('.placeholder')) : el.getAttribute('role') === 'radiogroup' ? !el.querySelector('[aria-checked="true"]') : !String(i.value ?? '').trim(),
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
  return nodosOpcion(c).map(textoOpcion);
}
const nodosOpcion = (c: Campo): HTMLElement[] => (c.el.tagName === 'SELECT'
  ? [...(c.el as HTMLSelectElement).options].filter((o) => !o.disabled && o.value !== '') : [...c.el.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])')]);

export type Resultado = { valor: string; problema?: undefined } | { valor?: undefined; problema: TipoCampo };
/** Pone lo dicho en el campo; `problema` si no tiene la forma que el campo necesita. */
export async function llenarCampo(c: Campo, dicho: string): Promise<Resultado> {
  const mal: Resultado = { problema: c.tipo };
  if (c.tipo === 'opcion' || c.tipo === 'lista') {
    const nodos = c.tipo === 'lista' ? await abrirLista(c.el) : nodosOpcion(c);
    const textos = nodos.map(textoOpcion);
    const n = cualOpcion(dicho, textos);
    const nodo = nodos[n];
    if (nodo) { if (c.el.tagName === 'SELECT') escribir(c.el, (nodo as HTMLOptionElement).value); else nodo.click(); }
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
  escribir(c.el, valor);
  await nextTick();
  if (c.tipo === 'fecha') return { valor: new Date(`${valor}T12:00:00`).toLocaleDateString(regionActual(), { day: 'numeric', month: 'long', year: 'numeric' }) };
  return { valor };
}
export function vaciarCampo(c: Campo): boolean {
  if (c.tipo === 'opcion' || c.tipo === 'lista') return false;
  escribir(c.el, '');
  return true;
}

/** Lo señala un momento para que se vea qué cambió. */
export function senalar(el: HTMLElement) {
  const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView?.({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
  el.animate?.([{ outline: '3px solid var(--ui-accent)', outlineOffset: '3px' }, { outline: '3px solid var(--ui-accent)', outlineOffset: '3px', offset: 0.7 }, { outline: '3px solid transparent', outlineOffset: '3px' }], { duration: 1800 });
}

/** El botón que termina el formulario: Fito lo señala, nunca lo toca. */
export function botonFinal(raiz = raizVisible()): HTMLButtonElement | null {
  const botones = [...raiz.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.closest(FUERA) && visible(b) && /^(?:guardar|registrar|crear|agregar|publicar|enviar|continuar|siguiente|anotar|save|register|create|add|next|send)\b/.test(plano(b.textContent ?? '')));
  return botones.filter((b) => b.type === 'submit' && b.form).pop() ?? botones.pop() ?? null;
}
/** Botones de la pantalla que abren un formulario nuevo («Nueva clase», «Agregar tarifa»). */
export function botonesNuevo(): HTMLButtonElement[] {
  const vistos = new Set<string>();
  return [...(document.querySelector('main') ?? document.body).querySelectorAll<HTMLButtonElement>('button')].filter((b) => {
    const t = plano(b.textContent ?? '');
    if (b.closest(FUERA) || b.disabled || b.closest('form') || !visible(b) || vistos.has(t) || !/^(?:nuev[oa]|agregar|crear|new|add|create) \w/.test(t) || t.length > 32 || /foto|imagen|video|photo|image/.test(t)) return false;
    vistos.add(t);
    return true;
  });
}
