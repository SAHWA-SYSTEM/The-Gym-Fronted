<script setup lang="ts">
import { BIOMETRIA } from '@/config/funciones';
import { regionActual, zonaActual } from '@/utils/region';
import { textoSeguro } from '@/utils/erroresApi';
// Inicio del entrenador. Protagonista: su siguiente clase con el pase de lista a un toque.
// Debajo: asistencia de la sede con tendencia real (14 días), indicadores, acciones rápidas,
// clases de hoy, socios que necesitan seguimiento y sesiones que sus socios registraron.
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { tx, uiLang } from '@/composables/useUiLang'
import { coachApi, resumenCoach, fechaCorta, iniciales, mayusInicial, plural } from './coachApi'
import CoachIcono from './CoachIcono.vue'
import FfButton from '@/components/ui/FfButton.vue'
import CoachMiniGrafica from './CoachMiniGrafica.vue'
import CoachGraficaDias from './CoachGraficaDias.vue'
import CoachVacio from './CoachVacio.vue'
import CoachOpiniones from './CoachOpiniones.vue'
import CoachTareas from './CoachTareas.vue'
import { useContador } from './useContador'
import type { RankingSede } from '@/components/mascota/RankingMascotas.vue'

const RankingMascotas = defineAsyncComponent(() => import('@/components/mascota/RankingMascotas.vue'))
const CoachPaseLista = defineAsyncComponent(() => import('./CoachPaseLista.vue'))

interface ClaseHoy { id: number; nombre: string; inicio: string; fin: string; instructor: string; mia: boolean; capacidad: number; reservas: number; asistieron: number; semanal: boolean; tipo?: 'clase' | 'evento'; ubicacion?: string }
interface Atencion { id: number; nombre: string; foto: string | null; ultima_asistencia: string | null }
interface Actividad { id: number; cliente_id: number; nombre: string; foto: string | null; plan: string; sesion: string; fecha: string | null; esfuerzo: number | null; comentario: string | null }
interface PuntoSerie { fecha: string; total: number }
interface SedeInfo { nombre: string; sede: string; logo_url: string | null; portada_url: string | null; direccion: string; ciudad: string; latitud?: number | null; longitud?: number | null; abierto: boolean; horario_hoy: string }
interface Resumen {
  entrenador: { nombre: string; foto?: string | null; portada?: string | null }
  sede_info?: SedeInfo
  entradas_hoy?: Array<{ id: number; nombre: string; foto: string | null; hora: string }>
  horas?: Array<{ hora: number; total: number }>
  por_vencer?: { total: number; socios: Array<{ id: number; nombre: string; foto: string | null; vencimiento: string }> }
  gimnasio: string | null
  kpis: { socios: number; socios_otra_sede?: number; socios_activos: number; asistencias_hoy: number; clases_hoy: number; mensajes_30d: number; planes_activos?: number; sesiones_7d?: number; atencion_total?: number }
  series?: { asistencias: PuntoSerie[]; sesiones: PuntoSerie[] }
  clases_hoy: ClaseHoy[]
  atencion?: Atencion[]
  actividad?: Actividad[]
  dias_seguimiento?: number
}

const ICON = {
  socios: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  activo: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  pulso: 'M22 12h-4l-3 9L9 3l-3 9H2',
  pesa: 'M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16',
  alerta: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  rostro: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3M17 21h4v-4',
  mas: 'M12 5v14M5 12h14',
  enviar: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  calendario: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  reloj: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 7v5l3 2',
  flecha: 'M5 12h14M13 6l6 6-6 6',
  sube: 'M7 17 17 7M9 7h8v8',
  baja: 'M7 7l10 10M17 9v8H9',
  check: 'M20 6 9 17l-5-5',
  mapa: 'M3 11l19-9-9 19-2-8-8-2z',
}

const datos = ref<Resumen | null>(null)
const cargando = ref(true)
const error = ref('')
const ahora = new Date()
const hoy = computed(() => mayusInicial(ahora.toLocaleDateString(regionActual(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: zonaActual() })))
const hoyIso = ahora.toLocaleDateString('en-CA', { timeZone: zonaActual() })
const horaActual = ahora.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zonaActual() })
const saludo = computed(() => { const h = Number(horaActual.slice(0, 2)); return h < 12 ? tx('Buenos días', 'Good morning') : h < 19 ? tx('Buenas tardes', 'Good afternoon') : tx('Buenas noches', 'Good evening') })

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try { datos.value = await resumenCoach<Resumen>() }
  catch (e) { error.value = textoSeguro(e, tx('No se pudo cargar el resumen.', 'Your summary could not be loaded.')) }
  finally { cargando.value = false }
}
onMounted(cargar)
const cargarRanking = () => coachApi<RankingSede>('/mascotas/ranking')

// Pase de lista con rostro o QR en las clases y eventos propios de hoy.
const escaner = ref<{ sesion: ClaseHoy; modo: 'rostro' | 'qr'; demo?: boolean } | null>(null)
const clasesHoy = computed(() => datos.value?.clases_hoy || [])
const misHoy = computed(() => clasesHoy.value.filter((c) => c.mia))
// Protagonista: la sesión propia en curso o la siguiente de hoy (si ya pasaron todas, la última).
// Sin sesiones propias hoy, el escáner abre en modo prueba: no llama al backend ni registra asistencia.
const SESION_DEMO = { id: 0, nombre: tx('Prueba', 'Test'), inicio: '--:--', fin: '--:--', capacidad: 0, reservas: 0, asistieron: 0 }
const sesionRapida = computed(() => misHoy.value.find((c) => c.fin >= horaActual) || misHoy.value[misHoy.value.length - 1] || null)
const abrirRapido = (modo: 'rostro' | 'qr') => {
  escaner.value = sesionRapida.value ? { sesion: sesionRapida.value, modo } : { sesion: SESION_DEMO as never, modo, demo: true }
}
const cerrarEscaner = (cambios: boolean) => { escaner.value = null; if (cambios) void cargar() }

const estadoClase = (c: ClaseHoy) => (c.fin < horaActual ? 'pasada' : c.inicio <= horaActual ? 'ahora' : 'proxima')
const diasSin = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(`${iso}T12:00:00`).getTime()) / 86400000)) : null)
const ocupacion = (c: { reservas: number; capacidad: number }) => Math.min(100, c.capacidad ? Math.round((c.reservas * 100) / c.capacidad) : 0)

