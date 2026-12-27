// Idioma activo de la interfaz para componentes compartidos.
// Un solo idioma por dispositivo (src/i18n/traducir.ts). Las pantallas trabajan con el idioma base
// ('es' o 'en'); portugués y francés parten del inglés y sus textos salen de src/i18n/*.json.
// También expone `$tx('es', 'en')` en todas las plantillas (ver main.ts).
import { computed, ref } from 'vue';
import { esIdioma, idioma, idiomaBase, idiomaInicial, traducir, usarIdioma, type Idioma } from '@/i18n/traducir';

export type UiLang = 'es' | 'en';

/** Claves que leen las pantallas de cada rol: siempre se guardan con el idioma base. */
const CLAVES_ROL = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER', 'GYM_RECEPCIONIST', 'GYM_COACH', 'Admin', 'member', 'owner'];

function guardarBase(base: UiLang) {
  if (typeof window === 'undefined') return;
  try {
    for (const rol of CLAVES_ROL) localStorage.setItem(`${rol}-idioma`, base);
    localStorage.setItem('appLang', base);
  } catch { /* almacenamiento bloqueado */ }
}

export const readUiLang = (): UiLang => idiomaBase(idiomaInicial());

/** Idioma base compartido por toda la app (un solo estado reactivo). */
export const uiLang = ref<UiLang>(readUiLang());

/** Cambia el idioma de toda la app y lo recuerda en este dispositivo. */
export async function cambiarIdioma(nuevo: Idioma): Promise<void> {
  guardarBase(idiomaBase(nuevo));
  uiLang.value = idiomaBase(nuevo);
  await usarIdioma(nuevo);
}

const sync = (event?: Event) => {
  const detail = (event as CustomEvent | undefined)?.detail;
  const pedido = detail?.idioma ?? detail?.lang;
  // Un aviso con el idioma base ('en') no debe quitar el portugués o francés elegido.
  if (esIdioma(pedido) && pedido !== idiomaBase(idioma.value)) { void cambiarIdioma(pedido); return; }
  const actual = idiomaInicial();
  if (actual !== idioma.value) void usarIdioma(actual, false);
  uiLang.value = idiomaBase(actual);
};

if (typeof window !== 'undefined') {
  // Primera visita: se usa el idioma del navegador, sin guardarlo hasta que la persona elija.
  guardarBase(uiLang.value);
  void usarIdioma(idiomaInicial(), false);
  window.addEventListener('idioma-changed', sync);
  window.addEventListener('language-changed', sync);
  window.addEventListener('storage', () => sync());
}

/** Traductor corto: devuelve el texto en el idioma activo. */
export const tx = (es: string, en: string): string => (uiLang.value === 'en' ? traducir(es, en) : es);

/** Idioma reactivo + traductor corto `tx('es', 'en')`. */
export function useUiLang() {
  const lang = computed(() => uiLang.value);
  return { lang, idioma, tx };
}

/** Relee el idioma guardado (llamar tras cambiar de sesión o de ruta). */
export const refreshUiLang = () => sync();
