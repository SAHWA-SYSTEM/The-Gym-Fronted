// Escala de interfaz (tamaño de texto) y densidad, aplicadas de forma global.
// Se reflejan como atributos en <html> y las reglas viven en assets/design/polish.css:
//  - escala: cambia el font-size raíz → todo lo que usa rem (tipografía de todos los paneles).
//  - densidad: ajusta espaciados de tablas, inputs, botones, tarjetas y márgenes de página.

export type UiEscala = 'pequeno' | 'normal' | 'grande' | 'extra';
export type UiDensidad = 'compacto' | 'normal' | 'espacioso';

export const ESCALAS: readonly UiEscala[] = ['pequeno', 'normal', 'grande', 'extra'];
export const DENSIDADES: readonly UiDensidad[] = ['compacto', 'normal', 'espacioso'];

export const normalizarEscala = (v: unknown): UiEscala =>
  (ESCALAS as readonly string[]).includes(String(v)) ? (v as UiEscala) : 'normal';
export const normalizarDensidad = (v: unknown): UiDensidad =>
  (DENSIDADES as readonly string[]).includes(String(v)) ? (v as UiDensidad) : 'normal';

/** Aplica escala y densidad al documento. Sin argumentos (sin sesión) restaura los valores normales. */
export function aplicarEscalaDensidad(escala?: unknown, densidad?: unknown): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const e = escala === undefined ? 'normal' : normalizarEscala(escala);
  const d = densidad === undefined ? 'normal' : normalizarDensidad(densidad);
  if (e === 'normal') root.removeAttribute('data-ui-scale');
  else root.setAttribute('data-ui-scale', e);
  if (d === 'normal') root.removeAttribute('data-ui-density');
  else root.setAttribute('data-ui-density', d);
  // Variables heredadas que algunos paneles ya usaban.
  root.style.setProperty('--panel-padding', d === 'compacto' ? '16px' : d === 'espacioso' ? '38px' : '30px');
  root.style.setProperty('--row-padding', d === 'compacto' ? '10px 0' : d === 'espacioso' ? '22px 0' : '16px 0');
}
