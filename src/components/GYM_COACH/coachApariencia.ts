// Apariencia personal del entrenador (tema, esquinas, densidad y tamaño de texto).
// Mismas claves de localStorage que App.vue (`app-colors-gym_coach-<cuenta>` …): al escribirlas y emitir
// `app-settings-updated`, App.vue aplica el tema en todo el panel. El respaldo en el backend es
// /api/coach/apariencia (App.vue lo vuelve a leer al iniciar sesión en otro dispositivo).
import { DEFAULT_THEME_COLORS, type ThemeColors } from '@/theme/themePresets'
import { normalizarEscala, type UiDensidad, type UiEscala } from '@/utils/uiScale'

export type Radio = '8px' | '16px' | '24px'
export interface AparienciaCoach {
  colors: ThemeColors
  borderRadius: Radio
  densidad: UiDensidad
  escala: UiEscala
}

const ROL = 'gym_coach'

const tokenActivo = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['auth_token', 'token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(key)
      if (value) return value.replace(/^Bearer\s+/i, '')
    }
  }
  return ''
}

// Debe coincidir con cuentaVisualKey() de App.vue (FNV-1a del token, base 36).
const cuentaVisualKey = () => {
  const token = tokenActivo()
  let h = 2166136261
  for (let i = 0; i < token.length; i++) h = Math.imul(h ^ token.charCodeAt(i), 16777619)
  return token ? (h >>> 0).toString(36) : 'no-session'
}

const clave = (tipo: 'colors' | 'radius' | 'densidad' | 'escala') => `app-${tipo}-${ROL}-${cuentaVisualKey()}`
const HEX = /^#[0-9a-f]{6}$/i

export function normalizarColores(c: unknown): ThemeColors {
  const src = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>
  const out = { ...DEFAULT_THEME_COLORS }
  for (const k of Object.keys(out) as Array<keyof ThemeColors>) {
    const v = src[k]
    if (typeof v === 'string' && HEX.test(v)) out[k] = v
  }
  return out
}

export function leerAparienciaLocal(): AparienciaCoach {
  let colors: unknown = null
  try { colors = JSON.parse(localStorage.getItem(clave('colors')) || 'null') } catch { colors = null }
  const radio = localStorage.getItem(clave('radius'))
  const dens = localStorage.getItem(clave('densidad'))
  return {
    colors: normalizarColores(colors),
    borderRadius: radio === '8px' || radio === '24px' ? radio : '16px',
    densidad: dens === 'compacto' || dens === 'espacioso' ? dens : 'normal',
    escala: normalizarEscala(localStorage.getItem(clave('escala'))),
  }
}

/** Guarda en este dispositivo y avisa a App.vue para que aplique el tema al instante. */
export function aplicarAparienciaLocal(a: AparienciaCoach) {
  localStorage.setItem(clave('colors'), JSON.stringify(a.colors))
  localStorage.setItem(clave('radius'), a.borderRadius)
  localStorage.setItem(clave('densidad'), a.densidad)
  localStorage.setItem(clave('escala'), a.escala)
  window.dispatchEvent(new CustomEvent('app-settings-updated'))
}
