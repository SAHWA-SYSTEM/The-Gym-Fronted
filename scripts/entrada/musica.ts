/**
 * Sonido de entrada de SAHWA: tres golpes con acordes que suben (Si menor, Sol, La) y resuelven en Re mayor cuando
 * aparece el nombre. Percusión, sintetizador abierto en estéreo, brillos y sala.
 *
 * Esta es la partitura: no viaja con la app. generar.html (en esta carpeta) la convierte en los archivos de
 * src/assets/sonido, que son los que suenan; así el teléfono no calcula nada al abrir. El volumen máximo queda fijo, sin
 * distorsión. La bocina de un celular
 * no reproduce los graves, así que el bajo es discreto y la melodía va toda por encima de 290 Hz.
 *
 * Los tiempos salen de splashTiempos.ts: un golpe por foto, el acorde con el nombre y un soplo cuando se abre la app.
 */
import { NOMBRE_S, SALIDA_S, VENTANAS_S } from '../../src/components/ui/splashTiempos';

/** logo: con el comienzo de la app. breve: movimiento reducido. */
export type Pieza = 'logo' | 'breve';
export const DURACION_S: Record<Pieza, number> = { logo: 4.85, breve: 0.85 };
/** Volumen máximo de la onda (0-1). */
export const PICO = 0.6;
const FRECUENCIA_MUESTREO = 44100;

/** Un golpe: acorde y nota de bajo en Hz, y la nota que canta encima. */
type Golpe = { t: number; acorde: number[]; bajo: number; canto: number };
export const GOLPES: Golpe[] = [
  { t: VENTANAS_S[0]!, acorde: [293.66, 369.99, 493.88], bajo: 123.47, canto: 739.99 },
  { t: VENTANAS_S[1]!, acorde: [293.66, 392.0, 493.88], bajo: 98.0, canto: 783.99 },
  { t: VENTANAS_S[2]!, acorde: [329.63, 440.0, 554.37], bajo: 110.0, canto: 880.0 },
  { t: NOMBRE_S, acorde: [293.66, 369.99, 440.0, 587.33, 659.26], bajo: 146.83, canto: 1174.66 },
];

/** Ruido repetible: siempre sale el mismo sonido. */
const ruido = (c: BaseAudioContext, segundos: number, caida = 0): AudioBuffer => {
  const b = c.createBuffer(2, Math.ceil(segundos * c.sampleRate), c.sampleRate);
  let s = 7919;
  for (let canal = 0; canal < 2; canal++) {
    const d = b.getChannelData(canal);
    for (let i = 0; i < d.length; i++) {
      s = (s * 16807) % 2147483647;
      d[i] = ((s / 2147483647) * 2 - 1) * (caida ? (1 - i / d.length) ** caida : 1);
    }
  }
  return b;
};

