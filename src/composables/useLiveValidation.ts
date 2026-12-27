// Validación por campo mientras se escribe, sin regañar antes de tiempo:
// - Un campo muestra su error cuando la persona sale de él (blur) o deja de escribir ~0.7 s.
// - Si ya mostraba error, desaparece en cuanto el valor es válido (no hay que salir del campo).
// - Al enviar, validateAll() muestra los errores de todos los campos y enfoca el primero.
// - Los errores del servidor se muestran en su campo y se limpian al volver a editarlo.
//
// Uso:  const v = useLiveValidation({ celular: () => reglaCelular(form.celular) })
//       <input v-model="form.celular" v-bind="v.bind('celular')" /> <small v-if="v.error('celular')">…</small>
import { onBeforeUnmount, reactive } from 'vue'
import { tx } from '@/composables/useUiLang'
import { esTelefono } from '@/utils/paises'

type Regla = () => string | null | undefined | false

export function useLiveValidation<K extends string>(reglas: Record<K, Regla>, opciones: { espera?: number } = {}) {
  const espera = opciones.espera ?? 700
  const visible = reactive({} as Record<string, boolean>)
  const servidor = reactive({} as Record<string, string>)
  const timers = new Map<string, ReturnType<typeof setTimeout>>()

  const mensaje = (k: K) => (reglas[k]?.() || '') as string
  const error = (k: K | string): string => {
    if (visible[k] && k in reglas) {
      const m = mensaje(k as K)
      if (m) return m
    }
    return servidor[k] || ''
  }
  /** Válido y ya revisado: para marcar el campo en verde. */
  const valido = (k: K) => !!visible[k] && !mensaje(k) && !servidor[k]

  const mostrar = (k: string) => {
    const t = timers.get(k)
    if (t) clearTimeout(t)
    timers.delete(k)
    visible[k] = true
    mostrabaError[k] = k in reglas && !!mensaje(k as K)
  }
  // Si el campo mostraba un error, sigue a la vista mientras se corrige y se quita en cuanto es válido.
  // Si no lo mostraba, un valor a medio escribir no se marca: se espera a la pausa o al blur.
  const mostrabaError = {} as Record<string, boolean>
  const alEscribir = (k: string) => {
    delete servidor[k]
    const t = timers.get(k)
    if (t) clearTimeout(t)
    timers.delete(k)
    if (!(k in reglas)) return
    const m = mensaje(k as K)
    if (m && !mostrabaError[k]) visible[k] = false
    mostrabaError[k] = !!m && !!visible[k]
    if (!visible[k]) timers.set(k, setTimeout(() => { visible[k] = true; mostrabaError[k] = !!mensaje(k as K); timers.delete(k) }, espera))
  }

  const bind = (k: K) => ({
    onInput: () => alEscribir(k),
    onBlur: () => mostrar(k),
    'aria-invalid': error(k) ? (true as const) : undefined,
    class: { 'lv-invalid': !!error(k), 'lv-valid': valido(k) },
  })

  /** Muestra todos los errores; devuelve true si no hay ninguno y enfoca el primer campo con error. */
  const validateAll = (enfocar = true) => {
    const claves = Object.keys(reglas) as K[]
    claves.forEach((k) => mostrar(k))
    const primero = claves.find((k) => error(k))
    if (primero && enfocar && typeof document !== 'undefined') {
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>('.lv-invalid')
        el?.focus({ preventScroll: true })
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      })
    }
    return !primero
  }

  const setServerErrors = (errores: Record<string, string[] | string> | null | undefined) => {
    for (const k of Object.keys(servidor)) delete servidor[k]
    for (const [k, v] of Object.entries(errores || {})) servidor[k] = Array.isArray(v) ? String(v[0] || '') : String(v || '')
  }

  const reset = () => {
    for (const k of Object.keys(visible)) delete visible[k]
    for (const k of Object.keys(servidor)) delete servidor[k]
    timers.forEach((t) => clearTimeout(t))
    timers.clear()
  }

  onBeforeUnmount(() => timers.forEach((t) => clearTimeout(t)))

  return { error, valido, bind, validateAll, setServerErrors, reset, mostrar }
}

/* Reglas comunes (mensajes en español/inglés según `en`). */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const reglaCelular = (v: string, _en = false, opcional = false) =>
  !v && opcional ? '' : esTelefono(v) ? '' : tx('Ingresa un teléfono válido, con la clave de tu país.', 'Enter a valid phone number, with your country code.')
export const reglaCorreo = (v: string, en = false, opcional = false) =>
  !v.trim() && opcional ? '' : EMAIL_RE.test(v.trim()) ? '' : (en ? 'Enter a valid email, e.g. name@mail.com.' : 'Escribe un correo válido, p. ej. nombre@correo.com.')
