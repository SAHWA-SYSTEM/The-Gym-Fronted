// Idiomas de SAHWA. El código escribe cada texto en español e inglés: tx('Guardar', 'Save').
// Los demás idiomas viven en un archivo JSON por idioma, con el texto en español como clave.
// Si falta una traducción se muestra el inglés, nunca una clave rota ni un hueco.
// Para agregar un idioma: crear su JSON y sumarlo a IDIOMAS y CARGAR.
import { computed, ref, shallowRef, watch } from 'vue';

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

/** Textos con un dato dentro («Editar a Ana»): se guardan como «Editar a {0}» y aquí se reconocen. */
const plantillas = computed(() => Object.entries(diccionario.value).filter(([k]) => /\{\d\}/.test(k)).map(([k, v]) => ({
  literal: k.replace(/\{\d\}/g, '').length, traduccion: v,
  forma: new RegExp(`^${k.split(/\{\d\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]+?)')}$`),
})).sort((a, b) => b.literal - a.literal));
const vistos = new Map<string, string | null>();
watch(diccionario, () => vistos.clear(), { flush: 'sync' });
function conDatos(es: string, en: string): string | null {
  if (!plantillas.value.length) return null;
  const listo = vistos.get(es);
  if (listo !== undefined) return listo;
  let r: string | null = null;
  for (const p of plantillas.value) {
    const m = p.forma.exec(es);
    // Los datos también deben estar en el texto en inglés: así no se confunde con otra frase parecida.
    if (m && m.slice(1).every((x) => en.includes(x))) { r = p.traduccion.replace(/\{(\d)\}/g, (_, i: string) => m[Number(i) + 1] ?? ''); break; }
  }
  if (vistos.size > 2000) vistos.clear();
  vistos.set(es, r);
  return r;
}

/** Texto para quien no usa español: su idioma si existe la traducción; si no, inglés. */
export const traducir = (es: string, en: string): string => diccionario.value[es] ?? conDatos(es, en) ?? en;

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
