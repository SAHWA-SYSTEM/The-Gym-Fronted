/**
 * Vector facial (128 valores) calculado EN EL NAVEGADOR con @vladmandic/face-api (MIT). Al servidor solo viaja
 * el vector; nunca la foto. Modelos en /models/rostro (detector ligero, 68 puntos y reconocimiento).
 *
 * - Carga perezosa: la librería (~1.3 MB) y los modelos (~7 MB) se descargan la primera vez que se usa la cámara.
 * - Backend WebGL (sin eval, compatible con la CSP estricta); si no hay WebGL, CPU (más lento).
 * - Exige UN rostro centrado, de tamaño suficiente y con buena confianza; si no, devuelve el motivo para guiar
 *   a la persona. No sustituye una prueba de vida (anti-suplantación con fotos): por eso el QR sigue siendo
 *   el método verificado y el personal ve el resultado.
 */
import { tx } from '@/composables/useUiLang';
type FaceApi = typeof import('@vladmandic/face-api');

/** Debe coincidir con config('biometria.modelo') del backend. */
export const MODELO_ROSTRO = 'face-api-128-v1';
const RUTA_MODELOS = `${import.meta.env.BASE_URL || '/'}models/rostro`.replace(/\/{2,}/g, '/');

let carga: Promise<FaceApi> | null = null;

export function camaraDisponible(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && (window.isSecureContext ?? true);
}

export function cargarMotorRostro(): Promise<FaceApi> {
  carga ??= (async () => {
    const faceapi = await import('@vladmandic/face-api');
    const tf = faceapi.tf as any;
    try {
      await tf.setBackend('webgl');
    } catch {
      await tf.setBackend('cpu');
    }
    await tf.ready();
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(RUTA_MODELOS),
      faceapi.nets.faceLandmark68Net.loadFromUri(RUTA_MODELOS),
      faceapi.nets.faceRecognitionNet.loadFromUri(RUTA_MODELOS),
    ]);
    return faceapi;
  })().catch((e) => {
    carga = null;
    throw e;
  });
  return carga;
}

export type MotivoRostro = 'sin-rostro' | 'varios' | 'lejos' | 'borroso' | 'descentrado' | 'oscuro' | 'contraluz' | 'movido';
export interface CalidadRostro { nitidez: number; brillo: number; centrado: number }
export type LecturaRostro =
  | { ok: true; descriptor: number[]; confianza: number; calidad?: CalidadRostro }
  | { ok: false; motivo: MotivoRostro };

const MOTIVOS: Record<string, [string, string]> = {
  'sin-rostro': ['Coloca tu rostro dentro del óvalo.', 'Place your face inside the oval.'],
  varios: ['Solo debe haber una persona frente a la cámara.', 'Only one person should be in front of the camera.'],
  lejos: ['Acércate un poco a la cámara.', 'Move a little closer to the camera.'],
  borroso: ['Mantente quieto, con buena luz de frente.', 'Hold still, with good light in front.'],
  descentrado: ['Centra el rostro dentro del óvalo.', 'Center your face inside the oval.'],
  oscuro: ['Hay poca luz: busca luz de frente.', 'Low light: find light in front of you.'],
  contraluz: ['Hay demasiada luz detrás o de frente: evita ventanas y focos directos.', 'Too much light behind or in front: avoid windows and direct lamps.'],
  movido: ['La imagen salió movida: quédate quieto un momento.', 'The image is blurry: hold still for a moment.'],
};
/** Qué hacer para que la lectura salga bien, en el idioma de la pantalla. */
export const textoMotivo = (motivo: string): string => { const t = MOTIVOS[motivo]; return t ? tx(...t) : ''; };

/** Umbrales del enrolamiento (más exigente que la identificación en el escáner). */
const NITIDEZ_MIN = 18;
const BRILLO_MIN = 55;
const BRILLO_MAX = 215;

let lienzoCalidad: HTMLCanvasElement | null = null;
/**
 * Nitidez (varianza del laplaciano) y brillo medio del recorte del rostro, a 96×96 en escala de grises.
 * Todo en memoria del navegador: el recorte no se guarda ni se envía.
 */
