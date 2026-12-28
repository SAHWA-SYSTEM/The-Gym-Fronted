/**
 * Línea de tiempo del comienzo de la app: la comparten SplashScreen.vue, splashNubes.ts y el sonido
 * (NOTAS_ENTRADA en sonidoEntrada.ts). El sonido debe terminar antes de que se abra la app.
 */
/** Segundo en que se abre cada nube con foto: una por campanada. */
export const VENTANAS_S = [0.35, 0.85, 1.35];
/** Entra SAHWA, con el acorde. */
export const NOMBRE_S = 1.9;
/** La nube se abre y deja ver la app. */
export const SALIDA_S = 3.75;
export const DURACION_SPLASH_MS = 4650;
export const DURACION_SPLASH_REDUCIDA_MS = 900;
/** Nube del logo (viewBox 0 0 24 24). La misma está en index.html para el arranque. */
export const NUBE = 'M19.36 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.64-4.96z';
