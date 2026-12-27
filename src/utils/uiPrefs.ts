// Preferencias visuales personales que viven solo en este dispositivo
// (por rol): animaciones activadas/desactivadas y familia tipográfica.
// Se reflejan como atributos en <html>; las reglas están en assets/design/system.css.
//  - data-motion="off"  → sin animaciones ni transiciones en toda la app.
//  - data-ui-font="…"   → cambia --ff-font-heading y --ff-font-body.

export type UiMotion = 'on' | 'off';
export type UiFont = 'sahwa' | 'moderna' | 'impacto' | 'sistema';

export const FUENTES: readonly UiFont[] = ['sahwa', 'moderna', 'impacto', 'sistema'];

const rolKey = (): string => {
  const raw = (sessionStorage.getItem('user_role') || localStorage.getItem('user_role') || '').trim().toLowerCase();
  return raw || 'publico';
};

const KEY_MOTION = () => `app-motion-${rolKey()}`;
const KEY_FONT = () => `app-fuente-${rolKey()}`;
// Último valor usado en el dispositivo: aplica también en login/registro (sin sesión).
const LAST_MOTION = 'app-motion-last';
const LAST_FONT = 'app-fuente-last';

export const normalizarMotion = (v: unknown): UiMotion => (v === 'off' ? 'off' : 'on');
export const normalizarFuente = (v: unknown): UiFont =>
  (FUENTES as readonly string[]).includes(String(v)) ? (v as UiFont) : 'sahwa';

export function leerMotion(): UiMotion {
  return normalizarMotion(localStorage.getItem(KEY_MOTION()) ?? localStorage.getItem(LAST_MOTION));
}
export function leerFuente(): UiFont {
  return normalizarFuente(localStorage.getItem(KEY_FONT()) ?? localStorage.getItem(LAST_FONT));
}

export function aplicarPreferenciasUi(motion: UiMotion = leerMotion(), fuente: UiFont = leerFuente()): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (motion === 'off') root.setAttribute('data-motion', 'off');
  else root.removeAttribute('data-motion');
  if (fuente === 'sahwa') root.removeAttribute('data-ui-font');
  else root.setAttribute('data-ui-font', fuente);
}

export function guardarMotion(value: UiMotion): void {
  const v = normalizarMotion(value);
  localStorage.setItem(KEY_MOTION(), v);
  localStorage.setItem(LAST_MOTION, v);
  aplicarPreferenciasUi(v, leerFuente());
  window.dispatchEvent(new CustomEvent('ui-prefs-changed', { detail: { motion: v } }));
}

export function guardarFuente(value: UiFont): void {
  const v = normalizarFuente(value);
  localStorage.setItem(KEY_FONT(), v);
  localStorage.setItem(LAST_FONT, v);
  aplicarPreferenciasUi(leerMotion(), v);
  window.dispatchEvent(new CustomEvent('ui-prefs-changed', { detail: { fuente: v } }));
}

/** true si el usuario desactivó las animaciones (o el sistema pide movimiento reducido). */
export function animacionesDesactivadas(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.motion === 'off'
    || (typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