// Protagonista: qué decir de la sesión elegida.
const estadoRapida = computed(() => {
  const s = sesionRapida.value
  if (!s) return null
  const e = estadoClase(s as ClaseHoy)
  if (e === 'ahora') return { fase: 'ahora', texto: tx('En curso', 'In progress'), tono: 'ok' }
  if (e === 'pasada') return { fase: 'pasada', texto: tx('Terminó', 'Finished'), tono: '' }
  const [h, m] = s.inicio.split(':').map(Number)
  const [ah, am] = horaActual.split(':').map(Number)
  const faltan = (h! * 60 + m!) - (ah! * 60 + am!)
  return { fase: 'proxima', texto: faltan >= 60 ? `${tx('En', 'In')} ${Math.floor(faltan / 60)} h ${faltan % 60 ? `${faltan % 60} min` : ''}`.trim() : `${tx('En', 'In')} ${faltan} min`, tono: 'pend' }
})

// Series reales de 14 días; tendencia: hoy contra el mismo día de la semana pasada.
const serieAsist = computed(() => (datos.value?.series?.asistencias || []).map((p) => p.total))
const serieSes = computed(() => (datos.value?.series?.sesiones || []).map((p) => p.total))
const hayAsist = computed(() => serieAsist.value.some((v) => v > 0))
const haySes = computed(() => serieSes.value.some((v) => v > 0))
const tendencia = computed(() => {
  const s = serieAsist.value
  if (s.length < 8) return null
  const hoyV = s[s.length - 1]!, antes = s[s.length - 8]!
  if (!antes) return null
  const pct = Math.round(((hoyV - antes) / antes) * 100)
  return { pct, sube: pct >= 0, texto: `${pct > 0 ? '+' : ''}${pct}% ${tx('contra hace 7 días', 'vs. 7 days ago')}` }
})

const k = computed(() => datos.value?.kpis)
const nAsist = useContador(computed(() => k.value?.asistencias_hoy))
const nSocios = useContador(computed(() => k.value?.socios))
const nActivos = useContador(computed(() => k.value?.socios_activos))
const nPlanes = useContador(computed(() => k.value?.planes_activos))
const nAtencion = useContador(computed(() => k.value?.atencion_total ?? datos.value?.atencion?.length ?? 0))
const pctActivos = computed(() => (k.value?.socios ? Math.round((k.value.socios_activos * 100) / k.value.socios) : 0))
// Tarjeta del gimnasio y portada: la del entrenador; si no tiene, la del gimnasio.
const sede = computed(() => datos.value?.sede_info ?? null)
const portada = computed(() => datos.value?.entrenador.portada || sede.value?.portada_url || null)
const direccion = computed(() => [sede.value?.direccion, sede.value?.ciudad].filter(Boolean).join(', '))
// Ubicación de la sede: el punto exacto si el dueño lo marcó; si no, la dirección registrada.
const lugar = computed(() => { const s = sede.value; return encodeURIComponent(s?.latitud && s.longitud ? `${s.latitud},${s.longitud}` : direccion.value) })
const comoLlegar = computed(() => `https://www.google.com/maps/dir/?api=1&destination=${lugar.value}`)
const mapa = computed(() => (lugar.value ? `https://maps.google.com/maps?q=${lugar.value}&z=16&output=embed` : ''))

// Horas con más gente (14 días): se dibujan todas las horas entre la primera y la última con entradas.
const horas = computed(() => {
  const h = datos.value?.horas || []
  if (!h.length) return []
  const por = new Map(h.map((x) => [x.hora, x.total]))
  const claves = h.map((x) => x.hora), ini = Math.min(...claves), fin = Math.max(...claves), max = Math.max(...por.values())
  return Array.from({ length: fin - ini + 1 }, (_, i) => { const total = por.get(ini + i) || 0; return { hora: ini + i, total, alto: total / max, pico: total === max } })
})
const horaPico = computed(() => horas.value.find((h) => h.pico) || null)
const hhmm = (h: number) => `${String(h).padStart(2, '0')}:00`
const venceEn = (iso: string) => {
  const d = Math.round((new Date(`${iso.slice(0, 10)}T12:00:00`).getTime() - new Date(`${hoyIso}T12:00:00`).getTime()) / 86400000)
  return d <= 0 ? tx('Vence hoy', 'Expires today') : d === 1 ? tx('Vence mañana', 'Expires tomorrow') : tx(`Vence en ${d} días`, `Expires in ${d} days`)
}
const atencionTotal = computed(() => k.value?.atencion_total ?? datos.value?.atencion?.length ?? 0)
</script>

