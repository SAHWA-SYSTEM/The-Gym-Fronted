/**
 * Sonido de entrada de SAHWA: campanitas suaves en Re mayor que suben con el logo y cierran en un acorde.
 *
 * Se calcula completo antes de sonar y se reproduce como un solo audio. Así el arranque de la app (el momento con
 * más carga) no lo entrecorta y el volumen máximo queda fijo de antemano: no hace falta un limitador, que era lo
 * que lo hacía oírse distorsionado. Todas las notas están por encima de 290 Hz porque la bocina de un celular no
 * reproduce los graves: solo vibra y ensucia lo demás.
 *
 * Sigue la línea de tiempo de SplashScreen.vue:
 *   0.00 s  punto blanco         → aire suave (Re4 + La4)
 *   0.33 s  el punto se ensancha → La4
 *   0.59 s                       → Re5
 *   0.85 s  se abren las cortinas→ Fa#5
 *   1.37 s  aparece FACTOR       → acorde Re5 + Fa#5 + La5, que se apaga antes del fundido (3.75 s)
 */

/** f = Hz, t = inicio (s), d = duración (s), v = volumen relativo, tipo de timbre. */
export type NotaEntrada = { f: number; t: number; d: number; v: number; timbre: 'campana' | 'aire' };

export const NOTAS_ENTRADA: NotaEntrada[] = [
  { f: 293.66, t: 0.0, d: 3.3, v: 0.1, timbre: 'aire' },
  { f: 440.0, t: 0.0, d: 3.3, v: 0.08, timbre: 'aire' },
  { f: 440.0, t: 0.33, d: 1.6, v: 0.4, timbre: 'campana' },
  { f: 587.33, t: 0.59, d: 1.6, v: 0.44, timbre: 'campana' },
  { f: 739.99, t: 0.85, d: 1.7, v: 0.46, timbre: 'campana' },
  { f: 587.33, t: 1.37, d: 2.1, v: 0.38, timbre: 'campana' },
  { f: 739.99, t: 1.385, d: 2.1, v: 0.26, timbre: 'campana' },
  { f: 880.0, t: 1.4, d: 2.1, v: 0.46, timbre: 'campana' },
];

/** Movimiento reducido: dos notas breves (el splash dura 0.9 s). */
export const NOTAS_ENTRADA_REDUCIDA: NotaEntrada[] = [
  { f: 587.33, t: 0.0, d: 0.65, v: 0.4, timbre: 'campana' },
  { f: 880.0, t: 0.13, d: 0.65, v: 0.4, timbre: 'campana' },
];

/** Volumen máximo de la onda (0-1). */
export const PICO_ENTRADA = 0.5;
/** Suficiente para este timbre (nada pasa de 2700 Hz) y ligero de calcular en un celular. */
export const FRECUENCIA_MUESTREO = 24000;
/** Ataque de las campanas: corto, pero sin chasquido. */
export const ATAQUE_CAMPANA_S = 0.012;

/** Armónicos de la campana: [múltiplo, volumen, qué tan rápido se apaga]. */
const ARMONICOS: Array<[number, number, number]> = [[1, 1, 1], [2, 0.16, 1.9], [3, 0.045, 3]];
/** Ecos de la sala: [retraso en s, volumen]. */
const ECOS: Array<[number, number]> = [[0.067, 0.13], [0.113, 0.1], [0.179, 0.075], [0.271, 0.05]];

const suave = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x));

/**
 * Suma un armónico a la onda. Seno y caída se calculan por recurrencia (multiplicaciones) y no con Math.sin/exp en
 * cada muestra: se ejecuta mientras aparece el logo y no debe trabar la animación en un celular.
 */
const sumarArmonico = (onda: Float32Array, n: NotaEntrada, sr: number, mult: number, vol: number, caida: number): void => {
  const aire = n.timbre === 'aire';
  const i0 = Math.round(n.t * sr);
  const largo = Math.floor(n.d * sr);
  const ataque = Math.round((aire ? 0.7 : ATAQUE_CAMPANA_S) * sr);
  const salida = Math.round((aire ? 1.6 : 0.25) * sr);
  const factor = aire ? 1 : Math.exp((-4.2 * caida) / (n.d * sr));
  const w = (2 * Math.PI * n.f * mult) / sr;
  const k = 2 * Math.cos(w);
  let previo = -Math.sin(w);
  let seno = 0;
  let amp = n.v * vol;
  for (let i = 0; i < largo; i++) {
    let x = amp * seno;
    if (i < ataque) x *= suave(i / ataque);
    if (largo - i < salida) x *= suave((largo - i) / salida);
    onda[i0 + i]! += x;
    const siguiente = k * seno - previo;
    previo = seno;
    seno = siguiente;
    amp *= factor;
  }
};

/** Devuelve la onda lista para sonar (mono), con el pico exactamente en PICO_ENTRADA. */
export function renderizarEntrada(notas: NotaEntrada[], sr = FRECUENCIA_MUESTREO): Float32Array<ArrayBuffer> {
  const fin = Math.max(...notas.map((n) => n.t + n.d));
  const cola = Math.max(...ECOS.map(([s]) => s));
  const seco = new Float32Array(Math.ceil((fin + cola) * sr) + 1);
  for (const n of notas) {
    for (const [mult, vol, caida] of n.timbre === 'aire' ? ARMONICOS.slice(0, 1) : ARMONICOS) {
      sumarArmonico(seco, n, sr, mult, vol, caida);
    }
  }
  const onda = new Float32Array(seco);
  for (const [s, vol] of ECOS) {
    const r = Math.round(s * sr);
    for (let i = r; i < onda.length; i++) onda[i]! += vol * seco[i - r]!;
  }
  let pico = 0;
  for (let i = 0; i < onda.length; i++) pico = Math.max(pico, Math.abs(onda[i]!));
  if (pico > 0) for (let i = 0; i < onda.length; i++) onda[i]! *= PICO_ENTRADA / pico;
  return onda;
}
