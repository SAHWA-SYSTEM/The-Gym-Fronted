/**
 * Medidas del cuerpo a partir de dos fotos, una de frente y otra de lado. Todo corre en el teléfono: las fotos nunca se suben.
 * La silueta la separa BodyPix (Google, Apache 2.0) con el mismo motor WebGL del registro facial, así que no pide WebAssembly.
 * La estatura del socio da la escala; el ancho y el fondo de cada zona se convierten en contorno con la forma de su propia figura.
 */
import type { Datos, Medidas, Persona, Zona } from './figura';
import { formar } from './figura';

export type Fuente = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement;
type Punto = { x: number; y: number; v: number };
/** Silueta en una cuadrícula: `mide` es la probabilidad de cuerpo en cada celda y `escala` los píxeles de la foto por celda. */
export interface Silueta { ancho: number; alto: number; mide: Float32Array; brazo: Float32Array; ox: number; oy: number; escala: number; puntos: Punto[]; arriba: number; abajo: number; izq: number; der: number; /** Silueta fina, un valor por píxel del recorte; solo en la lectura final. */ fina?: { w: number; h: number; m: Float32Array } }

const PASO = 8;
/** Altura de la lectura final. Más grande no mide mejor: la red pierde de vista el cuerpo completo. */
const LADO = 449;
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- el motor viene dentro de face-api y no publica sus tipos */
let carga: Promise<{ tf: any; red: any }> | null = null;
export function cargarSilueta() {
  carga ??= (async () => {
    const tf = (await import('@vladmandic/face-api')).tf as any;
    try { await tf.setBackend('webgl'); } catch { await tf.setBackend('cpu'); }
    await tf.ready();
    const red = await tf.loadGraphModel(`${import.meta.env.BASE_URL || '/'}models/silueta/model.json`.replace(/\/{2,}/g, '/'));
    return { tf, red };
  })().catch((e) => { carga = null; throw e; });
  return carga;
}
const medidaDe = (f: Fuente) => (f instanceof HTMLVideoElement ? [f.videoWidth, f.videoHeight] : f instanceof HTMLImageElement ? [f.naturalWidth, f.naturalHeight] : [f.width, f.height]) as [number, number];

