// Cliente HTTP del panel del entrenador (GYM_COACH): token de la sesión, sede elegida y manejo de 401.
import { regionActual } from '@/utils/region';
import { textos, tr } from './coachTextos'
import { reactive } from 'vue'
import { obtenerCompartido } from '@/utils/peticionCompartida'
import { uiLang } from '@/composables/useUiLang'

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '')
const CLAVE_SEDE = 'coach_sede_id'

/** Preferencias del panel (Configuración). Se cargan con el resumen; aquí sus valores por defecto. */
export interface PreferenciasCoach {
  sede_predeterminada: number | null
  dias_seguimiento: number
  avisar_al_editar: boolean
  duracion_semanas: number
  nivel: string
  /** Sección con la que abre el panel al iniciar sesión. */
  pagina_inicio: PaginaInicioCoach
  /** Valor inicial de «Solo mis clases» en la Agenda. */
  agenda_solo_mias: boolean
}
export type PaginaInicioCoach = 'dashboard' | 'agenda' | 'clientes' | 'rutinas'
export const PAGINAS_INICIO: Array<{ id: PaginaInicioCoach; label: string }> = [
  { id: 'dashboard', get label() { return tr('Inicio') } },
  { id: 'agenda', get label() { return tr('Agenda') } },
  { id: 'clientes', get label() { return tr('Socios') } },
  { id: 'rutinas', get label() { return tr('Rutinas') } },
]
export const PREFS_DEFECTO: PreferenciasCoach = { sede_predeterminada: null, dias_seguimiento: 10, avisar_al_editar: true, duracion_semanas: 4, nivel: 'principiante', pagina_inicio: 'dashboard', agenda_solo_mias: false }
const CLAVE_PREFS = 'coach_prefs'
const prefsGuardadas = (): Partial<PreferenciasCoach> => {
  try { return JSON.parse(sessionStorage.getItem(CLAVE_PREFS) || '{}') || {} } catch { return {} }
}

export const coachSesion = reactive({
  sedeId: Number(sessionStorage.getItem(CLAVE_SEDE) || sessionStorage.getItem('selected_sede_id') || 0),
  // Copia de la sesión para que las vistas abiertas directo (recarga) arranquen con las preferencias.
  prefs: { ...PREFS_DEFECTO, ...prefsGuardadas() } as PreferenciasCoach,
  prefsListas: false,
  /** Nombre del entrenador (lo pone el contenedor al leer /resumen); la vista previa de avisos lo usa. */
  nombre: '',
  /** Nombre del gimnasio (de /resumen); encabeza el reporte mensual. */
  gimnasio: '',
})

export function aplicarPreferenciasCoach(p: Partial<PreferenciasCoach> | null | undefined) {
  Object.assign(coachSesion.prefs, PREFS_DEFECTO, p || {})
  coachSesion.prefsListas = true
  try { sessionStorage.setItem(CLAVE_PREFS, JSON.stringify(coachSesion.prefs)) } catch { /* almacenamiento lleno o bloqueado */ }
}

export function elegirSedeCoach(id: number) {
  coachSesion.sedeId = id
  sessionStorage.setItem(CLAVE_SEDE, String(id))
  window.dispatchEvent(new CustomEvent('sahwa:asistente-sede')) // el asistente se activa por sede
}

export class CoachApiError extends Error {
  status: number
  errors: Record<string, string[]>
  /** Cuerpo completo de la respuesta (p. ej. requiere_confirmacion y cupo_disponible del pase de lista). */
  datos: Record<string, unknown>
  constructor(message: string, status: number, errors: Record<string, string[]> = {}, datos: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.errors = errors
    this.datos = datos
  }
}

