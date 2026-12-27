// src/components/GYM_ACCOUNT/useLang.js
import { ref, computed } from 'vue';
import { idiomaBase, idiomaInicial } from '@/i18n/traducir';
import { traducciones } from './i18n.js';

const lang = ref(idiomaBase(idiomaInicial()));

export function useLang() {
  const setLang = (newLang) => {
    lang.value = newLang;
    localStorage.setItem('appLang', newLang);
  };

  // Esto es la magia: una propiedad computada que devuelve 
  // el objeto de traducciones correspondiente al idioma actual.
  const t = computed(() => traducciones[lang.value] || traducciones.es);

  return {
    lang,
    setLang,
    t
  };
}