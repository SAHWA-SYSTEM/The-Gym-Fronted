/**
 * Reglas de corte (periodos del mes y días de corte) y colores: funciones puras compartidas por
 * CutoffDates.vue, CorteCalendario.vue y SelectorColoresCorte.vue.
 */
export interface CorteItem {
  id?: number;
  inicio: number;
  termino: number;
  corte: number;
  cortes: number[];
  tipo: string;
  /** 0 = todas las tarifas de su tipo. */
  idPrecio?: number;
  tarifa?: string;
  /** Dos cortes al mes. */
  quincena?: boolean;
  /** Días mínimos antes del primer corte (dos cortes al mes). */
  minimo?: number;
}

export const DIAS = Array.from({ length: 31 }, (_, i) => i + 1);

export const cruzaMes = (c: { inicio: number; termino: number }) => c.inicio > c.termino;

export const diasEnRango = (c: { inicio: number; termino: number }) =>
  cruzaMes(c) ? 31 - c.inicio + 1 + c.termino : c.termino - c.inicio + 1;

export const enRango = (n: number, c: { inicio: number; termino: number }) =>
  cruzaMes(c) ? n >= c.inicio || n <= c.termino : n >= c.inicio && n <= c.termino;

/** Índice de la regla cuyo periodo contiene el día n (-1 si ninguna). */
export const indiceRegla = (lista: CorteItem[], n: number) => lista.findIndex((c) => enRango(n, c));
/** Índice de la regla que corta el día n (-1 si ninguna). En meses cortos, el 29, 30 o 31 corta el último día del mes. */
export const indiceCorte = (lista: CorteItem[], n: number, diasMes = 31) =>
  lista.findIndex((c) => c.cortes.some((d) => Math.min(d, diasMes) === n));

/* ---------- Colores: cada regla tiene su propio color ---------- */
export const PALETA = ['#ff9f5a', '#34d399', '#d4d4d4', '#38bdf8', '#f472b6', '#facc15', '#fb7185', '#2dd4bf'];
export const PALETA_PICKER = [
  '#ff9f5a', '#f97316', '#facc15', '#a3e635', '#34d399', '#2dd4bf',
  '#38bdf8', '#6366f1', '#d4d4d4', '#f472b6', '#d4d4d4', '#ef4444', '#ffffff'
];
export type CampoColor = 'periodo' | 'corte';
export const CAMPOS_COLOR: CampoColor[] = ['periodo', 'corte'];
export interface ColoresRegla { periodo: string; corte: string }

export const paletaDe = (i: number): string => PALETA[((i % PALETA.length) + PALETA.length) % PALETA.length] ?? '#ff9f5a';

export const mismoColor = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Texto legible (oscuro o claro) sobre un color de fondo. */
export const textoSobre = (hex: string): string => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m || !m[1]) return '#111';
  const v = parseInt(m[1], 16);
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111' : '#fff';
};
