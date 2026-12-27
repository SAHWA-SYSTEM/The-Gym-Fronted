import { monedaActual, regionActual } from '@/utils/region';
/** Utilidades puras del punto de venta (sin Vue): dinero, plurales, estado de stock, SKU, margen, cambio y ajustes. */

export const dinero = (v: number | string | null | undefined) =>
  Number(v || 0).toLocaleString(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' });

/** "1 venta" / "3 ventas" según el idioma activo. */
export const plural = (n: number, es: [string, string], en: [string, string], lang: 'es' | 'en' = 'es') => {
  const [uno, varios] = lang === 'en' ? en : es;
  return `${n} ${n === 1 ? uno : varios}`;
};

export type EstadoStock = 'ok' | 'bajo' | 'agotado';
export const estadoStock = (stock: number, minimo: number): EstadoStock =>
  stock <= 0 ? 'agotado' : stock <= Math.max(0, minimo) ? 'bajo' : 'ok';

export const CATEGORIAS_RAPIDAS = [
  { es: 'Hidratación', en: 'Hydration', prefijo: 'HID' },
  { es: 'Energía', en: 'Energy', prefijo: 'ENE' },
  { es: 'Snacks', en: 'Snacks', prefijo: 'SNK' },
  { es: 'Accesorios', en: 'Accessories', prefijo: 'ACC' },
] as const;

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * SKU legible y único dentro del catálogo: PREFIJO-NOMBRE-NNN (p. ej. HID-AGUA-001).
 * El prefijo sale de la categoría rápida o de las 3 primeras letras de la categoría escrita.
 */
export function generarSku(nombre: string, categoria: string, existentes: Array<string | null | undefined>): string {
  const rapida = CATEGORIAS_RAPIDAS.find((c) => c.es === categoria || c.en === categoria);
  const limpiar = (s: string) => sinAcentos(s).toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim();
  const prefijo = rapida?.prefijo || limpiar(categoria).replace(/ /g, '').slice(0, 3) || 'PRD';
  const palabra = limpiar(nombre).split(/\s+/).filter(Boolean)[0]?.slice(0, 6) || 'ART';
  const usados = new Set(existentes.filter(Boolean).map((s) => String(s).toUpperCase()));
  for (let n = 1; n < 1000; n++) {
    const sku = `${prefijo}-${palabra}-${String(n).padStart(3, '0')}`;
    if (!usados.has(sku)) return sku;
  }
  return `${prefijo}-${palabra}-${Date.now().toString(36).toUpperCase()}`;
}

/** Margen estimado sobre el precio de venta; null si falta el costo o el precio. */
export function margen(precio: number, costo: number | null | undefined): { monto: number; porcentaje: number } | null {
  const p = Number(precio);
  const c = Number(costo);
  if (costo === null || costo === undefined || String(costo) === '' || !Number.isFinite(c) || !Number.isFinite(p) || p <= 0) return null;
  const monto = Math.round((p - c) * 100) / 100;
  return { monto, porcentaje: Math.round((monto / p) * 1000) / 10 };
}

/** Cambio a entregar en efectivo; null mientras lo recibido no cubre el total. */
export function cambio(total: number, recibido: number | string | null | undefined): number | null {
  const r = Number(recibido);
  if (recibido === '' || recibido === null || recibido === undefined || !Number.isFinite(r) || r < total) return null;
  return Math.round((r - total) * 100) / 100;
}

/** Billetes sugeridos para cobrar rápido en efectivo (exacto y siguientes denominaciones). */
export function montosRapidos(total: number): number[] {
  if (total <= 0) return [];
  const opciones = new Set<number>([Math.ceil(total)]);
  for (const b of [20, 50, 100, 200, 500, 1000]) {
    const m = Math.ceil(total / b) * b;
    if (m >= total) opciones.add(m);
  }
  return [...opciones].sort((a, b) => a - b).slice(0, 4);
}

export type TipoAjuste = 'entrada' | 'merma' | 'exacto';
/**
 * Convierte la opción del diálogo al movimiento que entiende el backend (entrada | ajuste con signo)
 * y calcula el stock resultante. Devuelve null si el movimiento no es válido.
 */
export function movimientoAjuste(tipo: TipoAjuste, stock: number, cantidad: number):
  { tipo: 'entrada' | 'ajuste'; cantidad: number; resultante: number } | null {
  if (!Number.isInteger(cantidad) || cantidad < 0) return null;
  if (tipo === 'entrada') return cantidad > 0 ? { tipo: 'entrada', cantidad, resultante: stock + cantidad } : null;
  if (tipo === 'merma') return cantidad > 0 && cantidad <= stock ? { tipo: 'ajuste', cantidad: -cantidad, resultante: stock - cantidad } : null;
  const delta = cantidad - stock;
  return delta !== 0 ? { tipo: 'ajuste', cantidad: delta, resultante: cantidad } : null;
}

/** "2× Agua 1L, 1× Barra" con recorte para la fila de la tabla. */
export function resumenArticulos(articulos: Array<{ nombre: string; cantidad: number }> | undefined, max = 3): string {
  const lista = (articulos || []).map((a) => `${a.cantidad}× ${a.nombre}`);
  return lista.length > max ? `${lista.slice(0, max).join(', ')} +${lista.length - max}` : lista.join(', ');
}
