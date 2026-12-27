/**
 * Catálogo público de ejercicios (public/data/exercises.json, 17 MB sin comprimir, ~2.5 MB por la red).
 *
 *  - Web: se pide al propio sitio, como antes.
 *  - App nativa: el archivo no va dentro del APK (scripts/preparar-nativo.mjs). Se descarga del sitio web
 *    (CORS abierto en public/_headers: es información pública) y se guarda en la Cache API del teléfono, así
 *    funciona sin internet después de la primera vez. Se revisa si hay versión nueva como máximo una vez al día
 *    (en segundo plano, con ETag); si no hay red se usa la copia guardada.
 * Una sola descarga por sesión aunque varias pantallas lo pidan a la vez.
 */
import { Capacitor } from '@capacitor/core';
import { urlMedio } from './medios';

export type EjercicioCatalogo = Record<string, unknown>;

const RUTA = '/data/exercises.json';
const CACHE = 'ff-catalogo-ejercicios-v1';
const CLAVE_REVISION = 'ff_catalogo_ejercicios_revisado';
const UN_DIA = 24 * 60 * 60 * 1000;

let enCurso: Promise<EjercicioCatalogo[]> | null = null;

const aLista = (datos: unknown): EjercicioCatalogo[] => (Array.isArray(datos) ? (datos as EjercicioCatalogo[]) : []);

async function pedir(url: string): Promise<Response> {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit' });
  if (!r.ok) throw new Error(`Catálogo de ejercicios: HTTP ${r.status}`);
  return r;
}

function revisadoHace(): number {
  try { return Date.now() - Number(localStorage.getItem(CLAVE_REVISION) || 0); } catch { return Infinity; }
}

function marcarRevisado(): void {
  try { localStorage.setItem(CLAVE_REVISION, String(Date.now())); } catch { /* almacenamiento bloqueado */ }
}

/** Descarga y guarda en la caché del teléfono. Devuelve la lista. */
async function descargarYGuardar(url: string, cache: Cache | null): Promise<EjercicioCatalogo[]> {
  const r = await pedir(url);
  if (cache) {
    try { await cache.put(url, r.clone()); marcarRevisado(); } catch { /* sin espacio: se usa solo en memoria */ }
  }
  return aLista(await r.json());
}

/** Nativo: copia guardada primero; red si no hay copia o si ya pasó un día (en segundo plano). Exportado para pruebas. */
export async function cargarNativo(url: string): Promise<EjercicioCatalogo[]> {
  const cache = typeof caches !== 'undefined' ? await caches.open(CACHE).catch(() => null) : null;
  const guardada = cache ? await cache.match(url).catch(() => undefined) : undefined;
  if (!guardada) return descargarYGuardar(url, cache);

  if (revisadoHace() > UN_DIA && cache) {
    // Revisión en segundo plano: la pantalla no espera los ~2.5 MB.
    void descargarYGuardar(url, cache).catch(() => { /* sin red: se queda la copia guardada */ });
  }
  try {
    return aLista(await guardada.json());
  } catch {
    // Copia dañada: se descarta y se vuelve a bajar.
    await cache?.delete(url).catch(() => false);
    return descargarYGuardar(url, cache);
  }
}

/** Lista completa del catálogo. Lanza si no se pudo obtener (sin red y sin copia guardada). */
export function cargarCatalogoEjercicios(): Promise<EjercicioCatalogo[]> {
  if (!enCurso) {
    const url = urlMedio(RUTA);
    enCurso = (Capacitor.isNativePlatform() ? cargarNativo(url) : pedir(url).then((r) => r.json()).then(aLista))
      .catch((e) => { enCurso = null; throw e; }); // un fallo no queda memorizado: el siguiente intento reintenta
  }
  return enCurso;
}

/** Solo pruebas. */
export function _reiniciarCatalogo(): void {
  enCurso = null;
}
