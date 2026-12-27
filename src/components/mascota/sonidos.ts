/**
 * Voces de las mascotas, generadas en el momento con Web Audio (nada que descargar).
 * Imitan cómo suena un animal: una «garganta» (tono con aspereza y aire) que pasa por una boca que abre y cierra (formantes).
 * Solo suenan después de un toque; los navegadores no dejan sonar antes.
 */
import type { Especie, Genero } from './catalogo';

export type Gesto = 'saludar' | 'jugar' | 'abrazar' | 'tocar';
let ctx: AudioContext | null = null, salida: GainNode | null = null, ruido: AudioBuffer | null = null;

function preparar(): { a: AudioContext; o: GainNode; r: AudioBuffer } | null {
  try {
    if (!ctx) {
      ctx = new AudioContext(); salida = ctx.createGain(); salida.gain.value = 0.55;
      const tope = ctx.createDynamicsCompressor(); salida.connect(tope); tope.connect(ctx.destination);
      // Eco corto de habitación para que no suene «pegado» al oído.
      const n = ctx.sampleRate * 0.35, ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 5); }
      const sala = ctx.createConvolver(); sala.buffer = ir; const g = ctx.createGain(); g.gain.value = 0.16; salida.connect(sala); sala.connect(g); g.connect(tope);
      ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return { a: ctx, o: salida!, r: ruido! };
  } catch { return null; }
}

type Curva = Array<[t: number, v: number]>;
interface Voz { dur: number; tono: Curva; vol: Curva; f1: Curva; f2: Curva; aire?: number; ronco?: number; vib?: [hz: number, prof: number]; onda?: OscillatorType; q?: number }
const seguir = (p: AudioParam, c: Curva, t0: number, dur: number, k = 1) => { p.setValueAtTime(Math.max(0.0001, c[0]![1] * k), t0); for (const [t, v] of c) p.linearRampToValueAtTime(Math.max(0.0001, v * k), t0 + t * dur); };

function voz(v: Voz, cuando = 0, k = 1) {
  const s = preparar(); if (!s) return;
  const { a, o, r } = s, t0 = a.currentTime + 0.02 + cuando, fin = t0 + v.dur + 0.05;
  const mezcla = a.createGain(), env = a.createGain(); seguir(env.gain, v.vol, t0, v.dur);
  const osc = a.createOscillator(); osc.type = v.onda ?? 'sawtooth'; seguir(osc.frequency, v.tono, t0, v.dur, k * (0.97 + Math.random() * 0.06));
  const gOsc = a.createGain(); gOsc.gain.value = 0.5; osc.connect(gOsc); gOsc.connect(mezcla);
  const fuentes: AudioScheduledSourceNode[] = [osc];
  if (v.vib) { const l = a.createOscillator(), g = a.createGain(); l.frequency.value = v.vib[0]; g.gain.value = v.vib[1]; l.connect(g); g.connect(osc.frequency); fuentes.push(l); }
  if (v.ronco) { const l = a.createOscillator(), g = a.createGain(); l.type = 'square'; l.frequency.value = v.ronco; g.gain.value = 0.42; l.connect(g); g.connect(gOsc.gain); fuentes.push(l); }
  const n = a.createBufferSource(), gN = a.createGain(); n.buffer = r; n.loop = true; gN.gain.value = v.aire ?? 0.08; n.connect(gN); gN.connect(mezcla); fuentes.push(n);
  for (const [f, amp] of [[v.f1, 1], [v.f2, 0.7]] as const) { const b = a.createBiquadFilter(), g = a.createGain(); b.type = 'bandpass'; b.Q.value = v.q ?? 4; seguir(b.frequency, f, t0, v.dur, Math.sqrt(k)); g.gain.value = amp * 2.2; mezcla.connect(b); b.connect(g); g.connect(env); }
  env.connect(o);
  fuentes.forEach((f) => { f.start(t0); f.stop(fin); });
  osc.onended = () => { env.disconnect(); mezcla.disconnect(); };
}

