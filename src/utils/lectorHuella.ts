/**
 * Enlace con "SAHWA Lector" (lector-huella/), el programa de la computadora de recepción que maneja el lector de
 * huella USB. Atiende en http://localhost:5892 solo a esta página; la huella nunca sale de esa computadora.
 *
 * El navegador pide permiso la primera vez, así que solo se busca el programa al registrar una huella o si este equipo
 * ya lo usó antes (`lectorActivado`).
 */
import { ref } from 'vue';

const BASE = 'http://localhost:5892';
const CLAVE = 'sahwa-lector-huella';
export const DESCARGA_LECTOR = '/lector/SAHWA-Lector.zip';

export type EstadoLector = {
  sdk: boolean;
  lector: boolean;
  huellas: number;
  registro: null | { id: string; fase: 'esperando' | 'listo' | 'duplicada' | 'fallo' | 'vencido'; tomas: number; total: number; aviso: '' | 'levantar' | 'distinto' };
  lectura: { n: number; id: string; reconocida: boolean };
};
export type SituacionLector = 'sin-uso' | 'sin-programa' | 'sin-driver' | 'sin-lector' | 'listo';
/** Situación del lector en este equipo mientras hay una pantalla atenta a él. */
export const situacionLector = ref<SituacionLector>('sin-uso');

/** El programa solo existe para Windows. */
export const equipoConLector = (): boolean => typeof navigator !== 'undefined' && /Windows NT/.test(navigator.userAgent);
export const lectorActivado = (): boolean => {
  try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; }
};

export async function pedirLector<T = EstadoLector>(ruta: string, cuerpo?: object): Promise<T> {
  const r = await fetch(`${BASE}${ruta}`, {
    ...(cuerpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : {}),
    cache: 'no-store',
    credentials: 'omit',
  });
  if (!r.ok) throw new Error(`lector ${r.status}`);
  return r.json() as Promise<T>;
}

/** Consulta el programa; null si no está abierto o el navegador no tiene permiso. */
export async function estadoLector(): Promise<EstadoLector | null> {
  try {
    const e = await pedirLector('/estado');
    try { localStorage.setItem(CLAVE, '1'); } catch { /* sin almacenamiento */ }
    situacionLector.value = !e.sdk ? 'sin-driver' : e.lector ? 'listo' : 'sin-lector';
    return e;
  } catch {
    situacionLector.value = 'sin-programa';
    return null;
  }
}

type Aviso = (id: string) => void;
const atentos = new Set<Aviso>();
let reloj = 0;
let ultima = -1;

const vigilar = async () => {
  const e = await estadoLector();
  if (!atentos.size) return;
  if (e) {
    // La primera consulta (o un programa recién reabierto) solo marca desde dónde contar.
    if (ultima >= 0 && e.lectura.n > ultima) atentos.forEach((f) => f(e.lectura.reconocida ? e.lectura.id : ''));
    ultima = e.lectura.n;
  } else ultima = -1;
  reloj = window.setTimeout(vigilar, e ? (e.lector ? 450 : 2000) : 6000);
};

/** Avisa de cada dedo leído: el identificador del socio o '' si esa huella no está en este equipo. */
export function vigilarLector(f: Aviso): () => void {
  if (!equipoConLector() || !lectorActivado()) return () => {};
  atentos.add(f);
  if (atentos.size === 1) { ultima = -1; void vigilar(); }
  return () => {
    atentos.delete(f);
    if (!atentos.size) window.clearTimeout(reloj);
  };
}
