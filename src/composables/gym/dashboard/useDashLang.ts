// Idioma del Dashboard por rol: «<ROL>-idioma», textos de i18n.js y ayudante es/en.
import { traducir } from '@/i18n/traducir';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { GymRoleKey } from '@/utils/gymSession';
// @ts-ignore: módulo JS sin tipos
import { traducciones } from '@/components/GYM/Settings/i18n.js';

type Table = Record<string, string>;
const ALL = traducciones as Record<string, Table>;

/** Claves de i18n.js que usan los Dashboards (siempre existen en español). */
type DashKey =
  | 'gymAbierto' | 'gymCerrado' | 'entradasHoy' | 'enInstalaciones' | 'porVencer' | 'controlAcceso'
  | 'asistenciaFacial' | 'reconocimientoBio' | 'escanerQr' | 'validacionPase' | 'adminTurnos'
  | 'anadirHorario' | 'gestionTurnos' | 'verHorario' | 'calendarioActivo'
  | 'cuentaCorriente' | 'pendientePago' | 'bloqueadoPago';
export type DashText = Record<DashKey, string> & Record<string, string | undefined>;

export function useDashLang(role: GymRoleKey) {
  const storageKey = `${role}-idioma`;
  const lang = ref<string>(localStorage.getItem(storageKey) || 'es');

  /** Textos de i18n.js con respaldo en español. */
  const t = computed<DashText>(() => {
    const current = ALL[lang.value] || ALL.es || {};
    const fallback = ALL.es || {};
    return new Proxy({} as DashText, { get: (_, key: string) => current[key] ?? fallback[key] ?? '' });
  });

  const tx = (es: string, en: string): string => (lang.value === 'en' ? traducir(es, en) : es);

  const onChanged = (event: Event) => {
    const next = (event as CustomEvent<{ idioma?: string }>).detail?.idioma;
    if (!next) return;
    lang.value = next;
    localStorage.setItem(storageKey, next);
  };

  onMounted(() => {
    lang.value = localStorage.getItem(storageKey) || lang.value;
    window.addEventListener('idioma-changed', onChanged);
  });
  onUnmounted(() => window.removeEventListener('idioma-changed', onChanged));

  return { lang, t, tx };
}