const golpe = (d: number, p = 0.08): Curva => [[0, 0], [p, 1], [d, 0.55], [1, 0]];
const LADRIDO: Voz = { dur: 0.17, tono: [[0, 330], [0.25, 560], [1, 260]], vol: golpe(0.55), f1: [[0, 500], [0.3, 1050], [1, 520]], f2: [[0, 1300], [0.3, 2100], [1, 1300]], aire: 0.3, ronco: 68 };
const MAULLIDO: Voz = { dur: 0.72, tono: [[0, 480], [0.25, 720], [0.6, 660], [1, 430]], vol: [[0, 0], [0.12, 0.7], [0.45, 0.8], [1, 0]], f1: [[0, 380], [0.35, 980], [0.7, 850], [1, 430]], f2: [[0, 2400], [0.35, 1750], [1, 1050]], aire: 0.07, vib: [6, 9] };
const RONRONEO: Voz = { dur: 1.7, tono: [[0, 27], [0.5, 25], [1, 27]], vol: [[0, 0], [0.15, 1], [0.45, 0.75], [0.6, 1], [1, 0]], f1: [[0, 190], [1, 190]], f2: [[0, 420], [1, 420]], aire: 0.3, ronco: 26, q: 1.4 };
const GRAZNIDO: Voz = { dur: 0.34, tono: [[0, 260], [0.2, 390], [0.7, 360], [1, 240]], vol: golpe(0.75), f1: [[0, 750], [0.4, 1150], [1, 800]], f2: [[0, 1900], [1, 1750]], aire: 0.16, ronco: 42 };
const ZORRO: Voz = { dur: 0.2, tono: [[0, 620], [0.3, 1050], [1, 540]], vol: golpe(0.5), f1: [[0, 900], [0.4, 1500], [1, 900]], f2: [[0, 2600], [1, 2200]], aire: 0.25, ronco: 54 };
const CROAR: Voz = { dur: 0.3, tono: [[0, 125], [0.5, 165], [1, 175]], vol: [[0, 0], [0.15, 0.6], [0.8, 1], [1, 0]], f1: [[0, 420], [1, 760]], f2: [[0, 1100], [1, 1500]], aire: 0.05, ronco: 34 };
const OSO: Voz = { dur: 0.75, tono: [[0, 120], [0.3, 175], [1, 95]], vol: [[0, 0], [0.2, 0.9], [0.6, 0.8], [1, 0]], f1: [[0, 330], [0.4, 620], [1, 330]], f2: [[0, 950], [0.4, 1250], [1, 850]], aire: 0.22, ronco: 29 };
const BALIDO: Voz = { dur: 0.42, tono: [[0, 430], [0.4, 520], [1, 400]], vol: golpe(0.75), f1: [[0, 620], [0.4, 900], [1, 600]], f2: [[0, 1650], [1, 1500]], aire: 0.08, vib: [15, 34] };
const CHILLIDO: Voz = { dur: 0.11, tono: [[0, 950], [0.4, 1350], [1, 1050]], vol: golpe(0.5), f1: [[0, 1100], [1, 1400]], f2: [[0, 2700], [1, 2900]], aire: 0.14 };
const SUSPIRO: Voz = { dur: 0.6, tono: [[0, 420], [0.3, 470], [1, 300]], vol: [[0, 0], [0.25, 0.5], [1, 0]], f1: [[0, 420], [1, 330]], f2: [[0, 1100], [1, 900]], aire: 0.12, onda: 'triangle', vib: [5, 6] };

