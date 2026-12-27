/**
 * Tema visual del rol activo (colores, radio, densidad y escala) guardado en localStorage.
 *
 * Se aplica en main.ts ANTES de montar la app, así el primer pintado ya usa las variables --color-* del
 * gimnasio y no hay destello con los colores por defecto; App.vue lo vuelve a aplicar al cambiar de rol
 * (antes de resolver la ruta nueva) y cuando llega la apariencia remota.
 */
import { aplicarEscalaDensidad } from '@/utils/uiScale';
import { aplicarPreferenciasUi } from '@/utils/uiPrefs';

function safeJsonParse(raw: string | null): Record<string, string> {
  try {
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

export const coloresDefault: Record<string, string> = {
  headingBg: '#101010',
  tablas: '#212121',
  interfaz: '#0a0a0a',
  botones: '#ffffff',
  tarjetas: '#151515',
  titulos: '#ffffff',
  highlight: '#d4d4d4',
  etiquetas: '#ededed',
  textoGeneral: '#bdbdbd',
  textoBotones: '#0a0a0a',
  svgColor: '#e5e5e5'
};

export const mapaCss: Record<string, string> = {
  headingBg: '--color-heading-bg',
  tablas: '--color-tablas',
  interfaz: '--color-interfaz',
  botones: '--color-botones',
  tarjetas: '--bg-cards',
  titulos: '--color-titulos',
  highlight: '--color-highlight',
  etiquetas: '--color-etiquetas',
  textoGeneral: '--color-texto-general',
  textoBotones: '--color-texto-botones',
  svgColor: '--color-svg'
};

export const rolActivo = () => (sessionStorage.getItem('user_role') || localStorage.getItem('user_role') || '').toLowerCase();

export const tokenActivo = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['auth_token', 'token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
  }
  return '';
};

export const cuentaVisualKey = () => {
  const token = tokenActivo();
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) h = Math.imul(h ^ token.charCodeAt(i), 16777619);
  return token ? (h >>> 0).toString(36) : 'no-session';
};

export const claveTema = (rol: string) =>
  rol === 'member' ? 'app-colors-member' : `app-colors-${rol}-${cuentaVisualKey()}`;
export const claveRadio = (rol: string) =>
  rol === 'member' ? 'app-radius-member' : `app-radius-${rol}-${cuentaVisualKey()}`;
export const claveDensidad = (rol: string) =>
  rol === 'member' ? 'app-densidad-member' : `app-densidad-${rol}-${cuentaVisualKey()}`;
export const claveEscala = (rol: string) =>
  rol === 'member' ? 'app-escala-member' : `app-escala-${rol}-${cuentaVisualKey()}`;

export function aplicarEstilosGlobales() {
  aplicarPreferenciasUi();
  const rol = rolActivo();
  if (!rol) { aplicarEscalaDensidad(); return; }
  const savedColors = safeJsonParse(localStorage.getItem(claveTema(rol)));
  const savedRadius = localStorage.getItem(claveRadio(rol)) || '16px';
  const savedDensidad = localStorage.getItem(claveDensidad(rol)) || 'normal';
  const root = document.documentElement;
  for (const [key, property] of Object.entries(mapaCss)) {
    root.style.setProperty(property, String(savedColors[key] ?? coloresDefault[key] ?? '#0a0a0a'));
  }
  root.style.setProperty('--color-interfaz', String(savedColors.interfaz ?? coloresDefault.interfaz ?? '#0a0a0a'));
  root.style.setProperty('--bg-custom', String(savedColors.interfaz ?? coloresDefault.interfaz ?? '#0a0a0a'));
  root.style.setProperty('--app-border-radius', savedRadius);
  aplicarEscalaDensidad(localStorage.getItem(claveEscala(rol)) || 'normal', savedDensidad);
}