/** Analiza un recorte de la foto. `lado` es la altura de entrada de la red: más grande, más fino y más lento. */
async function analizar(f: Fuente, x: number, y: number, w: number, h: number, lado: number, fino = false): Promise<Silueta> {
  const { tf, red } = await cargarSilueta(), H = Math.round(lado / PASO) * PASO + 1, W = Math.round((lado * w) / h / PASO) * PASO + 1;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#7f7f7f'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(f, x, y, w, h, 0, 0, W, H);
  const sal = tf.tidy(() => {
    const [s, k, o, p] = red.execute(tf.expandDims(tf.sub(tf.div(tf.cast(tf.browser.fromPixels(c), 'float32'), 127.5), 1)), ['float_segments', 'float_heatmaps', 'float_short_offsets', 'float_part_heatmaps']);
    return [tf.sigmoid(s), tf.sigmoid(k), o, tf.max(tf.slice(p, [0, 0, 0, 2], [-1, -1, -1, 10]), 3), tf.max(tf.slice(p, [0, 0, 0, 12], [-1, -1, -1, 10]), 3)].map((t: any) => tf.squeeze(t, t.shape[0] === 1 ? [0] : undefined));
  });
  const [seg, cal, des, bra, tor] = (await Promise.all(sal.map((t: any) => t.data()))) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
  const [alto, ancho] = sal[0].shape as [number, number]; sal.forEach((t: any) => t.dispose());
  const puntos: Punto[] = Array.from({ length: 17 }, (_, i) => {
    let v = 0, q = 0; for (let j = 0; j < alto * ancho; j++) if (cal[j * 17 + i]! > v) { v = cal[j * 17 + i]!; q = j; }
    return { y: Math.floor(q / ancho) + des[q * 34 + i]! / PASO, x: (q % ancho) + des[q * 34 + 17 + i]! / PASO, v };
  });
  const brazo = new Float32Array(alto * ancho).map((_, j) => bra[j]! - tor[j]!);
  // Solo cuenta la mancha más grande: así una planta o alguien al fondo no cambia la estatura en píxeles.
  const mide = Float32Array.from(seg), de = new Int32Array(mide.length).fill(-1); let mayor = -1, area = 0;
  for (let j = 0; j < mide.length; j++) if (de[j]! < 0 && mide[j]! > 0.5) { const pila = [j]; let n = 0; de[j] = j; while (pila.length) { const q = pila.pop()!; n++; const X = q % ancho; for (const r of [X ? q - 1 : -1, X < ancho - 1 ? q + 1 : -1, q - ancho, q + ancho]) if (r >= 0 && r < mide.length && de[r]! < 0 && mide[r]! > 0.5) { de[r] = j; pila.push(r); } } if (n > area) { area = n; mayor = j; } }
  for (let j = 0; j < mide.length; j++) if (mide[j]! > 0.5 && de[j] !== mayor) mide[j] = 0;
  const s: Silueta = { ancho, alto, mide, brazo, ox: x, oy: y, escala: h / (alto - 1), puntos, arriba: 0, abajo: 0, izq: 0, der: 0 };
  if (area < 12) return s;
  // Huecos (entre las piernas no: ahí sí pasa el fondo): lo que queda encerrado por el cuerpo (una prenda oscura, por ejemplo) también es cuerpo.
  const libre = new Uint8Array(mide.length), cola: number[] = []; for (let i = 0; i < ancho; i++) cola.push(i, (alto - 1) * ancho + i); for (let j = 0; j < alto; j++) cola.push(j * ancho, j * ancho + ancho - 1);
  while (cola.length) { const q = cola.pop()!; if (libre[q] || mide[q]! > 0.5) continue; libre[q] = 1; const X = q % ancho; if (X) cola.push(q - 1); if (X < ancho - 1) cola.push(q + 1); if (q >= ancho) cola.push(q - ancho); if (q < mide.length - ancho) cola.push(q + ancho); }
  const tope = Math.round((puntos[11]!.y + puntos[12]!.y) / 2 + 2) * ancho;
  for (let j = 0; j < Math.min(tope, mide.length); j++) if (!libre[j] && mide[j]! <= 0.5) mide[j] = 0.9;
  // Orillas con precisión menor a una celda: se interpola donde la probabilidad cruza la mitad.
  const fila = (j: number) => { let m = 0; for (let i = 0; i < ancho; i++) m = Math.max(m, mide[j * ancho + i]!); return m; }, col = (i: number) => { let m = 0; for (let j = 0; j < alto; j++) m = Math.max(m, mide[j * ancho + i]!); return m; };
  const orilla = (v: (i: number) => number, n: number, d: 1 | -1) => { let i = d > 0 ? 0 : n - 1; while (i >= 0 && i < n && v(i) <= 0.5) i += d; if (i <= 0 || i >= n - 1) return i; const a = v(i - d), b = v(i); return i - d * ((b - 0.5) / Math.max(1e-6, b - a)); };
  s.arriba = orilla(fila, alto, 1); s.abajo = orilla(fila, alto, -1); s.izq = orilla(col, ancho, 1); s.der = orilla(col, ancho, -1);
  if (fino) { s.fina = pulir(s, g.getImageData(0, 0, W, H)); const [a, b] = extremos(s.fina); if (b > a) { s.arriba = a / PASO; s.abajo = b / PASO; } }
  return s;
}

/**
 * Repaso por color: la red trabaja en celdas de 8 píxeles y a veces rellena el hueco entre el brazo y la cintura o recorta
 * el pecho. Cerca de la orilla cada píxel se compara con los colores vecinos que seguro son cuerpo y los que seguro son fondo.
 */
