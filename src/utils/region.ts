/**
 * País, moneda y zona horaria del gimnasio en uso. Llegan del servidor al iniciar sesión y al cambiar de
 * sucursal; ninguna pantalla los escribe a mano. Son funciones: leídas en una plantilla o un `computed`, se actualizan solas.
 */
import { reactive } from 'vue';
import { tx, uiLang } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';

interface Region { pais: string; moneda: string; zona: string }
const CLAVE = 'sahwa-region';
const PREVIA: Region = { pais: 'MX', moneda: 'MXN', zona: 'America/Monterrey' };

const valida = {
  pais: (v: unknown): v is string => typeof v === 'string' && /^[A-Z]{2}$/.test(v),
  moneda: (v: unknown): v is string => typeof v === 'string' && /^[A-Z]{3}$/.test(v),
  zona: (v: unknown): v is string => {
    if (typeof v !== 'string' || !v) return false;
    try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; }
  },
};
const elegir = (d: Partial<Record<keyof Region, unknown>>, antes: Region): Region => ({
  pais: valida.pais(d.pais) ? d.pais : antes.pais,
  moneda: valida.moneda(d.moneda) ? d.moneda : antes.moneda,
  zona: valida.zona(d.zona) ? d.zona : antes.zona,
});
function guardada(): Region {
  try { return elegir(JSON.parse(localStorage.getItem(CLAVE) || '{}'), PREVIA); } catch { return { ...PREVIA }; }
}
const region = reactive<Region>(guardada());

/** Recibe lo que manda el servidor (`zona_horaria`) y lo recuerda para la próxima carga. */
export function usarRegion(d: { pais?: unknown; moneda?: unknown; zona_horaria?: unknown } | null | undefined): void {
  if (!d) return;
  Object.assign(region, elegir({ pais: d.pais, moneda: d.moneda, zona: d.zona_horaria }, region));
  try { localStorage.setItem(CLAVE, JSON.stringify(region)); } catch { /* almacenamiento bloqueado */ }
}

export const paisActual = (): string => region.pais;
export const enMexico = (): boolean => region.pais === 'MX';
export const monedaActual = (): string => region.moneda;
export const zonaActual = (): string => region.zona;

/** Formato de fechas y números: el idioma elegido con las costumbres del país («es-MX», «fr-CA»). */
export function regionActual(): string {
  if (uiLang.value !== 'en') return `es-${region.pais}`;
  if (idioma.value === 'fr') return `fr-${region.pais}`;
  if (idioma.value === 'pt') return region.pais === 'PT' ? 'pt-PT' : 'pt-BR';
  return ['GB', 'AU', 'CA', 'NZ', 'IE', 'IN', 'ZA'].includes(region.pais) ? `en-${region.pais}` : 'en-US';
}

/** «$500.00», «500,00 €»: con los decimales propios de cada moneda. */
export const dinero = (n: unknown, moneda = region.moneda): string =>
  new Intl.NumberFormat(regionActual(), { style: 'currency', currency: moneda, currencyDisplay: 'narrowSymbol' }).format(Number(n) || 0);
/** Solo el símbolo, para ponerlo junto a un campo. */
export const simboloMoneda = (): string =>
  new Intl.NumberFormat(regionActual(), { style: 'currency', currency: region.moneda, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0).find((p) => p.type === 'currency')?.value ?? region.moneda;

/** Hoy en el gimnasio (AAAA-MM-DD), aunque el equipo esté en otra zona horaria. */
export function hoyActual(): string {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: region.zona, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const de = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${de('year')}-${de('month')}-${de('day')}`;
}

/** La hora de pared del gimnasio como fecha del equipo: sirve para calendarios y para saber qué día es allá. */
export function ahoraLocal(): Date {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: region.zona, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date());
  const de = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return new Date(de('year'), de('month') - 1, de('day'), de('hour'), de('minute'), de('second'));
}

/** Ejemplo dentro de un campo de teléfono. */
export const ejemploTelefono = (): string => (enMexico() ? '+52 481 111 1231' : tx('Con o sin clave de país', 'With or without country code'));