export function medirCalidad(video: HTMLVideoElement, caja: { x: number; y: number; width: number; height: number }): { nitidez: number; brillo: number } {
  const L = 96;
  lienzoCalidad ??= document.createElement('canvas');
  lienzoCalidad.width = L;
  lienzoCalidad.height = L;
  const ctx = lienzoCalidad.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { nitidez: 999, brillo: 128 };
  ctx.drawImage(video, caja.x, caja.y, caja.width, caja.height, 0, 0, L, L);
  const px = ctx.getImageData(0, 0, L, L).data;
  const gris = new Float32Array(L * L);
  let suma = 0;
  for (let i = 0; i < L * L; i++) {
    const g = 0.299 * px[i * 4]! + 0.587 * px[i * 4 + 1]! + 0.114 * px[i * 4 + 2]!;
    gris[i] = g;
    suma += g;
  }
  let n = 0, media = 0, m2 = 0;
  for (let y = 1; y < L - 1; y++) {
    for (let x = 1; x < L - 1; x++) {
      const i = y * L + x;
      const lap = gris[i - 1]! + gris[i + 1]! + gris[i - L]! + gris[i + L]! - 4 * gris[i]!;
      n++;
      const d = lap - media;
      media += d / n;
      m2 += d * (lap - media);
    }
  }
  return { nitidez: Math.round((m2 / Math.max(1, n - 1)) * 10) / 10, brillo: Math.round(suma / (L * L)) };
}

/** Brillo medio de toda la imagen (0–255): casi 0 es cámara tapada, apagada o usada por otro programa. */
export function brilloVideo(video: HTMLVideoElement): number {
  return medirCalidad(video, { x: 0, y: 0, width: video.videoWidth || 1, height: video.videoHeight || 1 }).brillo;
}

/** Miniatura local (para que la persona confirme la toma); nunca se sube al servidor. */
export function miniatura(video: HTMLVideoElement, espejo = true, ancho = 320): string {
  const c = document.createElement('canvas');
  const w = video.videoWidth || ancho;
  const h = video.videoHeight || Math.round(ancho * 0.75);
  c.width = ancho;
  c.height = Math.round((h * ancho) / w);
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  if (espejo) { // igual que la vista previa
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

/** Lee un cuadro del video y devuelve el vector del único rostro visible (o el motivo por el que no). */
export async function leerRostro(video: HTMLVideoElement, opciones2: { estricto?: boolean } = {}): Promise<LecturaRostro> {
  const faceapi = await cargarMotorRostro();
  // inputSize 416 detecta mejor rostros a distancia de mostrador; el umbral bajo deja que la calidad la decida
  // la confianza de abajo (antes 320/0.5 + confianza 0.7 + rostro ≥18 % del ancho: muchos falsos "acércate").
  const opciones = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 });
  const caras = await faceapi.detectAllFaces(video, opciones).withFaceLandmarks().withFaceDescriptors();
  if (caras.length === 0) return { ok: false, motivo: 'sin-rostro' };
  if (caras.length > 1) return { ok: false, motivo: 'varios' };
  const cara = caras[0]!;
  const caja = cara.detection.box;
  const ancho = video.videoWidth || (video as unknown as HTMLCanvasElement).width || 0;
  if (ancho && caja.width < ancho * 0.11) return { ok: false, motivo: 'lejos' };
  if (cara.detection.score < 0.55) return { ok: false, motivo: 'borroso' };
  let calidad: CalidadRostro | undefined;
  if (opciones2.estricto) {
    // Enrolamiento: rostro centrado, bien iluminado y nítido; si no, se guía a la persona en vez de guardar.
    const alto = video.videoHeight || 0;
    if (ancho && caja.width < ancho * 0.18) return { ok: false, motivo: 'lejos' };
    const cx = ancho ? (caja.x + caja.width / 2) / ancho : 0.5;
    const cy = alto ? (caja.y + caja.height / 2) / alto : 0.5;
    const centrado = Math.max(Math.abs(cx - 0.5), Math.abs(cy - 0.47));
    if (centrado > 0.16) return { ok: false, motivo: 'descentrado' };
    if (cara.detection.score < 0.7) return { ok: false, motivo: 'borroso' };
    const m = medirCalidad(video, caja);
    if (m.brillo < BRILLO_MIN) return { ok: false, motivo: 'oscuro' };
    if (m.brillo > BRILLO_MAX) return { ok: false, motivo: 'contraluz' };
    if (m.nitidez < NITIDEZ_MIN) return { ok: false, motivo: 'movido' };
    calidad = { ...m, centrado: Math.round((1 - centrado / 0.16) * 100) / 100 };
  }
  return { ok: true, descriptor: Array.from(cara.descriptor, (x) => Math.round(x * 1e6) / 1e6), confianza: cara.detection.score, calidad };
}

/** Promedio de varias tomas (enrolamiento más estable que con una sola). */
export function promediarDescriptores(tomas: number[][]): number[] {
  const n = tomas.length;
  if (!n) return [];
  return tomas[0]!.map((_, i) => Math.round((tomas.reduce((s, t) => s + (t[i] ?? 0), 0) / n) * 1e6) / 1e6);
}

export function distancia(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
  return Math.sqrt(s);
}