function pulir(s: Silueta, foto: ImageData) {
  const { width: w, height: h, data } = foto, { ancho: A, alto: B, mide } = s, seguro = new Int8Array(A * B);
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) {
    let min = 1, max = 0;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const q = Math.max(0, Math.min(B - 1, j + v)) * A + Math.max(0, Math.min(A - 1, i + u)), x = mide[q]!; if (Math.abs(u) < 2 && Math.abs(v) < 2 && x < min) min = x; if (x > max) max = x; }
    seguro[j * A + i] = min > 0.93 ? 1 : max < 0.12 ? -1 : 0;
  }
  const color = (i: number, j: number) => { const q = (Math.min(h - 1, j * PASO) * w + Math.min(w - 1, i * PASO)) * 4; return [data[q]!, data[q + 1]!, data[q + 2]!] as const; };
  const m = new Float32Array(w * h);
  for (let J = 0; J < B - 1; J++) for (let I = 0; I < A - 1; I++) {
    const e = [seguro[J * A + I]!, seguro[J * A + I + 1]!, seguro[(J + 1) * A + I]!, seguro[(J + 1) * A + I + 1]!], todos = e[0] === e[1] && e[1] === e[2] && e[2] === e[3] ? e[0]! : 0;
    const dentro: (readonly [number, number, number])[] = [], fuera: typeof dentro = [];
    if (!todos) for (let v = -5; v <= 6; v++) for (let u = -7; u <= 8; u++) { const i = I + u, j = J + v; if (i < 0 || j < 0 || i >= A || j >= B) continue; const t = seguro[j * A + i]!; if (t > 0 && Math.abs(v) < 5) dentro.push(color(i, j)); else if (t < 0) fuera.push(color(i, j)); }
    const cerca = (l: typeof dentro, r: number, g: number, b: number) => { let d = 1e9, d2 = 1e9; for (const c of l) { const x = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (x < d) { d2 = d; d = x; } else if (x < d2) d2 = x; } return Math.sqrt((d + d2) / 2); };
    for (let y = 0; y < PASO; y++) for (let x = 0; x < PASO; x++) {
      const X = I * PASO + x, Y = J * PASO + y, q = Y * w + X;
      if (todos) { m[q] = todos > 0 ? 1 : 0; continue; }
      const u = x / PASO, v = y / PASO, k = J * A + I, red = (mide[k]! * (1 - u) + mide[k + 1]! * u) * (1 - v) + (mide[k + A]! * (1 - u) + mide[k + A + 1]! * u) * v;
      if (dentro.length < 3 || fuera.length < 3) { m[q] = red; continue; }
      const r = data[q * 4]!, g = data[q * 4 + 1]!, b = data[q * 4 + 2]!, a = cerca(dentro, r, g, b) + 4, c = cerca(fuera, r, g, b) + 4, peso = Math.min(0.75, Math.abs(a - c) / 26);
      m[q] = red * (1 - peso) + (c / (a + c) > 0.5 ? Math.min(1, 0.5 + (c / (a + c) - 0.5) * 1.6) : Math.max(0, 0.5 + (c / (a + c) - 0.5) * 1.6)) * peso;
    }
  }
  // Promedio de 5 × 5 para quitar puntos sueltos del ruido de la cámara.
  const t = new Float32Array(w * h), z = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 2; x < w - 2; x++) { const q = y * w + x; t[q] = (m[q - 2]! + m[q - 1]! + m[q]! + m[q + 1]! + m[q + 2]!) / 5; }
  for (let y = 2; y < h - 2; y++) for (let x = 0; x < w; x++) { const q = y * w + x; z[q] = (t[q - 2 * w]! + t[q - w]! + t[q]! + t[q + w]! + t[q + 2 * w]!) / 5; }
  return { w, h, m: z };
}
/** Primera y última fila con cuerpo: cabeza y pies. */
function extremos({ w, h, m }: { w: number; h: number; m: Float32Array }) { let a = -1, b = -1; for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if (m[y * w + x]! > 0.5) n++; if (n > 4) { if (a < 0) a = y; b = y; } } return [a, b] as const; }

