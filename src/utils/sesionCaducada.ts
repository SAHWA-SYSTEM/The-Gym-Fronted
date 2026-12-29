/**
 * Sesión vencida o revocada (401) en cualquier llamada a la API: borra la sesión local y regresa al login.
 *
 * Las sesiones caducan en el servidor y la llave vive en una cookie que el código de la página no puede leer
 * («auth_token» es solo una marca que dice cuál de las cookies usar). Por eso este envoltorio de window.fetch
 * manda la cookie y el idioma en cada llamada a la API, y resuelve en un solo lugar la sesión vencida.
 *
 * Solo actúa cuando la petición llevaba el token de la sesión ACTUAL (cabecera Authorization), para no
 * cerrar una sesión recién iniciada por la respuesta tardía de una petición con el token anterior.
 */

import { idioma } from '@/i18n/traducir'

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '')

/** Rutas donde un 401 es una respuesta normal (credenciales incorrectas, cierre de sesión…), no una sesión vencida. */
const EXCLUIDAS = [/\/api\/auth\/(login|logout|recuperar-acceso|restablecer-acceso)\b/i, /\/api\/public\//i]

const CLAVES_SESION = [
  'auth_token', 'token', 'access_token', 'gym_token', 'member_token',
  'user_role', 'gym_account', 'user', 'auth', 'session',
  'selected_sede_id', 'member_sede_id', 'last_activity_timestamp',
]

/** Marca que lee Login.vue para avisar por qué se volvió al login. */
export const CLAVE_AVISO_SESION_EXPIRADA = 'ff_sesion_expirada'

/** El gimnasio está vencido, en pausa o bloqueado (423): lo atiende components/CuentaInactiva.vue. */
export const EVENTO_CUENTA_INACTIVA = 'sahwa:cuenta-inactiva'

let instalado = false
let redirigiendo = false
let redirigir: (destino: string) => void = (destino) => window.location.assign(destino)

const sinBearer = (valor: string | null | undefined) => String(valor || '').trim().replace(/^Bearer\s+/i, '')

function urlDe(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

function tokenEnviado(input: RequestInfo | URL, init?: RequestInit): string {
  try {
    const cabeceras = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    return sinBearer(cabeceras.get('Authorization'))
  } catch {
    return ''
  }
}

const absoluta = (url: string) => (/^https?:\/\//i.test(url) ? url : `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`)
const esApi = (url: string) => absoluta(url).startsWith(`${API || window.location.origin}/api/`)

/** Cookie de sesión e idioma: solo hacia nuestra API, nunca hacia otros sitios. */
function conSesion(input: RequestInfo | URL, init?: RequestInit): RequestInit | undefined {
  if (!esApi(urlDe(input))) return init
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
  if (!headers.has('Accept-Language')) headers.set('Accept-Language', idioma.value)
  return { ...init, headers, credentials: 'include' }
}

function esApiProtegida(url: string): boolean {
  if (!esApi(url)) return false
  return !EXCLUIDAS.some((patron) => patron.test(absoluta(url)))
}

function cerrarSesionLocal(): void {
  if (redirigiendo) return
  redirigiendo = true
  for (const clave of CLAVES_SESION) {
    sessionStorage.removeItem(clave)
    localStorage.removeItem(clave)
  }
  localStorage.removeItem('GYM_ACCOUNT-selected-gym')
  sessionStorage.setItem(CLAVE_AVISO_SESION_EXPIRADA, '1')
  const actual = `${window.location.pathname}${window.location.search}`
  const destino = actual.startsWith('/login') ? '/login' : `/login?redirect=${encodeURIComponent(actual)}`
  // Recarga completa: descarta el estado en memoria (Pinia/refs) de la sesión anterior.
  redirigir(destino)
}

/** `opciones.redirigir` solo existe para las pruebas (jsdom no permite espiar window.location.assign). */
export function instalarManejoSesionCaducada(opciones: { redirigir?: (destino: string) => void } = {}): void {
  if (instalado || typeof window === 'undefined' || typeof window.fetch !== 'function') return
  instalado = true
  if (opciones.redirigir) redirigir = opciones.redirigir
  const fetchOriginal = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const respuesta = await fetchOriginal(input, conSesion(input, init))
    if (respuesta.status === 401 && !redirigiendo) {
      const enviado = tokenEnviado(input, init)
      const vigente = sinBearer(sessionStorage.getItem('auth_token'))
      if (enviado && vigente && enviado === vigente && esApiProtegida(urlDe(input))) cerrarSesionLocal()
    }
    if (respuesta.status === 423 && esApiProtegida(urlDe(input))) window.dispatchEvent(new Event(EVENTO_CUENTA_INACTIVA))
    return respuesta
  }
}