<template>
  <section class="db">
    <!-- 1 · Encabezado + protagonista -->
    <div class="db-portal">
      <header class="db-hero c-in" :class="{ 'con-portada': portada }" :style="[{ '--i': 0 }, portada ? { '--portada': `url('${portada}')` } : {}]">
        <RouterLink class="db-foto" :to="{ name: 'GYM_COACH-perfil' }" :aria-label="tx('Ir a mi perfil', 'Go to my profile')">
          <span class="db-foto-brillo" aria-hidden="true"></span>
          <span class="db-foto-img"><img v-if="datos?.entrenador.foto" :src="datos.entrenador.foto" alt="" /><b v-else>{{ iniciales(datos?.entrenador.nombre || '') }}</b></span>
        </RouterLink>
        <div class="db-hola">
          <span class="db-eyebrow">{{ saludo }}</span>
          <h1>{{ datos?.entrenador.nombre || tx('Entrenador', 'Coach') }}</h1>
          <p class="db-fecha">{{ hoy }}</p>
          <ul class="db-hoy" :aria-label="tx('Tu día', 'Your day')">
            <li><b>{{ cargando ? '–' : misHoy.length }}</b> {{ misHoy.length === 1 ? tx('clase tuya hoy', 'class of yours today') : tx('clases tuyas hoy', 'classes of yours today') }}</li>
            <li><b>{{ cargando ? '–' : clasesHoy.length }}</b> {{ tx('en la sede', 'at the branch') }}</li>
            <li><b>{{ cargando ? '–' : (k?.sesiones_7d ?? 0) }}</b> {{ (k?.sesiones_7d ?? 0) === 1 ? tx('sesión en 7 días', 'session in 7 days') : tx('sesiones en 7 días', 'sessions in 7 days') }}</li>
          </ul>
          <div class="db-hero-acc">
            <FfButton v-if="BIOMETRIA" @click="abrirRapido('rostro')"><template #icono><CoachIcono :d="ICON.rostro" :tam="18" /></template>{{ sesionRapida ? tx('Pasar lista', 'Take attendance') : tx('Probar facial', 'Try face scan') }}</FfButton>
            <FfButton :variante="BIOMETRIA ? 'secundario' : 'primario'" @click="abrirRapido('qr')"><template #icono><CoachIcono :d="ICON.qr" :tam="18" /></template>{{ sesionRapida ? (BIOMETRIA ? tx('Lista con QR', 'QR roll call') : tx('Pasar lista', 'Take attendance')) : tx('Probar QR', 'Try QR') }}</FfButton>
          </div>
        </div>
      </header>

      <aside v-if="sede" class="db-gym c-in" :class="{ 'con-portada': sede.portada_url }" :style="[{ '--i': 1 }, sede.portada_url ? { '--portada': `url('${sede.portada_url}')` } : {}]" :aria-label="tx('Tu gimnasio', 'Your gym')">
        <div class="db-gym-top">
          <img v-if="sede.logo_url" class="db-gym-logo" :src="sede.logo_url" alt="" />
          <div class="db-gym-txt"><small>{{ tx('Entrenas en', 'You coach at') }}</small><strong>{{ sede.nombre }}</strong><span>{{ sede.sede }}</span></div>
          <span class="c-tag" :class="sede.abierto ? 'ok' : 'off'"><span class="dot"></span>{{ sede.abierto ? tx('Abierto', 'Open') : tx('Cerrado', 'Closed') }}</span>
        </div>
        <div class="db-gym-pie">
          <div><small>{{ tx('Horario de hoy', 'Today’s hours') }}</small><strong>{{ sede.horario_hoy }}</strong></div>
          <a v-if="lugar" class="c-btn" :href="comoLlegar" target="_blank" rel="noopener noreferrer"><CoachIcono :d="ICON.mapa" :tam="18" />{{ tx('Cómo llegar', 'Directions') }}</a>
        </div>
      </aside>
      <!-- Aparta el lugar de la tarjeta para que lo de abajo no brinque al llegar los datos. -->
      <div v-else-if="cargando" class="c-skel db-gym-espera" aria-hidden="true"></div>
    </div>

    <!-- Siguiente clase propia -->
    <section v-if="sesionRapida" class="db-next c-in" style="--i: 2" aria-labelledby="db-next-t">
      <span class="db-next-hora">{{ sesionRapida.inicio }}</span>
      <div class="db-next-txt">
        <span id="db-next-t" class="db-label">{{ estadoRapida?.fase === 'pasada' ? tx('Tu última clase de hoy', 'Your last class today') : estadoRapida?.fase === 'ahora' ? tx('Tu clase ahora', 'Your class now') : tx('Tu siguiente clase', 'Your next class') }}</span>
        <strong>{{ sesionRapida.nombre }}</strong>
        <small>{{ sesionRapida.inicio }}–{{ sesionRapida.fin }}<template v-if="sesionRapida.ubicacion"> · {{ sesionRapida.ubicacion }}</template></small>
      </div>
      <div class="db-next-cupo">
        <small><b>{{ sesionRapida.reservas }}/{{ sesionRapida.capacidad }}</b> {{ tx('lugares reservados', 'spots booked') }}</small>
        <div class="db-cupo" role="meter" :aria-valuenow="ocupacion(sesionRapida)" aria-valuemin="0" aria-valuemax="100" :aria-label="tx('Cupo ocupado', 'Spots taken')"><i :style="{ transform: `scaleX(${ocupacion(sesionRapida) / 100})` }"></i></div>
      </div>
      <span v-if="estadoRapida" class="c-tag" :class="estadoRapida.tono"><span class="dot"></span>{{ estadoRapida.texto }}</span>
      <RouterLink class="c-btn" :to="{ name: 'GYM_COACH-agenda', query: { clase: sesionRapida.id, fecha: hoyIso } }">{{ tx('Ver inscritos', 'View roster') }}</RouterLink>
    </section>

    <div v-if="error" class="c-error">{{ error }} <button type="button" class="c-btn sm" @click="cargar">{{ tx('Reintentar', 'Retry') }}</button></div>

    <!-- 2 · Indicadores: uno grande (asistencia) y los demás según importancia -->
    <div class="db-stats">
      <article class="db-stat grande c-in" style="--i: 1">
        <div class="db-stat-head"><CoachIcono :d="ICON.pulso" caja :tam="22" /><span class="db-label">{{ tx('Asistencias hoy', 'Check-ins today') }}</span></div>
        <div class="db-stat-cifra">
          <strong>{{ cargando ? '–' : nAsist }}</strong>
          <span v-if="tendencia" class="db-trend" :class="tendencia.sube ? 'sube' : 'baja'"><CoachIcono :d="tendencia.sube ? ICON.sube : ICON.baja" :tam="16" />{{ tendencia.texto }}</span>
        </div>
        <div class="db-graf">
          <CoachGraficaDias v-if="hayAsist" :puntos="datos!.series!.asistencias" />
          <p v-else-if="!cargando" class="db-graf-nada">{{ tx('Aún no hay asistencias registradas en los últimos 14 días.', 'No check-ins recorded in the last 14 days yet.') }}</p>
        </div>
      </article>

      <RouterLink class="db-stat c-in" style="--i: 2" :to="{ name: 'GYM_COACH-clientes' }">
        <div class="db-stat-head"><CoachIcono :d="ICON.socios" caja :tam="22" /><span class="db-label">{{ tx('Socios en la sede', 'Branch members') }}</span></div>
        <strong class="db-num">{{ cargando ? '–' : nSocios }}</strong>
        <small>{{ k?.socios_otra_sede ? `${plural(k.socios_otra_sede, tx('socio', 'member'))} ${tx('de otra sede', 'from another branch')}` : tx('Todos con membresía de esta sede', 'All with a membership here') }}</small>
      </RouterLink>

      <RouterLink class="db-stat ok c-in" style="--i: 3" :to="{ name: 'GYM_COACH-clientes', query: { estatus: 'activos' } }">
        <div class="db-stat-head"><CoachIcono :d="ICON.activo" caja :tam="22" /><span class="db-label">{{ tx('Con acceso activo', 'Active access') }}</span></div>
        <strong class="db-num">{{ cargando ? '–' : nActivos }}</strong>
        <div class="db-barra" :aria-label="`${pctActivos}% ${tx('de los socios', 'of members')}`"><i :style="{ transform: `scaleX(${pctActivos / 100})` }"></i></div>
        <small>{{ pctActivos }}% {{ tx('de tus socios', 'of your members') }}</small>
      </RouterLink>

      <RouterLink class="db-stat c-in" style="--i: 4" :to="{ name: 'GYM_COACH-rutinas' }">
        <div class="db-stat-head"><CoachIcono :d="ICON.pesa" caja :tam="22" /><span class="db-label">{{ tx('Planes activos', 'Active plans') }}</span></div>
        <strong class="db-num">{{ cargando ? '–' : nPlanes }}</strong>
        <CoachMiniGrafica v-if="haySes" class="db-mini" :valores="serieSes" :etiqueta="tx('Sesiones registradas por día, últimos 14 días', 'Sessions logged per day, last 14 days')" :alto="28" tono="ok" />
        <small>{{ plural(k?.sesiones_7d ?? 0, tx('sesión', 'session'), tx('sesiones', 'sessions')) }} {{ tx('en 7 días', 'in 7 days') }}</small>
      </RouterLink>

      <a class="db-stat pend c-in" style="--i: 5" href="#db-seguimiento">
        <div class="db-stat-head"><CoachIcono :d="ICON.alerta" caja :tam="22" /><span class="db-label">{{ tx('Sin venir', 'Not coming') }}</span></div>
        <strong class="db-num">{{ cargando ? '–' : nAtencion }}</strong>
        <small>{{ tx(`${datos?.dias_seguimiento ?? 10} días o más sin asistir`, `${datos?.dias_seguimiento ?? 10}+ days without a visit`) }}</small>
      </a>
    </div>

    <!-- 3 · Acciones rápidas -->
    <nav class="db-acciones c-in" style="--i: 6" :aria-label="tx('Acciones rápidas', 'Quick actions')">
      <RouterLink class="db-accion" :to="{ name: 'GYM_COACH-rutinas', query: { nueva: '1' } }"><CoachIcono :d="ICON.mas" :tam="20" /><span><b>{{ tx('Nueva rutina', 'New routine') }}</b><small>{{ tx('Crear una plantilla', 'Create a template') }}</small></span></RouterLink>
      <RouterLink class="db-accion" :to="{ name: 'GYM_COACH-avisos' }"><CoachIcono :d="ICON.enviar" :tam="20" /><span><b>{{ tx('Enviar aviso', 'Send notice') }}</b><small>{{ tx('A la sede o a una clase', 'To the branch or a class') }}</small></span></RouterLink>
      <RouterLink class="db-accion" :to="{ name: 'GYM_COACH-clientes' }"><CoachIcono :d="ICON.socios" :tam="20" /><span><b>{{ tx('Ver socios', 'View members') }}</b><small>{{ tx('Progreso y planes', 'Progress and plans') }}</small></span></RouterLink>
      <RouterLink class="db-accion" :to="{ name: 'GYM_COACH-rutinas', query: { ver: 'seguimiento' } }"><CoachIcono :d="ICON.calendario" :tam="20" /><span><b>{{ tx('Seguimiento', 'Follow-up') }}</b><small>{{ tx('Quién cumple su plan', 'Who follows their plan') }}</small></span></RouterLink>
    </nav>

    <!-- 4 · Hoy + seguimiento -->
    <div class="db-grid">
      <div class="db-lado">
      <section class="db-panel c-in" style="--i: 7" aria-labelledby="db-clases-t">
        <header class="db-panel-head">
          <div><h2 id="db-clases-t">{{ tx('Clases de hoy', 'Today’s classes') }}</h2><small>{{ misHoy.length ? `${plural(misHoy.length, tx('asignada', 'assigned'), tx('asignadas', 'assigned'))} ${tx('a ti', 'to you')}` : tx('Ninguna asignada a ti', 'None assigned to you') }}</small></div>
          <RouterLink class="c-btn sm ghost" :to="{ name: 'GYM_COACH-agenda' }">{{ tx('Semana', 'Week') }} <CoachIcono :d="ICON.flecha" :tam="16" /></RouterLink>
        </header>
        <div v-if="cargando" class="db-lista"><div v-for="n in 3" :key="n" class="c-skel" style="height: 60px"></div></div>
        <CoachVacio v-else-if="!clasesHoy.length" ilustracion="calendario" :titulo="tx('Sin clases hoy', 'No classes today')" :texto="tx('No hay clases ni eventos programados en esta sede.', 'No classes or events scheduled at this branch.')" :accion="tx('Ver la semana', 'View week')" :a="{ name: 'GYM_COACH-agenda' }" />
        <ol v-else class="db-lista db-tl">
          <li v-for="c in clasesHoy" :key="c.id" class="db-clase" :class="[estadoClase(c), { mia: c.mia }]">
            <span class="db-clase-hora">{{ c.inicio }}<small>{{ c.fin }}</small></span>
            <div class="db-clase-txt">
              <strong>{{ c.nombre }}</strong>
              <small>{{ c.instructor || tx('Sin instructor', 'No coach') }} · {{ c.reservas }}/{{ c.capacidad }}<template v-if="c.asistieron"> · {{ c.asistieron }} {{ c.asistieron === 1 ? tx('asistió', 'attended') : tx('asistieron', 'attended') }}</template></small>
              <div class="db-cupo sm"><i :style="{ transform: `scaleX(${ocupacion(c) / 100})` }"></i></div>
            </div>
            <span v-if="estadoClase(c) === 'ahora'" class="c-tag ok"><span class="dot"></span>{{ tx('Ahora', 'Now') }}</span>
            <span v-else-if="c.mia" class="c-tag hl">{{ tx('Tuya', 'Yours') }}</span>
            <div class="db-clase-acc">
              <template v-if="c.mia">
                <button v-if="BIOMETRIA" type="button" class="c-btn sm icon" :aria-label="`${tx('Asistencia facial en', 'Face check-in for')} ${c.nombre}`" @click="escaner = { sesion: c, modo: 'rostro' }"><CoachIcono :d="ICON.rostro" :tam="18" /></button>
                <button type="button" class="c-btn sm icon" :aria-label="`${tx('Escáner QR en', 'QR scanner for')} ${c.nombre}`" @click="escaner = { sesion: c, modo: 'qr' }"><CoachIcono :d="ICON.qr" :tam="18" /></button>
              </template>
              <RouterLink class="c-btn sm" :to="{ name: 'GYM_COACH-agenda', query: { clase: c.id, fecha: hoyIso } }">{{ tx('Lista', 'Roster') }}</RouterLink>
            </div>
          </li>
        </ol>
      </section>
        <section v-if="datos?.entradas_hoy" class="db-panel c-in" style="--i: 8" aria-labelledby="db-ent-t">
          <header class="db-panel-head">
            <div><h2 id="db-ent-t">{{ tx('Entraron hoy', 'Checked in today') }}</h2><small>{{ tx('Los últimos en llegar a la sede', 'Latest arrivals at the branch') }}</small></div>
          </header>
          <CoachVacio v-if="!datos.entradas_hoy.length" ilustracion="socios" :titulo="tx('Nadie ha entrado todavía', 'No one has checked in yet')" :texto="tx('Aquí verás a los socios conforme registren su entrada.', 'Members will show up here as they check in.')" />
          <ul v-else class="db-gente">
            <li v-for="e in datos.entradas_hoy" :key="e.id">
              <RouterLink class="db-persona" :to="{ name: 'GYM_COACH-clientes', query: { socio: e.id } }">
                <span class="c-avatar sm"><img v-if="e.foto" :src="e.foto" alt="" />{{ e.foto ? '' : iniciales(e.nombre) }}</span>
                <span class="db-persona-txt"><strong>{{ e.nombre }}</strong><small>{{ tx('Entró a las', 'Arrived at') }} {{ e.hora }}</small></span>
              </RouterLink>
            </li>
          </ul>
        </section>
        <section v-if="horas.length" class="db-panel c-in" style="--i: 9" aria-labelledby="db-horas-t">
          <header class="db-panel-head"><div><h2 id="db-horas-t">{{ tx('Horas con más gente', 'Busiest hours') }}</h2><small>{{ tx('Entradas por hora, últimos 14 días', 'Check-ins by hour, last 14 days') }}</small></div>
            <span v-if="horaPico" class="c-tag hl">{{ tx('Pico', 'Peak') }} {{ hhmm(horaPico.hora) }}</span></header>
          <ol class="db-horas">
            <li v-for="(h, i) in horas" :key="h.hora" :class="{ pico: h.pico }" :title="`${hhmm(h.hora)}: ${h.total}`" :aria-label="`${hhmm(h.hora)}: ${h.total} ${tx('entradas', 'check-ins')}`">
              <b v-if="h.pico">{{ h.total }}</b><i :style="{ '--v': h.alto, '--i': i }"></i><small>{{ h.hora }}</small>
            </li>
          </ol>
        </section>
        <section v-if="sede && mapa" class="db-panel db-lugar c-in" style="--i: 10" aria-labelledby="db-lugar-t">
          <header class="db-panel-head">
            <div><h2 id="db-lugar-t">{{ tx('Ubicación de tu sede', 'Your branch location') }}</h2><small>{{ direccion || sede.sede }}</small></div>
            <a class="c-btn sm ghost" :href="comoLlegar" target="_blank" rel="noopener noreferrer">{{ tx('Cómo llegar', 'Directions') }} <CoachIcono :d="ICON.flecha" :tam="16" /></a>
          </header>
          <iframe :key="mapa" class="db-mapa" :src="mapa" :title="`${tx('Mapa de', 'Map of')} ${sede.sede || sede.nombre}`" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
        </section>
      </div>

      <div class="db-lado">
        <CoachTareas class="c-in" style="--i: 8" />
        <CoachOpiniones class="c-in" style="--i: 8" />
        <section v-if="datos?.por_vencer" class="db-panel c-in" style="--i: 8" aria-labelledby="db-ven-t">
          <header class="db-panel-head">
            <div><h2 id="db-ven-t">{{ tx('Vencen pronto', 'Expiring soon') }}</h2><small>{{ datos.por_vencer.total ? `${plural(datos.por_vencer.total, tx('membresía', 'membership'))} ${tx('en los próximos 7 días', 'in the next 7 days')}` : tx('Membresías de los próximos 7 días', 'Memberships in the next 7 days') }}</small></div>
          </header>
          <CoachVacio v-if="!datos.por_vencer.socios.length" ilustracion="todo-bien" :titulo="tx('Ninguna por vencer', 'None expiring')" :texto="tx('Nadie de tu sede vence esta semana.', 'No one at your branch expires this week.')" />
          <ul v-else class="db-lista">
            <li v-for="s in datos.por_vencer.socios" :key="s.id">
              <RouterLink class="db-persona" :to="{ name: 'GYM_COACH-clientes', query: { socio: s.id } }">
                <span class="c-avatar sm"><img v-if="s.foto" :src="s.foto" alt="" />{{ s.foto ? '' : iniciales(s.nombre) }}</span>
                <span class="db-persona-txt"><strong>{{ s.nombre }}</strong><small>{{ fechaCorta(s.vencimiento) }}</small></span>
                <span class="c-tag pend">{{ venceEn(s.vencimiento) }}</span>
              </RouterLink>
            </li>
          </ul>
        </section>
        <section id="db-seguimiento" class="db-panel c-in" style="--i: 8" aria-labelledby="db-seg-t">
          <header class="db-panel-head">
            <div><h2 id="db-seg-t">{{ tx('Necesitan seguimiento', 'Need follow-up') }}</h2><small>{{ tx(`Acceso activo y ${datos?.dias_seguimiento ?? 10} días o más sin venir`, `Active access, ${datos?.dias_seguimiento ?? 10}+ days without a visit`) }} · <RouterLink :to="{ name: 'GYM_COACH-configuracion' }">{{ tx('cambiar días', 'change days') }}</RouterLink></small></div>
            <RouterLink class="c-btn sm ghost" :to="{ name: 'GYM_COACH-clientes', query: { estatus: 'riesgo' } }">{{ tx('Ver', 'View') }} {{ atencionTotal || '' }} <CoachIcono :d="ICON.flecha" :tam="16" /></RouterLink>
          </header>
          <div v-if="cargando" class="c-skel" style="height: 120px"></div>
          <CoachVacio v-else-if="!datos?.atencion?.length" ilustracion="todo-bien" :titulo="tx('Todo al día', 'All caught up')" :texto="tx('Tus socios activos han venido recientemente.', 'Your active members have visited recently.')" />
          <ul v-else class="db-lista">
            <li v-for="a in datos.atencion" :key="a.id">
              <RouterLink class="db-persona" :to="{ name: 'GYM_COACH-clientes', query: { socio: a.id } }">
                <span class="c-avatar sm"><img v-if="a.foto" :src="a.foto" alt="" />{{ a.foto ? '' : iniciales(a.nombre) }}</span>
                <span class="db-persona-txt"><strong>{{ a.nombre }}</strong><small>{{ a.ultima_asistencia ? `${tx('Última visita', 'Last visit')} ${fechaCorta(a.ultima_asistencia)}` : tx('Sin visitas registradas', 'No visits recorded') }}</small></span>
                <span v-if="diasSin(a.ultima_asistencia) !== null" class="db-dias">{{ diasSin(a.ultima_asistencia) }}<small>{{ tx('días', 'days') }}</small></span>
              </RouterLink>
            </li>
          </ul>
        </section>
        <section class="db-panel c-in" style="--i: 9" aria-labelledby="db-act-t">
          <header class="db-panel-head"><div><h2 id="db-act-t">{{ tx('Actividad de tus planes', 'Activity on your plans') }}</h2><small>{{ tx('Sesiones que marcaron tus socios', 'Sessions your members logged') }}</small></div></header>
          <div v-if="cargando" class="c-skel" style="height: 120px"></div>
          <CoachVacio v-else-if="!datos?.actividad?.length" ilustracion="rutina" :titulo="tx('Sin sesiones todavía', 'No sessions yet')" :texto="tx('Cuando tus socios marquen sesiones de su plan, aparecerán aquí.', 'Sessions your members log will show up here.')" :accion="tx('Asignar una rutina', 'Assign a routine')" :a="{ name: 'GYM_COACH-rutinas' }" />
          <ul v-else class="db-lista">
            <li v-for="a in datos.actividad" :key="a.id">
              <RouterLink class="db-persona" :to="{ name: 'GYM_COACH-clientes', query: { socio: a.cliente_id, tab: 'plan' } }">
                <span class="c-avatar sm"><img v-if="a.foto" :src="a.foto" alt="" />{{ a.foto ? '' : iniciales(a.nombre) }}</span>
                <span class="db-persona-txt"><strong>{{ a.nombre }}</strong><small>{{ a.sesion }} · {{ fechaCorta(a.fecha) }}<template v-if="a.comentario"> · “{{ a.comentario }}”</template></small></span>
                <span v-if="a.esfuerzo" class="c-tag" :class="a.esfuerzo >= 8 ? 'warn' : 'ok'">{{ a.esfuerzo }}/10</span>
              </RouterLink>
            </li>
          </ul>
        </section>
      </div>
    </div>
    <section class="db-panel db-ranking c-in" style="--i: 10"><RankingMascotas titulo :cargar="cargarRanking" /></section>
    <CoachPaseLista v-if="escaner" :sesion="escaner.sesion" :modo="escaner.modo" :demo="escaner.demo" @cerrar="cerrarEscaner" />
  </section>