const RUGIDO: Voz = { dur: 0.95, tono: [[0, 95], [0.25, 150], [0.6, 130], [1, 70]], vol: [[0, 0], [0.18, 1], [0.6, 0.85], [1, 0]], f1: [[0, 380], [0.35, 760], [1, 360]], f2: [[0, 1000], [0.35, 1500], [1, 900]], aire: 0.3, ronco: 33 };
const RELINCHO: Voz = { dur: 0.85, tono: [[0, 620], [0.2, 980], [0.6, 760], [1, 420]], vol: golpe(0.7), f1: [[0, 800], [0.3, 1300], [1, 700]], f2: [[0, 2400], [1, 1800]], aire: 0.14, vib: [13, 85] };
const BURBUJA: Voz = { dur: 0.16, tono: [[0, 380], [1, 860]], vol: golpe(0.5), f1: [[0, 500], [1, 1000]], f2: [[0, 1300], [1, 2000]], aire: 0.04, onda: 'triangle' };

const VOCES: Record<Especie, { v: Voz; k?: number; saluda: number[]; mimo: Voz }> = {
  perro: { v: LADRIDO, saluda: [0, 0.27], mimo: SUSPIRO }, gato: { v: MAULLIDO, saluda: [0], mimo: RONRONEO },
  pinguino: { v: GRAZNIDO, saluda: [0, 0.38], mimo: SUSPIRO }, zorro: { v: ZORRO, saluda: [0, 0.22, 0.42], mimo: SUSPIRO },
  rana: { v: CROAR, saluda: [0, 0.38], mimo: { ...CROAR, dur: 0.6 } }, oso_pardo: { v: OSO, k: 1.35, saluda: [0], mimo: SUSPIRO },
  oso_polar: { v: OSO, k: 1.25, saluda: [0], mimo: SUSPIRO }, panda: { v: BALIDO, saluda: [0, 0.46], mimo: SUSPIRO },
  leon: { v: RUGIDO, saluda: [0], mimo: RONRONEO }, tigre: { v: RUGIDO, k: 1.12, saluda: [0], mimo: RONRONEO }, koala: { v: OSO, k: 1.7, saluda: [0], mimo: SUSPIRO },
  mapache: { v: CHILLIDO, k: 0.7, saluda: [0, 0.14, 0.28], mimo: SUSPIRO }, ajolote: { v: BURBUJA, saluda: [0, 0.18, 0.36], mimo: { ...BURBUJA, dur: 0.4 } }, capibara: { v: CHILLIDO, k: 0.8, saluda: [0, 0.2], mimo: SUSPIRO },
  dragon: { v: RUGIDO, k: 1.4, saluda: [0], mimo: RONRONEO }, unicornio: { v: RELINCHO, saluda: [0], mimo: SUSPIRO },
  conejo: { v: CHILLIDO, saluda: [0, 0.15], mimo: SUSPIRO }, generico: { v: BALIDO, k: 1.3, saluda: [0], mimo: SUSPIRO },
};

/** `joven`: 0 adulto … 1 cría (más agudo). Ella tiene la voz un poco más aguda que él. */
export function sonar(e: Especie, gesto: Gesto, joven = 0, genero: Genero = '') {
  const x = VOCES[e], k = (x.k ?? 1) * (1 + joven * 0.38) * (genero === 'F' ? 1.14 : genero === 'M' ? 0.94 : 1);
  if (gesto === 'abrazar') return voz(x.mimo, 0.1, x.mimo === RONRONEO ? 1 : k);
  if (gesto === 'tocar') return voz(x.v, 0, k * 1.1);
  const veces = gesto === 'jugar' ? [...x.saluda, (x.saluda[x.saluda.length - 1] ?? 0) + x.v.dur + 0.5] : x.saluda;
  veces.forEach((t, i) => voz(x.v, t, k * (1 + i * 0.05)));
}
/** Golpecitos en el cascarón. */
export const sonarHuevo = () => [0, 0.13].forEach((t) => voz({ dur: 0.05, tono: [[0, 1500], [1, 900]], vol: golpe(0.3), f1: [[0, 1900], [1, 1500]], f2: [[0, 3400], [1, 3000]], aire: 0.6, onda: 'triangle' }, t));
