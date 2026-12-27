import { regionActual } from '@/utils/region';
import { uiLang } from '@/composables/useUiLang';

/** "2026-12-18 10:31" → "18 dic 2026, 10:31". Solo cambia cómo se lee: no convierte zona horaria ni calcula fechas. */
export function fechaLegible(valor: unknown): string {
  const texto = String(valor ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(texto);
  if (!m) return texto || '—';
  const dia = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    .toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' });
  return m[4] ? `${dia}, ${m[4]}` : dia;
}
