/**
 * URL de los medios del catálogo de ejercicios: GIFs (public/videos/, ~127 MB), miniaturas (public/images/, 12 MB)
 * y el catálogo (public/data/exercises.json, 17 MB).
 *
 * La app nativa (APK / iOS) NO empaqueta esas carpetas (scripts/preparar-nativo.mjs) para no pesar 140 MB:
 * en nativo esas rutas se piden al sitio web publicado (VITE_MEDIA_URL o el dominio de producción), que ya los
 * sirve con caché larga (public/_headers). En la web todo sigue relativo al propio sitio.
 */
import { Capacitor } from '@capacitor/core';

export const ORIGEN_MEDIOS_PREDETERMINADO = String(import.meta.env.VITE_SITIO_URL || '').trim();
const IMAGEN_RESPALDO = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&q=80&w=800';

/** Carpetas que solo existen en el sitio web (no van dentro de la app nativa). */
const SOLO_WEB = /^\/(videos|images|data)\//;

/**
 * Normaliza la ruta de un medio. Exportado para pruebas.
 *  - Absolutas (http/https, data:, blob:): tal cual.
 *  - Relativas: con "/" inicial (antes "videos/x.gif" se resolvía contra la ruta actual, p. ej. /Member/videos/…).
 *  - En nativo, las de SOLO_WEB van al origen web.
 */
export function resolverMedio(ruta: unknown, nativo: boolean, origen: string = ORIGEN_MEDIOS_PREDETERMINADO): string {
  const raw = String(ruta ?? '').trim();
  if (!raw) return '';
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  const local = raw.startsWith('/') ? raw : `/${raw.replace(/^\.\//, '')}`;
  if (nativo && SOLO_WEB.test(local)) return origen === '' ? local : `${origen.replace(/\/+$/, '')}${local}`;
  return local;
}

function origenConfigurado(): string {
  const v = String(import.meta.env.VITE_MEDIA_URL || '').trim();
  return /^https:\/\//.test(v) ? v : ORIGEN_MEDIOS_PREDETERMINADO;
}

/** URL lista para <img :src>. Vacío si no hay medio. */
export function urlMedio(ruta: unknown): string {
  return resolverMedio(ruta, Capacitor.isNativePlatform(), origenConfigurado());
}

/** Igual que urlMedio, con una imagen genérica si el ejercicio no tiene medio. */
export function urlMedioORespaldo(ruta: unknown): string {
  return urlMedio(ruta) || IMAGEN_RESPALDO;
}
