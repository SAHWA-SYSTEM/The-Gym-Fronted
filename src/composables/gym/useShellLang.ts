// Idioma del panel por rol (localStorage «<ROL>-idioma» o «member-idioma») y textos de i18n.js.
import { traducir } from '@/i18n/traducir';
import { computed, onMounted, onUnmounted, ref } from 'vue';
// @ts-ignore: módulos JS sin tipos
import { traducciones } from '@/components/GYM/Settings/i18n.js';
// @ts-ignore: módulos JS sin tipos
import { useLang } from '@/components/GYM/Settings/useLang.js';

type Table = Record<string, string>;

/** storageKey: clave del idioma en localStorage («<ROL>-idioma»; el socio usa «member-idioma»). */
export function useShellLang(storageKey: string) {
  const { lang } = useLang();
  const idioma = ref<string>(localStorage.getItem(storageKey) || lang.value || 'es');

  const all = traducciones as Record<string, Table>;
  const t = computed<Table>(() => all[idioma.value] || all.es || {});

  /** Texto de i18n.js por clave; si no existe, el texto es/en dado. */
  const label = (key: string, es: string, en: string): string => {
    if (key && t.value[key]) return t.value[key];
    return idioma.value === 'en' ? traducir(es, en) : es;
  };

  const onChanged = (event: Event) => {
    const detail = (event as CustomEvent<{ idioma?: string }>).detail;
    idioma.value = detail?.idioma || localStorage.getItem(storageKey) || idioma.value;
  };

  onMounted(() => window.addEventListener('idioma-changed', onChanged));
  onUnmounted(() => window.removeEventListener('idioma-changed', onChanged));

  return { idioma, t, label };
}