</template>

<style scoped>
/* ---------- Entrada escalonada ---------- */
.c-in { animation: db-in var(--c-dur-3) var(--c-ease) both; animation-delay: calc(var(--i, 0) * 45ms); }
@keyframes db-in { from { opacity: 0; transform: translate3d(0, 12px, 0); } to { opacity: 1; transform: none; } }

.db-label { color: var(--c-texto-2); font-size: var(--c-fs-sm); font-weight: 600; line-height: 1.3; }

.db-ranking { margin-top: var(--c-gap); }

/* ---------- Portada con foto y tarjeta del gimnasio (misma composición que el Inicio del socio) ---------- */
.db-portal { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--c-gap); margin-bottom: var(--c-gap); }
.db-portal > :only-child { grid-column: 1 / -1; }
.db-hero { display: flex; align-items: center; gap: 26px; min-width: 0; padding: 26px 30px; border: 1px solid var(--c-borde); border-radius: var(--c-r-lg); background: var(--c-s1); }
.db-hero.con-portada { background: linear-gradient(100deg, var(--c-s1) 38%, color-mix(in srgb, var(--c-s1) 74%, transparent) 68%, color-mix(in srgb, var(--c-s1) 30%, transparent)), var(--portada) center / cover no-repeat, var(--c-s1); }
.db-foto { position: relative; flex: none; width: 132px; height: 132px; border-radius: 50%; }
.db-foto:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 6px; }
.db-foto-brillo { position: absolute; inset: -4px; border-radius: 50%; background: conic-gradient(var(--c-acento), transparent 35%, var(--c-acento) 70%, transparent); opacity: .85; animation: db-gira 6s linear infinite; }
@keyframes db-gira { to { rotate: 360deg; } }
.db-foto-img { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; border: 4px solid var(--c-s1); border-radius: 50%; background: var(--c-s3); }
.db-foto-img img { width: 100%; height: 100%; object-fit: cover; }
.db-foto-img b { color: var(--c-acento); font: 700 2.4rem/1 var(--c-font-titulo); }
.db-hola { min-width: 0; }
.db-eyebrow { color: var(--c-acento); font-size: .95rem; font-weight: 600; }
.db-hola h1 { margin: 4px 0 0; color: var(--c-titulo); font: 600 clamp(1.7rem, 1.2rem + 1.7vw, 2.6rem)/1.08 var(--c-font-titulo); overflow-wrap: anywhere; }
.db-fecha { margin: 6px 0 0; color: var(--c-texto-2); font-size: var(--c-fs-md); }
.db-hoy { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 0; padding: 0; list-style: none; }
.db-hoy li { padding: 6px 12px; border-radius: 99px; background: color-mix(in srgb, var(--c-acento) 14%, var(--c-s1)); color: var(--c-texto); font-size: var(--c-fs-sm); }
.db-hoy b { color: var(--c-acento); font-variant-numeric: tabular-nums; }
.db-hero-acc { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }

