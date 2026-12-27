// Idiomas de SAHWA. El código escribe cada texto en español e inglés: tx('Guardar', 'Save').
// Los demás idiomas viven en un archivo JSON por idioma, con el texto en español como clave.
// Si falta una traducción se muestra el inglés, nunca una clave rota ni un hueco.
// Para agregar un idioma: crear su JSON y sumarlo a IDIOMAS y CARGAR.
import { ref, shallowRef } from 'vue';

export type Idioma = 'es' | 'en' | 'pt' | 'fr';
type Diccionario = Record<string, string>;

export const IDIOMAS: { id: Idioma; nombre: string; region: string }[] = [
  { id: 'es', nombre: 'Español', region: 'es' },
  { id: 'en', nombre: 'English', region: 'en' },
  { id: 'pt', nombre: 'Português', region: 'pt-BR' },
  { id: 'fr', nombre: 'Français', region: 'fr' },
];

const CLAVE = 'sahwa-idioma';
const CARGAR: Partial<Record<Idioma, () => Promise<{ default: Diccionario }>>> = {
  pt: () => import('./pt.json'),
  fr: () => import('./fr.json'),
};

export const esIdioma = (v: unknown): v is Idioma => IDIOMAS.some((i) => i.id === v);

/** Idioma guardado en este dispositivo o, en la primera visita, el del navegador. */
export function idiomaInicial(): Idioma {
  if (typeof window === 'undefined') return 'es';
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (esIdioma(guardado)) return guardado;
  } catch { /* almacenamiento bloqueado */ }
  for (const v of navigator.languages ?? []) {
    const corto = v.slice(0, 2).toLowerCase();
    if (esIdioma(corto)) return corto;
  }
  return 'en';
}

export const idioma = ref<Idioma>('es');
const diccionario = shallowRef<Diccionario>({});

/** Idioma en el que está escrito el código: todo lo que no es español parte del inglés. */
export const idiomaBase = (i: Idioma): 'es' | 'en' => (i === 'es' ? 'es' : 'en');

export async function usarIdioma(nuevo: Idioma, guardar = true): Promise<void> {
  if (guardar) try { localStorage.setItem(CLAVE, nuevo); } catch { /* almacenamiento bloqueado */ }
  idioma.value = nuevo;
  if (typeof document !== 'undefined') document.documentElement.lang = nuevo;
  const cargar = CARGAR[nuevo];
  const textos = cargar ? (await cargar().catch(() => ({ default: {} }))).default : {};
  if (idioma.value === nuevo) diccionario.value = textos; // llegó tarde: ya se eligió otro idioma
}

/** Texto para quien no usa español: su idioma si existe la traducción; si no, inglés. */
export const traducir = (es: string, en: string): string => diccionario.value[es] ?? en;

/** Tabla { clave: texto } en el idioma activo, a partir de sus versiones en español e inglés. */
export function traducirTabla<T extends Record<string, unknown>>(es: T, en: T): T {
  return new Proxy(en, {
    get: (o, k) => {
      const enTxt = Reflect.get(o, k);
      const esTxt = Reflect.get(es, k);
      return typeof esTxt === 'string' && typeof enTxt === 'string' ? traducir(esTxt, enTxt) : enTxt;
    },
  });
}