export function cerrarSesionCoach(redirect = true) {
  for (const k of ['auth_token', 'user_role', 'gym_account', 'selected_sede_id', CLAVE_SEDE, CLAVE_PREFS, 'coach_inicio_aplicado', 'last_activity_timestamp']) {
    sessionStorage.removeItem(k)
    localStorage.removeItem(k)
  }
  if (redirect) window.location.assign('/login')
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function coachApi<T = any>(path: string, options: { method?: string; body?: unknown; query?: Record<string, unknown> } = {}): Promise<T> {
  const token = (sessionStorage.getItem('auth_token') || '').replace(/^Bearer\s+/i, '')
  if (!token) {
    cerrarSesionCoach()
    throw new CoachApiError(tr('Tu sesión terminó. Inicia sesión de nuevo.'), 401)
  }
  const params = new URLSearchParams()
  if (coachSesion.sedeId > 0) params.set('sede_id', String(coachSesion.sedeId))
  for (const [k, v] of Object.entries(options.query || {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  }
  const qs = params.toString()
  const res = await fetch(`${API}/api/coach${path}${qs ? `?${qs}` : ''}`, {
    method: options.method || 'GET',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  })
  const json = await res.json().catch(() => ({}))
  if (res.status === 401) {
    cerrarSesionCoach()
    throw new CoachApiError(tr('Tu sesión terminó. Inicia sesión de nuevo.'), 401)
  }
  if (!res.ok) {
    const errores = json && typeof json.errors === 'object' ? json.errors : {}
    const primero = Object.values(errores).flat()[0] as string | undefined
    // Mensaje limpio: el backend nunca envía trazas; si no hay texto, uno genérico (sin códigos internos).
    throw new CoachApiError((primero && tr(primero)) || (json.message && tr(json.message)) || tr('No se pudo completar la acción. Intenta de nuevo.'), res.status, errores, json && typeof json === 'object' ? json : {})
  }
  if (typeof json?.message === 'string') json.message = tr(json.message)
  return json as T
}

/** Todos los socios de la sede: el servidor los manda por páginas y los resúmenes se calculan con la lista completa. */
export async function sociosDeSede<T extends { id: number }>(query: Record<string, unknown> = {}): Promise<T[]> {
  const todos = new Map<number, T>()
  for (let pagina = 1; ; pagina++) {
    const d = await coachApi<{ clientes: T[]; hay_mas?: boolean }>('/clientes', { query: { ...query, pagina } })
    for (const c of d.clientes) if (!todos.has(c.id)) todos.set(c.id, c)
    if (!d.hay_mas) return [...todos.values()]
  }
}

/** Envío multipart (foto de perfil). Mismo manejo de sesión y errores que coachApi. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
/** Resumen del entrenador. La cabecera y el Inicio lo piden a la vez al entrar: comparten la misma consulta mientras está en curso. */
export const resumenCoach = <T>(): Promise<T> =>
  obtenerCompartido<T>(`coach-resumen:${sessionStorage.getItem('auth_token')}:${coachSesion.sedeId}`, () => coachApi<T>('/resumen'), 0)

export async function coachApiForm<T = any>(path: string, form: FormData): Promise<T> {
  const token = (sessionStorage.getItem('auth_token') || '').replace(/^Bearer\s+/i, '')
  if (!token) {
    cerrarSesionCoach()
    throw new CoachApiError(tr('Tu sesión terminó. Inicia sesión de nuevo.'), 401)
  }
  const qs = coachSesion.sedeId > 0 ? `?sede_id=${coachSesion.sedeId}` : ''
  const res = await fetch(`${API}/api/coach${path}${qs}`, { method: 'POST', cache: 'no-store', headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, body: form })
  const json = await res.json().catch(() => ({}))
  if (res.status === 401) {
    cerrarSesionCoach()
    throw new CoachApiError(tr('Tu sesión terminó. Inicia sesión de nuevo.'), 401)
  }
  if (!res.ok) {
    const errores = json && typeof json.errors === 'object' ? json.errors : {}
    const primero = Object.values(errores).flat()[0] as string | undefined
    throw new CoachApiError(primero || (res.status < 500 && json.message) || tr('No se pudo completar la acción. Intenta de nuevo.'), res.status, errores)
  }
  if (typeof json?.message === 'string') json.message = tr(json.message)
  return json as T
}

/** Región para fechas según el idioma del panel. */
export const region = () => regionActual()

export const fechaCorta = (iso?: string | null) => {
  if (!iso) return '—'
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(region(), { day: 'numeric', month: 'short' }).replace('-', ' ').replace('.', '')
}

/** Solo la primera letra en mayúscula ("Domingo, 21 de diciembre"), nunca cada palabra. */
export const mayusInicial = (t: string) => (t ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t)

/** Singular y plural reales: plural(1, 'socio') → "1 socio"; plural(3, 'socio') → "3 socios". */
export const plural = (n: number, uno: string, varios = `${uno}s`) => `${n} ${tr(n === 1 ? uno : varios)}`

/** Opciones de FfSelector a partir de una lista clave → texto. */
export const opcionesDe = (lista: Record<string, string>, primera = ''): Array<{ valor: string; texto: string }> => [
  ...(primera ? [{ valor: '', texto: primera }] : []),
  ...Object.keys(lista).map((valor) => ({ valor, texto: lista[valor]! })),
]

export const diaSemana = (iso: string) =>
  mayusInicial(new Date(`${iso}T12:00:00`).toLocaleDateString(region(), { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', ''))

export const iniciales = (nombre: string) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '•'

/** Clase visual del estatus de membresía (mismo criterio en todo el panel). */
export const tonoEstatus = (estatus: string) => {
  const e = estatus.toLowerCase()
  // Verde = activo, amarillo = pendiente o por vencer, rojo = inactivo.
  if (['activo', 'visita'].includes(e)) return 'ok'
  if (e.startsWith('pendiente') || e === 'próximo a vencer' || e === 'proximo a vencer') return 'warn'
  return 'off'
}

/* ------------------------------------------------------------------ */
/* Rutinas / planes de entrenamiento (CoachPlanesController)           */
/* ------------------------------------------------------------------ */
export interface Ejercicio { nombre: string; series: number | null; repeticiones: string | null; carga: string | null; descanso: string | null; notas: string | null }
export interface Bloque { nombre: string; dia: string | null; ejercicios: Ejercicio[] }
export interface RegistroSesion { id: number; bloque: number; fecha: string | null; esfuerzo: number | null; comentario: string | null }
export interface Plan {
  id: number; nombre: string; objetivo: string | null; nivel: string | null; descripcion: string | null
  duracion_semanas: number | null; fecha_inicio: string | null; fecha_fin: string | null
  estado: 'activo' | 'pausado' | 'finalizado'; es_plantilla: boolean; plantilla_id: number | null
  bloques: Bloque[]; dias_por_semana: number; ejercicios: number; actualizado: string
  registros: RegistroSesion[]; sesiones_semana: number; adherencia: number | null; ultima_sesion: string | null
  asignada_a?: number; autor?: string; propio?: boolean
}
/** Lo que se envía al guardar una plantilla o un plan. */
export interface PlanBorrador { nombre: string; objetivo: string; nivel: string; descripcion: string; duracion_semanas: number | null; bloques: Bloque[] }

export const DIAS_SEMANA: Array<{ k: string; l: string; c: string }> = [
  { k: 'lunes', get l() { return tr('Lunes') }, get c() { return tr('Lun') } }, { k: 'martes', get l() { return tr('Martes') }, get c() { return tr('Mar') } }, { k: 'miercoles', get l() { return tr('Miércoles') }, get c() { return tr('Mié') } },
  { k: 'jueves', get l() { return tr('Jueves') }, get c() { return tr('Jue') } }, { k: 'viernes', get l() { return tr('Viernes') }, get c() { return tr('Vie') } }, { k: 'sabado', get l() { return tr('Sábado') }, get c() { return tr('Sáb') } }, { k: 'domingo', get l() { return tr('Domingo') }, get c() { return tr('Dom') } },
]
export const NIVELES: Record<string, string> = textos({ principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' })
export const diaCorto = (d: string | null) => DIAS_SEMANA.find((x) => x.k === d)?.c || ''
export const diaLargo = (d: string | null) => DIAS_SEMANA.find((x) => x.k === d)?.l || ''

export const ejercicioVacio = (): Ejercicio => ({ nombre: '', series: 3, repeticiones: '10-12', carga: null, descanso: '60 s', notas: null })
export const bloqueVacio = (n = 1): Bloque => ({ nombre: tr('Día {0}', n), dia: null, ejercicios: [ejercicioVacio()] })
// Los planes nuevos arrancan con la duración y el nivel elegidos en Configuración.
export const borradorVacio = (): PlanBorrador => ({ nombre: '', objetivo: '', nivel: coachSesion.prefs.nivel || '', descripcion: '', duracion_semanas: coachSesion.prefs.duracion_semanas || 4, bloques: [bloqueVacio(1)] })
export const borradorDesde = (p: Plan): PlanBorrador => ({
  nombre: p.nombre, objetivo: p.objetivo || '', nivel: p.nivel || '', descripcion: p.descripcion || '',
  duracion_semanas: p.duracion_semanas, bloques: JSON.parse(JSON.stringify(p.bloques || [])),
})
/** Limpia el borrador antes de enviarlo (vacíos → null, sin ejercicios en blanco). */
export const limpiarBorrador = (b: PlanBorrador) => ({
  nombre: b.nombre.trim(), objetivo: b.objetivo.trim() || null, nivel: b.nivel || null, descripcion: b.descripcion.trim() || null,
  duracion_semanas: b.duracion_semanas ? Number(b.duracion_semanas) : null,
  bloques: b.bloques.map((x) => ({
    nombre: x.nombre.trim(), dia: x.dia || null,
    ejercicios: x.ejercicios.filter((e) => e.nombre.trim() !== '').map((e) => ({
      nombre: e.nombre.trim(), series: e.series ? Number(e.series) : null, repeticiones: e.repeticiones?.toString().trim() || null,
      carga: e.carga?.trim() || null, descanso: e.descanso?.trim() || null, notas: e.notas?.trim() || null,
    })),
  })),
})
/** Primer error de validación del backend con la ruta "bloques.0.ejercicios.1.nombre" traducida a texto. */
export const errorPlan = (e: unknown, respaldo: string) => {
  if (e instanceof CoachApiError) {
    const [campo] = Object.keys(e.errors)
    const m = campo?.match(/^bloques\.(\d+)(?:\.ejercicios\.(\d+))?/)
    if (m) return tr('Día {0}{1}: {2}', Number(m[1]) + 1, m[2] !== undefined ? tr(', ejercicio {0}', Number(m[2]) + 1) : '', e.message)
    return e.message
  }
  return e instanceof Error ? e.message : respaldo
}