/** Calcula la pieza completa, con el pico exactamente en PICO. */
export async function renderizar(variante: Pieza): Promise<AudioBuffer> {
  const total = DURACION_S[variante];
  const c = new OfflineAudioContext(2, Math.ceil(total * FRECUENCIA_MUESTREO), FRECUENCIA_MUESTREO);

  const mezcla = c.createGain();
  const sinGraves = new BiquadFilterNode(c, { type: 'highpass', frequency: 75 });
  const pegamento = new DynamicsCompressorNode(c, { threshold: -20, knee: 18, ratio: 3, attack: 0.006, release: 0.18 });
  const cierre = c.createGain();
  cierre.gain.setValueAtTime(1, total - (variante === 'breve' ? 0.3 : 0.6));
  cierre.gain.linearRampToValueAtTime(0, total - 0.01);
  mezcla.connect(sinGraves).connect(pegamento).connect(cierre).connect(c.destination);
  /** Sala: lo que entra aquí queda con cola larga y ancha. */
  const sala = new GainNode(c, { gain: 2.2 });
  const eco = new ConvolverNode(c, { buffer: ruido(c, 1.9, 3.2) });
  sala.connect(new BiquadFilterNode(c, { type: 'lowpass', frequency: 5200 })).connect(eco).connect(mezcla);

  const soplido = ruido(c, 1.5);
  const salida = (vol: AudioNode, lado: number, enSala: number) => {
    const pan = new StereoPannerNode(c, { pan: lado });
    vol.connect(pan).connect(mezcla);
    if (enSala) pan.connect(new GainNode(c, { gain: enSala })).connect(sala);
  };
  /** Sube en `ataque` y se apaga de forma natural en `dura`. */
  const golpe = (t: number, pico: number, ataque: number, dura: number) => {
    const g = new GainNode(c, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(pico * 0.03, t + dura * 0.94);
    g.gain.linearRampToValueAtTime(0, t + dura);
    return g;
  };
  const tono = (type: OscillatorType, f: number, t: number, fin: number, destino: AudioNode, detune = 0) => {
    const o = new OscillatorNode(c, { type, frequency: f, detune });
    o.connect(destino);
    o.start(t);
    o.stop(fin);
    return o;
  };

  const bombo = (t: number, vol: number) => {
    const g = golpe(t, vol, 0.004, 0.34);
    const o = tono('sine', 210, t, t + 0.36, g);
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(72, t + 0.11);
    // Cuerpo medio: es lo que se oye del golpe en un celular.
    const medio = golpe(t, vol * 0.4, 0.003, 0.09);
    tono('triangle', 420, t, t + 0.1, medio).frequency.exponentialRampToValueAtTime(190, t + 0.08);
    salida(g, 0, 0);
    salida(medio, 0, 0.15);
  };
  const aire = (t: number, vol: number, dura: number, f: number, lado: number) => {
    const n = new AudioBufferSourceNode(c, { buffer: soplido });
    const g = golpe(t, vol, 0.003, dura);
    n.connect(new BiquadFilterNode(c, { type: 'bandpass', frequency: f, Q: 0.8 })).connect(g);
    n.start(t);
    n.stop(t + dura);
    salida(g, lado, 0.35);
  };
  /** Soplo que crece hasta `cima` y cruza de un lado al otro: la nube abriéndose. */
  const soplo = (desde: number, cima: number, fin: number, vol: number, lado: number) => {
    const n = new AudioBufferSourceNode(c, { buffer: soplido });
    const filtro = new BiquadFilterNode(c, { type: 'bandpass', frequency: 500, Q: 1.1 });
    filtro.frequency.setValueAtTime(420, desde);
    filtro.frequency.exponentialRampToValueAtTime(3600, cima);
    filtro.frequency.exponentialRampToValueAtTime(900, fin);
    const g = new GainNode(c, { gain: 0 });
    g.gain.setValueAtTime(0.0001, desde);
    g.gain.exponentialRampToValueAtTime(vol, cima);
    g.gain.exponentialRampToValueAtTime(0.0001, fin);
    const pan = new StereoPannerNode(c, { pan: -lado });
    pan.pan.setValueAtTime(-lado, desde);
    pan.pan.linearRampToValueAtTime(lado, fin);
    n.connect(filtro).connect(g).connect(pan).connect(mezcla);
    n.start(desde);
    n.stop(fin);
  };
  /** Sintetizador ancho: dos sierras apenas desafinadas por nota, una a cada lado, con el filtro que se abre. */
  const acorde = (notas: number[], t: number, dura: number, vol: number, brillo: number) => {
    for (const lado of [-1, 1]) {
      const filtro = new BiquadFilterNode(c, { type: 'lowpass', frequency: 600, Q: 0.7 });
      filtro.frequency.setValueAtTime(600, t);
      filtro.frequency.exponentialRampToValueAtTime(brillo, t + 0.05);
      filtro.frequency.exponentialRampToValueAtTime(700, t + dura);
      const g = golpe(t, vol / notas.length, 0.012, dura);
      filtro.connect(g);
      for (const f of notas) tono('sawtooth', f, t, t + dura, filtro, lado * 7);
      salida(g, lado * 0.7, 0.4);
    }
  };
  const brillo = (f: number, t: number, vol: number, dura: number, lado = 0) => {
    const g = golpe(t, vol, 0.005, dura);
    tono('sine', f, t, t + dura, g);
    const suave = new GainNode(c, { gain: 0.25 });
    suave.connect(g);
    tono('triangle', f, t, t + dura, suave);
    const alto = golpe(t, vol * 0.18, 0.004, dura * 0.35);
    tono('sine', f * 2, t, t + dura * 0.35, alto);
    salida(g, lado, 0.5);
    salida(alto, -lado, 0.5);
  };

  if (variante === 'breve') {
    bombo(0, 0.4);
    acorde([293.66, 440, 587.33], 0, 0.75, 0.45, 2600);
    brillo(880, 0, 0.22, 0.5);
    brillo(1174.66, 0.12, 0.26, 0.65);
  } else {
    // Entrada: un respiro que lleva al primer golpe.
    soplo(0, GOLPES[0]!.t, GOLPES[0]!.t + 0.22, 0.3, 0.6);
    GOLPES.forEach(({ t, acorde: notas, bajo, canto }, i) => {
      const final = i === GOLPES.length - 1;
      bombo(t, final ? 0.55 : 0.42);
      aire(t, final ? 0.5 : 0.32, final ? 0.42 : 0.17, final ? 2600 : 1900, 0);
      acorde(notas, t, final ? 2 : 0.62, final ? 1.15 : 0.8, final ? 5200 : 2200 + i * 700);
      const g = golpe(t, 0.22, 0.012, final ? 1.5 : 0.55);
      tono('triangle', bajo, t, t + (final ? 1.5 : 0.55), g);
      salida(g, 0, 0);
      brillo(canto, t, final ? 0.36 : 0.26, final ? 1.7 : 0.75, 0);
      if (final) return;
      // Entre golpes: contratiempo ligero y el soplo que trae la siguiente foto.
      aire(t + 0.3, 0.12, 0.07, 6500, i % 2 ? -0.5 : 0.5);
      const sigue = GOLPES[i + 1]!.t;
      soplo(sigue - 0.34, sigue - 0.01, sigue + 0.16, 0.16 + i * 0.05, i % 2 ? -0.8 : 0.8);
    });
    // Subida al nombre y estela de brillos cuando aparece la frase.
    brillo(987.77, NOMBRE_S - 0.3, 0.17, 0.35, -0.4);
    brillo(1108.73, NOMBRE_S - 0.15, 0.2, 0.35, 0.4);
    [880, 1174.66, 1479.98, 1760].forEach((f, i) => brillo(f, NOMBRE_S + 0.45 + i * 0.15, 0.13 - i * 0.02, 0.9, i % 2 ? 0.6 : -0.6));
    soplo(SALIDA_S - 0.25, SALIDA_S + 0.3, SALIDA_S + 0.8, 0.2, 0.5);
  }

  const onda = await c.startRendering();
  const canales = [onda.getChannelData(0), onda.getChannelData(1)];
  let pico = 0;
  for (const d of canales) for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i]!));
  if (pico > 0) for (const d of canales) for (let i = 0; i < d.length; i++) d[i]! *= PICO / pico;
  return onda;
}