.db-gym { display: flex; flex-direction: column; justify-content: space-between; gap: 20px; min-width: 0; padding: 22px; border: 1px solid var(--c-borde); border-radius: var(--c-r-lg); background: radial-gradient(420px 240px at 100% 0%, color-mix(in srgb, var(--c-accion) 24%, transparent), transparent 70%), var(--c-s1); }
.db-gym.con-portada { background: linear-gradient(180deg, color-mix(in srgb, var(--c-s1) 72%, transparent), color-mix(in srgb, var(--c-s1) 94%, transparent) 70%), var(--portada) center / cover no-repeat, var(--c-s1); }
.db-gym-espera { min-height: 186px; border-radius: var(--c-r-lg); }
.db-gym-top { display: flex; align-items: center; gap: 14px; }
.db-gym-top .c-tag { flex: none; align-self: flex-start; background-color: var(--c-s1); }
.db-gym-logo { flex: none; width: 68px; height: 68px; border-radius: var(--c-r-md); object-fit: cover; }
.db-gym-txt { display: grid; flex: 1; gap: 2px; min-width: 0; }
.db-gym small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.db-gym-txt strong { color: var(--c-titulo); font: 600 1.25rem/1.15 var(--c-font-titulo); overflow-wrap: anywhere; }
.db-gym-txt span { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.db-gym-pie { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding-top: 16px; border-top: 1px solid var(--c-borde-fuerte); }
.db-gym-pie strong { display: block; margin-top: 3px; color: var(--c-titulo); font: 600 1.3rem/1.1 var(--c-font-titulo); }

/* Siguiente clase */
.db-next { display: flex; align-items: center; gap: var(--c-sp-5); margin-bottom: var(--c-gap); padding: var(--c-sp-4) var(--c-sp-5); border: 1px solid var(--c-borde); border-radius: var(--c-r-lg); background: linear-gradient(100deg, color-mix(in srgb, var(--c-acento) 13%, transparent), transparent 55%), var(--c-s1); }
.db-next-hora { color: var(--c-acento); font: 700 2.4rem/1 var(--c-font-titulo); }
.db-next-txt { flex: 1 1 220px; min-width: 0; }
.db-next-txt strong { display: block; margin-top: 2px; color: var(--c-titulo); font-size: var(--c-fs-lg); line-height: 1.2; overflow-wrap: anywhere; }
.db-next small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.db-next small b { color: var(--c-titulo); }
.db-next-cupo { display: grid; flex: 0 1 220px; gap: 8px; }

.db-cupo { height: 6px; border-radius: var(--c-r-pill); background: var(--c-borde); overflow: hidden; }
.db-cupo i { display: block; height: 100%; border-radius: inherit; background: var(--c-acento); transform-origin: left; transition: transform var(--c-dur-3) var(--c-ease); }
.db-cupo.sm { height: 4px; max-width: 200px; margin-top: var(--c-sp-2); }

/* ---------- Indicadores ---------- */
.db-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: minmax(0, auto); gap: var(--c-gap); margin-bottom: var(--c-gap); }
.db-stat { --tono: var(--c-acento); position: relative; display: flex; flex-direction: column; gap: var(--c-sp-2); min-width: 0; padding: var(--c-sp-4) var(--c-sp-5) var(--c-sp-5); border: 1px solid var(--c-borde); border-radius: var(--c-r-lg); background: var(--c-s1); box-shadow: var(--c-sh-1); color: inherit; text-decoration: none; transition: transform var(--c-dur-2) var(--c-ease), opacity var(--c-dur-1); }
.db-stat.ok { --tono: var(--c-ok); }
.db-stat.pend { --tono: var(--c-pend); }
.db-stat :deep(.c-ico-caja) { --tint: var(--tono); width: 38px; height: 38px; border-radius: 50%; }
.db-stat-head { display: flex; align-items: center; gap: var(--c-sp-3); }
a.db-stat { transition: border-color var(--ui-dur) var(--ui-ease), transform 0.3s var(--ui-ease); }
a.db-stat:hover { border-color: var(--tono); transform: translateY(-4px); }
.db-stat :deep(.c-ico-caja) { transition: transform 0.3s var(--ui-ease); }
.db-stat:hover :deep(.c-ico-caja) { transform: scale(1.1) rotate(-5deg); }
.db-hero { position: relative; overflow: hidden; isolation: isolate; }
.db-hero::before, .db-hero::after { content: ''; position: absolute; z-index: -1; width: 460px; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--ui-accent) 30%, transparent), transparent); animation: db-deriva 16s ease-in-out infinite alternate; pointer-events: none; }
.db-hero::before { left: 30%; bottom: -290px; }
.db-hero::after { right: -120px; top: -270px; background: radial-gradient(closest-side, color-mix(in srgb, var(--ui-primary) 42%, transparent), transparent); animation-duration: 21s; animation-direction: alternate-reverse; }
@keyframes db-deriva { from { transform: translate(-50px, 12px) scale(0.92); } to { transform: translate(70px, -28px) scale(1.14); } }
@media (prefers-reduced-motion: reduce) { .db-hero::before, .db-hero::after { animation: none; } a.db-stat:hover, .db-stat:hover :deep(.c-ico-caja) { transform: none; } }
a.db-stat:active { transform: scale(.98); transition-duration: var(--c-dur-1); }
a.db-stat:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 3px; }
.db-num { color: var(--c-titulo); font: 700 var(--c-fs-cifra)/1 var(--c-font-titulo); margin-top: var(--c-sp-2); }
.db-stat small { color: var(--c-texto-3); font-size: var(--c-fs-sm); line-height: 1.35; }
.db-barra { height: 4px; border-radius: var(--c-r-pill); background: var(--c-borde); overflow: hidden; }
.db-barra i { display: block; height: 100%; background: var(--tono); transform-origin: left; transition: transform var(--c-dur-3) var(--c-ease); }
.db-mini { height: 28px; }