export type Aviso = 'nadie' | 'lejos' | 'cerca' | 'centro' | 'brazos' | 'gira' | 'frente' | null;
/** Lectura rápida para guiar a la persona frente a la cámara. */
export async function mirar(f: Fuente, vista: 'frente' | 'lado'): Promise<{ aviso: Aviso; s: Silueta }> {
  const [w, h] = medidaDe(f), s = await analizar(f, 0, 0, w, h, 257);
  return { aviso: revisar(s, vista), s };
}
function revisar(s: Silueta, vista: 'frente' | 'lado'): Aviso {
  const alto = s.abajo - s.arriba, [hi, hd, ci, cd] = [s.puntos[5]!, s.puntos[6]!, s.puntos[11]!, s.puntos[12]!];
  if (alto < s.alto * 0.2 || Math.max(hi.v, hd.v) < 0.25) return 'nadie';
  if (s.arriba < 0.4 || s.abajo > s.alto - 1.4 || s.izq < 0.2 || s.der > s.ancho - 1.2) return s.arriba < 0.4 || s.abajo > s.alto - 1.4 ? 'cerca' : 'centro';
  if (alto < s.alto * 0.52) return 'lejos';
  const torso = (ci.y + cd.y - hi.y - hd.y) / 2, hombros = Math.abs(hi.x - hd.x) / Math.max(1, torso);
  if (vista === 'frente') { if (hombros < 0.42) return 'frente'; const m = [s.puntos[9]!, s.puntos[10]!], c = (ci.x + cd.x) / 2; if (m.some((p) => p.v > 0.3 && Math.abs(p.x - c) < torso * 0.4)) return 'brazos'; } else if (hombros > 0.5) return 'gira';
  return null;
}
/** Lectura fina: vuelve a analizar solo el recorte de la persona, a la mayor resolución. */
export async function leerSilueta(f: Fuente): Promise<Silueta | null> {
  const [w, h] = medidaDe(f), a = await analizar(f, 0, 0, w, h, 385); if (a.abajo - a.arriba < a.alto * 0.15) return null;
  // Recorte siempre con la misma proporción: la red ya quedó compilada para ese tamaño y la segunda foto sale rápido.
  const H = (a.abajo - a.arriba) * a.escala * 1.12, W = Math.max(H * 0.62, (a.der - a.izq) * a.escala * 1.08), cx = ((a.izq + a.der) / 2) * a.escala, cy = ((a.arriba + a.abajo) / 2) * a.escala, k = Math.max(H, W / 0.62);
  return analizar(f, cx - k * 0.31, cy - k / 2, k * 0.62, k, LADO, true);
}

const valor = (s: Silueta, m: Float32Array, x: number, y: number) => { const X = Math.max(0, Math.min(s.ancho - 1.001, x)), Y = Math.max(0, Math.min(s.alto - 1.001, y)), i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, q = j * s.ancho + i; return (m[q]! * (1 - u) + m[q + 1]! * u) * (1 - v) + (m[q + s.ancho]! * (1 - u) + m[q + s.ancho + 1]! * u) * v; };
/** Qué tanto es cuerpo un punto, en la silueta fina si la hay. */
const cuerpo = (s: Silueta, x: number, y: number) => { const f = s.fina; if (!f) return valor(s, s.mide, x, y); const X = Math.round(x * PASO), Y = Math.round(y * PASO); return X < 0 || Y < 0 || X >= f.w || Y >= f.h ? 0 : f.m[Y * f.w + X]!; };
/** Avanza desde un punto dentro del cuerpo hasta salir de él; con `sinBrazo`, también se detiene al llegar al brazo. */
function salir(s: Silueta, x: number, y: number, dx: number, dy: number, sinBrazo = false, soloBrazo = false) {
  let d = 0;
  while (d < s.ancho) { const X = x + dx * d, Y = y + dy * d; if (X < 0 || X > s.ancho - 1 || cuerpo(s, X, Y) < 0.5) break; if (sinBrazo && valor(s, s.brazo, X, Y) > 0) return d; if (soloBrazo && valor(s, s.brazo, X, Y) < 0) return d; d += 0.1; }
  return d;
}
/** Fondo del cuerpo visto de lado: el tramo más largo de la fila, sin el brazo o la mano que asome por delante o por detrás. */
function grueso(s: Silueta, y: number) {
  let mejor = [0, 0], desde = -1;
  for (let x = 0; x < s.ancho; x += 0.1) { const hay = x < s.ancho - 1 && cuerpo(s, x, y) >= 0.5; if (hay && desde < 0) desde = x; if (!hay && desde >= 0) { if (x - desde > mejor[1]! - mejor[0]!) mejor = [desde, x]; desde = -1; } }
  let [a, b] = mejor as [number, number]; const max = (b - a) * 0.35, A = a, B = b;
  while (a < A + max && valor(s, s.brazo, a, y) > 0) a += 0.1; while (b > B - max && valor(s, s.brazo, b, y) > 0) b -= 0.1;
  if (a >= A + max) a = A; if (b <= B - max) b = B; // el brazo tapa todo el torso: no asoma, solo está delante
  return b - a;
}
const elipse = (a: number, b: number) => { const A = a / 2, B = b / 2; return Math.PI * (3 * (A + B) - Math.sqrt((3 * A + B) * (A + 3 * B))); };
const CORTE = 0.012;

