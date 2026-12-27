import { computed, watch, type ComputedRef } from 'vue';
import { tx } from '@/composables/useUiLang';

/**
 * Reglas compartidas para obtener datos desde la CURP (misma lógica que el Registro Público).
 * - Posiciones 5–10 (índices 4–9): fecha AAMMDD.
 * - Posición 11 (índice 10): sexo H/M.
 * - Posición 17 (índice 16): diferenciador de siglo: dígito 0–9 → 1900s, letra A–Z → 2000s.
 */
export const CURP_ESTRUCTURA = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/;

export function normalizarCurp(valor: unknown): string {
  return String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 18);
}

/** Devuelve la fecha de nacimiento 'YYYY-MM-DD' derivada de una CURP válida, o '' si no se puede. */
export function fechaDesdeCurp(valor: unknown): string {
  const curp = normalizarCurp(valor);
  if (!CURP_ESTRUCTURA.test(curp)) return '';
  const siglo = /\d/.test(curp.charAt(16)) ? '19' : '20';
  const fecha = `${siglo}${curp.slice(4, 6)}-${curp.slice(6, 8)}-${curp.slice(8, 10)}`;
  const d = new Date(`${fecha}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || !d.toISOString().startsWith(fecha) || d.getTime() > Date.now()) return '';
  return fecha;
}

const ESTADOS = 'AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE';
const COMPLETA = new RegExp(`^[A-Z][AEIOUX][A-Z]{2}\\d{6}[HMX](${ESTADOS})[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9]\\d$`);
const ALFABETO = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

/** Qué tiene mal la CURP, o '' si está bien. Vacía es válida: solo existe en México y nunca es obligatoria. */
export function errorCurp(valor: unknown): string {
  const curp = String(valor ?? '').trim().toUpperCase();
  if (!curp) return '';
  if (curp.length !== 18) return tx('La CURP debe tener 18 caracteres.', 'The CURP must have 18 characters.');
  if (!COMPLETA.test(curp)) return tx('La estructura de la CURP no es válida.', 'The CURP structure is not valid.');
  if (!fechaDesdeCurp(curp)) return tx('La fecha dentro de la CURP no es válida.', 'The date inside the CURP is not valid.');
  const suma = Array.from(curp.slice(0, 17)).reduce((t, c, i) => t + ALFABETO.indexOf(c) * (18 - i), 0);
  return (10 - (suma % 10)) % 10 === Number(curp[17]) ? '' : tx('El último dígito de la CURP no coincide.', 'The CURP check digit does not match.');
}

/** 'H' | 'M' | '' según la posición 11 de la CURP. */
export function sexoDesdeCurp(valor: unknown): 'H' | 'M' | '' {
  const curp = normalizarCurp(valor);
  return CURP_ESTRUCTURA.test(curp) ? (curp.charAt(10) as 'H' | 'M') : '';
}

/**
 * Mantiene la fecha de nacimiento sincronizada con la CURP:
 * - CURP válida → autocompleta la fecha.
 * - CURP incompleta/inválida → limpia la fecha solo si había sido autocompletada
 *   (no borra fechas guardadas previamente al abrir una edición).
 * Devuelve un computed `true` cuando la fecha proviene de la CURP (para dejar el campo en solo lectura).
 */
export function vincularFechaConCurp(
  leerCurp: () => unknown,
  leerFecha: () => string,
  escribirFecha: (fecha: string) => void,
): ComputedRef<boolean> {
  const derivada = computed(() => fechaDesdeCurp(leerCurp()));
  let ultimaAuto = '';
  watch(derivada, (nueva) => {
    if (nueva) {
      ultimaAuto = nueva;
      if (leerFecha() !== nueva) escribirFecha(nueva);
    } else if (ultimaAuto) {
      if (leerFecha() === ultimaAuto) escribirFecha('');
      ultimaAuto = '';
    }
  }, { immediate: true });
  return computed(() => derivada.value !== '');
}