.db-stat.grande { grid-column: span 2; grid-row: span 2; padding: var(--c-sp-5); background: var(--c-s2); border-color: var(--c-borde-fuerte); box-shadow: var(--c-sh-2); }
.db-stat-cifra { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--c-sp-2) var(--c-sp-4); margin-top: var(--c-sp-3); }
.db-stat-cifra strong { color: var(--c-titulo); font: 700 clamp(3.4rem, 2.4rem + 3.4vw, 5rem)/.9 var(--c-font-titulo); }
.db-trend :deep(.c-icono) { color: currentColor; }
.db-trend { display: inline-flex; align-items: center; gap: 4px; color: var(--c-texto-3); font-size: var(--c-fs-sm); font-weight: 700; }
.db-trend.sube { color: var(--c-ok); }
.db-trend.baja { color: var(--c-off); }
.db-graf { margin-top: auto; padding-top: var(--c-sp-4); }
.db-graf-nada { margin: 0 0 var(--c-sp-2); padding: var(--c-sp-4); border: 1px dashed var(--c-borde-fuerte); border-radius: var(--c-r-md); color: var(--c-texto-3); font-size: var(--c-fs-sm); text-align: center; }

/* ---------- Acciones rápidas ---------- */
.db-acciones { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--c-gap); margin-bottom: var(--c-gap); }
.db-accion { display: flex; align-items: center; gap: var(--c-sp-3); min-width: 0; min-height: 64px; padding: var(--c-sp-3) var(--c-sp-4); border: 1px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s1); color: var(--c-acento); text-decoration: none; transition: transform var(--c-dur-2) var(--c-ease), background-color var(--c-dur-2); }
.db-accion span { display: grid; min-width: 0; }
.db-accion b { color: var(--c-titulo); font-size: var(--c-fs-md); }
.db-accion small { color: var(--c-texto-3); font-size: var(--c-fs-xs); }
.db-accion { transition: border-color var(--ui-dur) var(--ui-ease), transform 0.3s var(--ui-ease); }
.db-accion:hover { border-color: var(--c-acento); transform: translateY(-3px); }
.db-accion:active { transform: scale(.98); transition-duration: var(--c-dur-1); }
.db-accion:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }

