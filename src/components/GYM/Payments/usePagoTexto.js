/**
 * Textos y formatos del cobro (Payments.vue y sus piezas). El idioma lo decide Payments.vue según el rol
 * (localStorage "<ROL>-idioma"), por eso se recibe como ref/getter en vez de usar useLang.
 */
import { traducir } from '@/i18n/traducir';
import { computed, toValue } from 'vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

export function usePagoTexto(lang) {
  const idioma = computed(() => toValue(lang) || 'es');
  const t = key => (traducciones[idioma.value] || traducciones.es)[key] || traducciones.es[key] || key;
  const txt = (es, en) => (idioma.value === 'en' ? traducir(es, en) : es);
  const formatoMoneda = n => new Intl.NumberFormat(idioma.value === 'en' ? 'en-US' : 'es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);
  const etiquetaAlcance = a => ({ una: txt('1 sede', '1 branch'), varias: txt('Varias sedes', 'Several branches'), todas: txt('Todas las sedes', 'All branches') })[a] || a || '';
  const fechaCorta = v => {
    const f = String(v || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return '—';
    return new Date(`${f}T12:00:00`).toLocaleDateString(idioma.value === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  return { t, txt, formatoMoneda, fechaCorta, etiquetaAlcance };
}