export function medirSiluetas(D: Datos, q: Persona & { estatura: number }, frente: Silueta, lado: Silueta): Medidas {
  const alto = q.estatura * 100, cmF = alto / (frente.abajo - frente.arriba), cmL = alto / (lado.abajo - lado.arriba);
  const P = frente.puntos, eje = (P[5]!.x + P[6]!.x + P[11]!.x + P[12]!.x) / 4, sal: Medidas = {};
  let fig = formar(D, q);
  // Dos vueltas: la forma del cuerpo ya ajustado dice cuánto se aparta cada contorno de una elipse perfecta.
  for (let v = 0; v < 2; v++) {
    for (const z of ['pecho', 'cintura', 'cadera', 'pierna'] as const) {
      const c = fig.guias[z], nivel = c.reduce((a, p) => a + p[1]!, 0) / c.length / fig.alto, yF = frente.abajo - nivel * (frente.abajo - frente.arriba), yL = lado.abajo - nivel * (lado.abajo - lado.arriba);
      const lista: number[] = [], fondo: number[] = [];
      for (const dy of [-CORTE, 0, CORTE]) {
        const y = yF + dy * (frente.abajo - frente.arriba), Y = yL + dy * (lado.abajo - lado.arriba);
        if (z === 'pierna') { for (const r of [P[13]!, P[14]!]) { const cad = r === P[13] ? P[11]! : P[12]!, x = cad.x + (r.x - cad.x) * Math.max(0, Math.min(1, (y - cad.y) / Math.max(1, r.y - cad.y))), fuera = Math.sign(cad.x - eje) || 1, a = salir(frente, x, y, fuera, 0, true), b = Math.min(salir(frente, x, y, -fuera, 0), Math.abs(x - eje)); lista.push(a + b); } }
        else lista.push(salir(frente, eje, y, 1, 0, true) + salir(frente, eje, y, -1, 0, true));
        fondo.push(grueso(lado, Y));
      }
      const media = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]!, a = media(lista) * cmF, b = media(fondo) * cmL;
      const xs = c.map((p) => p[0]!), zs = c.map((p) => p[2]!), f = alto / 100 / fig.alto * 100, mA = (Math.max(...xs) - Math.min(...xs)) * f, mB = (Math.max(...zs) - Math.min(...zs)) * f;
      if (a > 5 && b > 5) sal[z] = fig.cm[z] * (elipse(a, b) / elipse(mA, mB));
    }
    const brazos = ([[5, 7], [6, 8]] as const).map(([h, c]) => [P[h]!, P[c]!] as const).filter(([h, c]) => Math.min(h.v, c.v) > 0.3).map(([h, c]) => { const l = Math.hypot(c.x - h.x, c.y - h.y) || 1, nx = -(c.y - h.y) / l, ny = (c.x - h.x) / l, x = h.x + (c.x - h.x) * 0.62, y = h.y + (c.y - h.y) * 0.62; return salir(frente, x, y, nx, ny, false, true) + salir(frente, x, y, -nx, -ny, false, true); });
    if (brazos.length) sal.brazo = Math.min(...brazos) * cmF * Math.PI * 1.02;
    fig = formar(D, { ...q, medidas: sal });
  }
  // Fuera de lo que mide una persona, mejor no proponer nada que proponer un disparate.
  const LIMITE: Record<Zona, [number, number]> = { pecho: [0.38, 1], cintura: [0.3, 1.05], cadera: [0.4, 1.1], brazo: [0.11, 0.36], pierna: [0.2, 0.6] };
  for (const z of Object.keys(sal) as Zona[]) { const r = sal[z]! / alto; if (!(r > LIMITE[z][0] && r < LIMITE[z][1])) delete sal[z]; else sal[z] = Math.round(sal[z]! * 2) / 2; }
  return sal;
}