/* ---------- Paneles ---------- */
.db-grid { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: var(--c-gap); }
/* Las dos columnas terminan a la misma altura: el último panel de cada una ocupa lo que sobre. */
.db-lado { display: flex; flex-direction: column; gap: var(--c-gap); min-width: 0; }
.db-lado > :last-child { flex: 1 0 auto; }
.db-lugar { display: flex; flex-direction: column; }
.db-mapa { flex: 1 0 280px; width: 100%; border: 0; border-radius: var(--c-r-md); background: var(--c-s3); }
.db-panel { min-width: 0; padding: var(--c-sp-5); border: 1px solid var(--c-borde); border-radius: var(--c-r-lg); background: var(--c-s1); box-shadow: var(--c-sh-1); scroll-margin-top: 90px; }
.db-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--c-sp-3); margin-bottom: var(--c-sp-4); }
.db-panel-head > div { min-width: 0; }
.db-panel-head > .c-btn { flex: none; white-space: nowrap; }
.db-panel-head h2 { margin: 0; color: var(--c-titulo); font: 600 1.25rem/1.25 var(--c-font-titulo); }
.db-panel-head small { display: block; margin-top: 4px; color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.db-panel-head a { color: var(--c-acento); }
.db-lista { display: grid; gap: var(--c-sp-2); margin: 0; padding: 0; list-style: none; }

/* Línea de tiempo de hoy */
.db-clase { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: var(--c-sp-3); padding: var(--c-sp-3); border-radius: var(--c-r-md); background: var(--c-s3); }
.db-clase.mia { background: color-mix(in srgb, var(--c-acento) 11%, var(--c-s1)); }
.db-clase.pasada :is(.db-clase-hora, .db-clase-txt) { opacity: .62; }
.db-clase.ahora { background: color-mix(in srgb, var(--c-ok) 13%, var(--c-s1)); }
.db-clase-hora { display: grid; min-width: 52px; color: var(--c-titulo); font: 700 1.05rem/1 var(--c-font-titulo); }
.db-clase-hora small { margin-top: 3px; color: var(--c-texto-3); font: 600 var(--c-fs-xs)/1 var(--c-font-texto); }
.db-clase-txt { min-width: 0; }
.db-clase-txt strong { display: block; color: var(--c-titulo); line-height: 1.25; overflow-wrap: anywhere; }
.db-clase-txt small { display: block; margin-top: 2px; color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.db-clase-acc { display: flex; gap: var(--c-sp-1); }

/* Personas */
.db-persona { display: flex; align-items: center; gap: var(--c-sp-3); padding: var(--c-sp-2); margin: 0 calc(var(--c-sp-2) * -1); border-radius: var(--c-r-md); color: inherit; text-decoration: none; transition: transform var(--c-dur-2) var(--c-ease), background-color var(--c-dur-2); }
.db-persona:hover { background: var(--c-s3); }
.db-persona:active { transform: scale(.99); }
.db-persona:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 1px; }
.db-persona-txt { display: grid; flex: 1; min-width: 0; }
.db-persona-txt strong { color: var(--c-titulo); line-height: 1.25; overflow-wrap: anywhere; }
.db-persona-txt small { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.db-dias { display: grid; justify-items: center; color: var(--c-pend); font: 700 1.25rem/1 var(--c-font-titulo); }
.db-dias small { color: var(--c-texto-3); font: 500 .74rem/1.2 var(--c-font-texto); }

/* Entradas de hoy y horas con más gente */
.db-gente { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 20px; margin: 0; padding: 0; list-style: none; }
.db-horas { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 4px; height: 168px; margin: 0; padding: 0; list-style: none; }
.db-horas li { display: grid; grid-template-rows: 1fr auto auto; justify-items: center; gap: 6px; min-width: 0; height: 100%; }
.db-horas li:not(.pico)::before { content: ''; }
.db-horas b { align-self: end; color: var(--c-titulo); font-size: var(--c-fs-sm); }
.db-horas i { width: min(100%, 26px); height: calc(var(--v) * 108px + 3px); border-radius: 5px 5px 0 0; background: color-mix(in srgb, var(--c-acento) 45%, var(--c-s1)); transform-origin: bottom; animation: db-sube .6s calc(var(--i) * 30ms) var(--c-ease) both; }
.db-horas .pico i, .db-horas li:hover i { background: var(--c-acento); }
.db-horas small { color: var(--c-texto-3); font-size: .74rem; font-variant-numeric: tabular-nums; }
@keyframes db-sube { from { transform: scaleY(0); } }

/* ---------- Tamaños ---------- */
@media (max-width: 1100px) {
  .db-portal { grid-template-columns: minmax(0, 1fr); }
  .db-next { flex-wrap: wrap; }
  .db-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .db-stat.grande { grid-row: auto; }
  .db-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
  .db-acciones { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .db-hero { align-items: flex-start; gap: 16px; padding: 18px 16px; }
  .db-hero.con-portada { background: linear-gradient(180deg, color-mix(in srgb, var(--c-s1) 45%, transparent), var(--c-s1) 62%), var(--portada) center top / cover no-repeat, var(--c-s1); }
  .db-foto { width: 84px; height: 84px; }
  .db-foto-img b { font-size: 1.6rem; }
  .db-hero-acc :deep(.ff-ui-btn) { flex: 1 1 auto; padding-inline: 12px; }
  .db-gym { padding: 16px; }
  .db-gym-logo { width: 54px; height: 54px; }
  .db-next { gap: 12px 16px; padding: var(--c-sp-4); }
  .db-next-txt { flex: 1 1 0; }
  .db-next-cupo { flex: 1 1 100%; }
  .db-next > .c-btn { flex: 1 1 auto; }
  .db-gente { grid-template-columns: minmax(0, 1fr) !important; }
  .db-stat { padding: var(--c-sp-4); }
  .db-stat-head { flex-direction: column; align-items: flex-start; gap: var(--c-sp-2); }
  .db-accion small { display: none; }
  .db-clase { grid-template-columns: auto minmax(0, 1fr) auto; }
  .db-clase-acc { grid-column: 1 / -1; justify-content: flex-end; }
  .db-panel { padding: var(--c-sp-4); }
}
@media (prefers-reduced-motion: reduce) {
  .c-in, .db-foto-brillo, .db-horas i { animation: none; }
  .db-stat, .db-accion, .db-persona, .db-cupo i, .db-barra i { transition: none; }
}
</style>
