<script setup lang="ts">
import { BIOMETRIA } from '@/config/funciones';
import { zonaActual } from '@/utils/region';
import FfEncabezado from '@/components/ui/FfEncabezado.vue'
import FfResumen, { type DatoResumen } from '@/components/ui/FfResumen.vue'
import FfButton from '@/components/ui/FfButton.vue'
import { tx } from '@/composables/useUiLang'
import { tr } from './coachTextos'
import { textoSeguro } from '@/utils/erroresApi';
// Agenda semanal de la sede: clases y eventos, reservas y pase de lista.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { coachApi, coachSesion, diaSemana, iniciales, mayusInicial, plural, region } from './coachApi'
import CoachPaseLista from './CoachPaseLista.vue'
import CoachIcono from './CoachIcono.vue'
import CoachVacio from './CoachVacio.vue'

interface Clase { id: number; nombre: string; categoria: string; inicio: string; fin: string; instructor: string; mia: boolean; capacidad: number; ubicacion: string; reservas: number; asistieron: number; semanal: boolean; tipo?: 'clase' | 'evento' }
interface Dia { fecha: string; clases: Clase[] }
interface Asistente { reserva_id: number; cliente_id: number; nombre: string; foto: string | null; asistio: boolean; fija: boolean; posicion: number | null }

const route = useRoute()
const dias = ref<Dia[]>([])
const soloMias = ref(!!coachSesion.prefs.agenda_solo_mias) // valor inicial de Configuración
const cargando = ref(true)
const error = ref('')
const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })
const ICON = {
  rostro: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3M17 21h4v-4',
}
const claseAbierta = ref<Clase | null>(null)

/* ---------- Semana de calendario (lunes a domingo) ---------- */
const isoDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const semana = ref(0)
const lunesBase = (() => { const d = new Date(`${hoyIso}T12:00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d })()
const desdeIso = computed(() => { const d = new Date(lunesBase); d.setDate(d.getDate() + semana.value * 7); return isoDe(d) })
const moverSemana = (n: number) => { semana.value += n; diaElegido.value = semana.value === 0 ? hoyIso : desdeIso.value; void cargar() }
const irAHoy = () => { semana.value = 0; diaElegido.value = hoyIso; void cargar() }
const rangoSemana = computed(() => {
  const a = new Date(`${desdeIso.value}T12:00:00`), b = new Date(a); b.setDate(a.getDate() + 6)
  const mes = (d: Date) => d.toLocaleDateString(region(), { month: 'long' })
  return a.getMonth() === b.getMonth() ? tr('{0} al {1} de {2}', a.getDate(), b.getDate(), mes(b)) : tr('{0} de {1} al {2} de {3}', a.getDate(), mes(a), b.getDate(), mes(b))
})
const diaElegido = ref(hoyIso)

/* ---------- Bloques del calendario por hora ---------- */
const PX_HORA = 46
const horaInicio = computed(() => { const t = dias.value.flatMap((d) => d.clases.map((c) => Math.floor(minutosDe(c.inicio) / 60))); return t.length ? Math.max(0, Math.min(...t)) : 6 })
const horaFin = computed(() => { const t = dias.value.flatMap((d) => d.clases.map((c) => Math.ceil(minutosDe(c.fin || c.inicio) / 60))); return t.length ? Math.min(24, Math.max(horaInicio.value + 3, ...t)) : 22 })
const horas = computed(() => Array.from({ length: horaFin.value - horaInicio.value }, (_, i) => horaInicio.value + i))
function minutosDe(h: string) { const [a, b] = (h || '').split(':').map(Number); return (a || 0) * 60 + (b || 0) }
// Clases que se enciman en el mismo día se reparten en carriles para no taparse.
const bloques = (d: Dia) => {
  const orden = [...d.clases].sort((x, y) => minutosDe(x.inicio) - minutosDe(y.inicio))
  // Grupos de clases que se tocan: solo dentro de cada grupo se divide el ancho.
  const salida: Array<{ c: Clase; carril: number; carriles: number; top: number; alto: number }> = []
  let grupo: typeof salida = [], finCarril: number[] = [], finGrupo = -1
  const cerrar = () => { for (const g of grupo) g.carriles = Math.max(1, finCarril.length); salida.push(...grupo); grupo = []; finCarril = [] }
  for (const c of orden) {
    const ini = minutosDe(c.inicio), fin = Math.max(ini + 30, minutosDe(c.fin))
    if (ini >= finGrupo) cerrar()
    let carril = finCarril.findIndex((f) => f <= ini)
    if (carril < 0) { carril = finCarril.length; finCarril.push(fin) } else finCarril[carril] = fin
    finGrupo = Math.max(finGrupo, fin)
    grupo.push({ c, carril, carriles: 1, top: ((ini / 60) - horaInicio.value) * PX_HORA + 2, alto: Math.max(26, ((fin - ini) / 60) * PX_HORA - 4) })
  }
  cerrar()
  return salida
}
const claseDelDia = computed(() => dias.value.find((d) => d.fecha === diaElegido.value)?.clases || [])
// Estado de cada clase: terminada, en curso, llena o con lugares.
const estadoClase = (c: Clase, fecha: string) => {
  const pasada = fecha < hoyIso || (fecha === hoyIso && minutosDe(c.fin) <= ahoraMin.value)
  if (pasada) return { k: 'fin', t: tr('Terminada'), tag: '' }
  if (fecha === hoyIso && minutosDe(c.inicio) <= ahoraMin.value) return { k: 'curso', t: tr('En curso'), tag: 'ok' }
  if (c.capacidad && c.reservas >= c.capacidad) return { k: 'llena', t: tr('Llena'), tag: 'warn' }
  const libres = Math.max(0, c.capacidad - c.reservas)
  return { k: 'libre', t: c.capacidad ? plural(libres, 'lugar', 'lugares') : tr('Abierta'), tag: '' }
}

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try { dias.value = (await coachApi<{ dias: Dia[] }>('/agenda', { query: { solo_mias: soloMias.value ? 1 : '', desde: desdeIso.value } })).dias }
  catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar la agenda.'))}
  finally { cargando.value = false }
}

/* ---------- Pase de lista con rostro / QR (solo sesiones propias de hoy) ---------- */
const escaner = ref<{ sesion: Clase; modo: 'rostro' | 'qr'; demo?: boolean } | null>(null)
const MIS_HOY = computed(() => (dias.value.find((d) => d.fecha === hoyIso)?.clases || []).filter((c) => c.mia))
// Acción rápida del encabezado: la sesión propia en curso o la siguiente de hoy (si ya pasaron todas, la última).
// Sin sesiones propias hoy abre el modo prueba: no llama al backend ni registra asistencia.
const SESION_DEMO = { id: 0, nombre: tr('Prueba'), inicio: '--:--', fin: '--:--', capacidad: 0, reservas: 0, asistieron: 0 }
const sesionRapida = computed(() => {
  const ahora = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zonaActual() })
  const propias = MIS_HOY.value
  return propias.find((c) => c.fin >= ahora) || propias[propias.length - 1] || null
})
const abrirRapido = (modo: 'rostro' | 'qr') => {
  escaner.value = sesionRapida.value ? { sesion: sesionRapida.value, modo } : { sesion: SESION_DEMO as never, modo, demo: true }
}

const cerrarEscaner = (cambios: boolean) => { escaner.value = null; if (cambios) void cargar() }

/* ---------- Pase de lista ---------- */
const lista = ref<{ clase: { id: number; nombre: string; fecha: string; inicio: string; capacidad: number }; asistentes: Asistente[] } | null>(null)
const cargandoLista = ref(false)
const errorLista = ref('')
const marcando = ref<number | null>(null)
const esFutura = computed(() => !!lista.value && lista.value.clase.fecha > hoyIso)
const presentes = computed(() => lista.value?.asistentes.filter((a) => a.asistio).length ?? 0)
const totalSemana = computed(() => dias.value.reduce((s, d) => s + d.clases.length, 0))
const reservasSemana = computed(() => dias.value.reduce((s, d) => s + d.clases.reduce((x, c) => x + c.reservas, 0), 0))
const ocupacion = (c: Clase) => Math.min(100, c.capacidad ? Math.round((c.reservas * 100) / c.capacidad) : 0)
const partesDia = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`)
  return {
    dia: mayusInicial(d.toLocaleDateString(region(), { weekday: 'long' })),
    corto: mayusInicial(d.toLocaleDateString(region(), { weekday: 'short' }).replace('.', '')),
    num: d.getDate(),
    mes: d.toLocaleDateString(region(), { month: 'short' }).replace('.', ''),
  }
}
const minutos = (h: string) => { const [a, b] = (h || '').split(':').map(Number); return (a || 0) * 60 + (b || 0) }
const ahoraMin = ref(0)
const actualizarAhora = () => { const t = new Date().toLocaleTimeString('en-GB', { timeZone: zonaActual(), hour: '2-digit', minute: '2-digit' }); ahoraMin.value = minutos(t) }
actualizarAhora()
const reloj = window.setInterval(actualizarAhora, 60000)
onUnmounted(() => window.clearInterval(reloj))
const mias = computed(() => dias.value.reduce((s, d) => s + d.clases.filter((c) => c.mia).length, 0))
const cifras = computed<DatoResumen[]>(() => {
  const todas = dias.value.flatMap((d) => d.clases)
  const cupo = todas.reduce((s, c) => s + (c.capacidad || 0), 0)
  const uso = cupo ? Math.min(100, Math.round((reservasSemana.value * 100) / cupo)) : 0
  const llena = [...todas].sort((a, b) => b.reservas - a.reservas)[0]
  return [
    { etiqueta: tx('Clases de la semana', 'Classes this week'), valor: totalSemana.value, nota: soloMias.value ? tx('Solo las tuyas', 'Only yours') : tx('Toda la sede', 'Whole branch'), icono: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' },
    { etiqueta: tx('Tuyas', 'Yours'), valor: mias.value, nota: tx('Donde eres instructor', 'Where you coach'), tono: 'acento', icono: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.500 20.500c.8-3.400 3.800-5.500 7.500-5.500s6.700 2.100 7.500 5.500' },
    { etiqueta: tx('Reservas', 'Bookings'), valor: reservasSemana.value, nota: tx(`de ${cupo} lugares`, `of ${cupo} spots`), tono: 'ok', icono: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11' },
    { etiqueta: tx('Ocupación', 'Occupancy'), valor: `${uso}%`, avance: uso, icono: 'M4 20V11M10 20V4M16 20v-6M21 20H3' },
    { etiqueta: tx('La más pedida', 'Most booked'), valor: llena?.reservas ? `${llena.reservas}/${llena.capacidad}` : '—', nota: llena?.reservas ? llena.nombre : tx('Sin reservas todavía', 'No bookings yet'), icono: 'M22 12h-4l-3 9L9 3l-3 9H2' },
  ]
})
// Clases propias que faltan en la semana visible (máximo cuatro).
const proximas = computed(() => dias.value.flatMap((d) => d.clases.filter((c) => c.mia && (d.fecha > hoyIso || (d.fecha === hoyIso && minutosDe(c.fin) > ahoraMin.value))).map((c) => ({ c, fecha: d.fecha }))).slice(0, 4))
const marcarTodos = async () => {
  if (!lista.value || esFutura.value || marcando.value) return
  for (const a of lista.value.asistentes.filter((x) => !x.asistio)) await marcar(a)
}

const abrirLista = async (id: number, fecha: string, clase?: Clase) => {
  claseAbierta.value = clase || dias.value.find((d) => d.fecha === fecha)?.clases.find((c) => c.id === id) || null
  cargandoLista.value = true
  errorLista.value = ''
  lista.value = null
  try { lista.value = await coachApi(`/agenda/${id}/asistentes`, { query: { fecha } }) }
  catch (e) { errorLista.value = textoSeguro(e, tr('No se pudo cargar la lista.'))}
  finally { cargandoLista.value = false }
}
const cerrarLista = () => { lista.value = null; errorLista.value = ''; void cargar() }
const marcar = async (a: Asistente) => {
  if (marcando.value || esFutura.value) return
  marcando.value = a.reserva_id
  const anterior = a.asistio
  a.asistio = !anterior // respuesta inmediata; se revierte si el servidor rechaza
  try { await coachApi(`/reservas/${a.reserva_id}/asistencia`, { method: 'PATCH', body: { asistio: a.asistio } }) }
  catch (e) { a.asistio = anterior; errorLista.value = textoSeguro(e, tr('No se pudo guardar la asistencia.'))}
  finally { marcando.value = null }
}

onMounted(async () => {
  await cargar()
  const clase = Number(route.query.clase || 0)
  const fecha = String(route.query.fecha || '')
  if (clase > 0 && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) void abrirLista(clase, fecha)
})
</script>

<template>
  <section>
    <FfEncabezado icono="calendario" :ruta="tx('Clases y eventos', 'Classes and events')" :titulo="tx('Mi', 'My')" :acento="tx('agenda', 'schedule')" :detalle="tr('Clases y eventos de tu sede, reservas y pase de lista.')">
        <div class="c-quick" role="group" :aria-label="tr('Pase de lista')">
          <span class="c-quick-label">{{ sesionRapida ? tr('Pase de lista · {0} {1}', sesionRapida.inicio, sesionRapida.nombre) : tr('Sin clases tuyas hoy · modo prueba') }}</span>
          <div class="c-quick-btns">
            <button v-if="BIOMETRIA" type="button" class="c-btn sm c-scan" :class="{ demo: !sesionRapida }" @click="abrirRapido('rostro')">
              <svg class="i" viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><circle cx="12" cy="11" r="3" /></svg>{{ tr('Facial') }}
            </button>
            <button type="button" class="c-btn sm c-scan" :class="{ demo: !sesionRapida }" @click="abrirRapido('qr')">
              <svg class="i" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M14 14h3v3M17 21h4v-4" /></svg>QR
            </button>
          </div>
        </div>
        <label class="c-switch"><input v-model="soloMias" type="checkbox" @change="cargar" /><i></i>{{ tr('Solo mis clases') }}</label>
        <FfButton variante="secundario" :to="{ name: 'GYM_COACH-avisos' }"><template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg></template>{{ tr('Avisar a inscritos') }}</FfButton>
    </FfEncabezado>
    <div v-if="error" class="c-error">{{ error }} <button type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>
    <!-- Navegación de semanas -->
    <div class="ag-nav">
      <div class="ag-nav-sem">
        <button type="button" class="c-btn icon" :aria-label="tr('Semana anterior')" :disabled="cargando" @click="moverSemana(-1)"><CoachIcono d="M15 18l-6-6 6-6" :tam="18" /></button>
        <h2 class="ag-rango">{{ rangoSemana }}</h2>
        <button type="button" class="c-btn icon" :aria-label="tr('Semana siguiente')" :disabled="cargando" @click="moverSemana(1)"><CoachIcono d="M9 18l6-6-6-6" :tam="18" /></button>
        <button v-if="semana !== 0" type="button" class="c-btn sm ghost" @click="irAHoy">{{ tr('Hoy') }}</button>
      </div>
    </div>
    <FfResumen :datos="cifras" :cargando="cargando" />

    <div v-if="cargando" class="c-skel" style="height: 520px;"></div>

    <template v-else-if="!error">
      <div v-if="!totalSemana" class="c-card">
        <CoachVacio ilustracion="calendario" :titulo="soloMias ? tr('No tienes clases esta semana') : tr('Sin clases esta semana')"
          :texto="soloMias ? tr('Desactiva “Solo mis clases” para ver toda la agenda de la sede.') : tr('Cuando la administración programe clases o eventos en esta sede aparecerán aquí.')"
          :accion="soloMias ? tr('Ver toda la sede') : semana === 0 ? tr('Ver la semana siguiente') : tr('Volver a esta semana')"
          @accion="soloMias ? (soloMias = false, cargar()) : semana === 0 ? moverSemana(1) : irAHoy()" />
      </div>

      <!-- Escritorio y tableta: calendario semanal por horas -->
      <div v-else class="c-card ag-cal" role="grid" :aria-label="tr('Calendario {0}', rangoSemana)">
        <div class="ag-cal-head" role="row">
          <span class="ag-cal-esquina"></span>
          <div v-for="d in dias" :key="d.fecha" class="ag-cal-dia" :class="{ hoy: d.fecha === hoyIso, pasado: d.fecha < hoyIso }" role="columnheader">
            <small>{{ partesDia(d.fecha).corto }}</small><b>{{ partesDia(d.fecha).num }}</b>
          </div>
        </div>
        <div class="ag-cal-cuerpo" :style="{ height: `${(horaFin - horaInicio) * PX_HORA}px` }">
          <div class="ag-cal-horas" aria-hidden="true">
            <span v-for="h in horas" :key="h" :style="{ top: `${(h - horaInicio) * PX_HORA}px` }">{{ String(h).padStart(2, '0') }}:00</span>
          </div>
          <div v-for="d in dias" :key="d.fecha" class="ag-cal-col" :class="{ hoy: d.fecha === hoyIso }" role="gridcell">
            <i v-for="h in horas" :key="h" class="ag-cal-linea" :style="{ top: `${(h - horaInicio) * PX_HORA}px` }"></i>
            <i v-if="d.fecha === hoyIso && ahoraMin / 60 >= horaInicio && ahoraMin / 60 <= horaFin" class="ag-cal-ahora" :style="{ top: `${(ahoraMin / 60 - horaInicio) * PX_HORA}px` }"></i>
            <button v-for="b in bloques(d)" :key="`${d.fecha}-${b.c.id}`" type="button" class="ag-bloque" :class="[estadoClase(b.c, d.fecha).k, { mia: b.c.mia, corto: b.alto < 44 }]"
              :style="{ top: `${b.top}px`, height: `${b.alto}px`, left: `calc(${b.carril} * 100% / ${b.carriles})`, width: `calc(100% / ${b.carriles} - 4px)` }"
              :aria-label="tr('{0}, {1} a {2}, {3} de {4} lugares, {5}', b.c.nombre, b.c.inicio, b.c.fin, b.c.reservas, b.c.capacidad, estadoClase(b.c, d.fecha).t)"
              @click="abrirLista(b.c.id, d.fecha, b.c)">
              <strong>{{ b.c.nombre }}</strong>
              <small>{{ b.c.inicio }}–{{ b.c.fin }}</small>
              <span class="ag-bloque-pie"><span class="ag-cupo"><i :style="{ transform: `scaleX(${ocupacion(b.c) / 100})` }"></i></span>{{ b.c.reservas }}/{{ b.c.capacidad }}</span>
            </button>
          </div>
        </div>
        <div class="ag-leyenda" aria-hidden="true">
          <span class="mia">{{ tr('Tuya') }}</span><span class="curso">{{ tr('En curso') }}</span><span class="llena">{{ tr('Llena') }}</span><span class="fin">{{ tr('Terminada') }}</span>
        </div>
      </div>

      <!-- Móvil: tira de días + lista del día elegido -->
      <div v-if="totalSemana" class="ag-movil">
        <div class="ag-tira" role="tablist" :aria-label="tr('Día')">
          <button v-for="d in dias" :key="d.fecha" type="button" role="tab" class="ag-tira-dia" :class="{ on: d.fecha === diaElegido, hoy: d.fecha === hoyIso }" :aria-selected="d.fecha === diaElegido" @click="diaElegido = d.fecha">
            <small>{{ partesDia(d.fecha).corto }}</small><b>{{ partesDia(d.fecha).num }}</b><i v-if="d.clases.length" class="ag-tira-punto"></i>
          </button>
        </div>
        <h3 class="ag-movil-tit">{{ diaElegido === hoyIso ? tr('Hoy') : partesDia(diaElegido).dia }} <small>{{ plural(claseDelDia.length, 'clase') }}</small></h3>
        <p v-if="!claseDelDia.length" class="ag-none">{{ tr('Sin clases este día') }}{{ soloMias ? tr(' para ti') : '' }}.</p>
        <ul v-else class="ag-dia-lista c-escalonado">
          <li v-for="(c, i) in claseDelDia" :key="c.id" class="ag-tarj" :class="[estadoClase(c, diaElegido).k, { mia: c.mia }]" :style="{ '--i': i }">
            <span class="ag-tarj-hora">{{ c.inicio }}<small>{{ c.fin }}</small></span>
            <div class="ag-tarj-txt">
              <strong>{{ c.nombre }}</strong>
              <small>{{ c.instructor || tr('Sin instructor') }}<template v-if="c.ubicacion"> · {{ c.ubicacion }}</template></small>
              <span class="ag-bloque-pie"><span class="ag-cupo"><i :style="{ transform: `scaleX(${ocupacion(c) / 100})` }"></i></span>{{ c.reservas }}/{{ c.capacidad }}</span>
            </div>
            <span class="c-tag" :class="estadoClase(c, diaElegido).tag">{{ estadoClase(c, diaElegido).t }}</span>
            <div class="ag-tarj-acc">
              <template v-if="c.mia && diaElegido === hoyIso">
                <button v-if="BIOMETRIA" type="button" class="c-btn sm c-scan" :aria-label="tr('Asistencia facial en {0}', c.nombre)" @click="escaner = { sesion: c, modo: 'rostro' }"><CoachIcono :d="ICON.rostro" :tam="16" />{{ tr('Facial') }}</button>
                <button type="button" class="c-btn sm c-scan" :aria-label="tr('Escáner QR en {0}', c.nombre)" @click="escaner = { sesion: c, modo: 'qr' }"><CoachIcono :d="ICON.qr" :tam="16" />QR</button>
              </template>
              <button type="button" class="c-btn sm" :aria-label="tr('Lista de {0}', c.nombre)" @click="abrirLista(c.id, diaElegido, c)">{{ tr('Lista') }}</button>
            </div>
          </li>
        </ul>
      </div>
      <section v-if="proximas.length" class="ag-prox" aria-labelledby="ag-prox-t">
        <h2 id="ag-prox-t">{{ tx('Tus próximas clases', 'Your upcoming classes') }}</h2>
        <div class="ag-prox-lista c-escalonado">
          <button v-for="(p, i) in proximas" :key="`${p.fecha}-${p.c.id}`" type="button" class="c-card click ag-prox-item" :style="{ '--i': i }" @click="abrirLista(p.c.id, p.fecha, p.c)">
            <span class="ag-prox-top"><b>{{ p.c.inicio }}</b><span class="c-tag" :class="estadoClase(p.c, p.fecha).tag">{{ estadoClase(p.c, p.fecha).t }}</span></span>
            <strong>{{ p.c.nombre }}</strong>
            <small>{{ p.fecha === hoyIso ? tr('Hoy') : diaSemana(p.fecha) }}<template v-if="p.c.ubicacion"> · {{ p.c.ubicacion }}</template></small>
            <span class="ag-bloque-pie"><span class="ag-cupo"><i :style="{ transform: `scaleX(${ocupacion(p.c) / 100})` }"></i></span>{{ p.c.reservas }}/{{ p.c.capacidad }}</span>
          </button>
        </div>
      </section>
    </template>

    <CoachPaseLista v-if="escaner" :sesion="escaner.sesion" :modo="escaner.modo" :demo="escaner.demo" @cerrar="cerrarEscaner" />

    <Teleport to="body"><Transition name="c-ov">
      <div v-if="lista || cargandoLista || errorLista" class="c-overlay coach" @click.self="cerrarLista">
        <aside class="c-drawer" role="dialog" aria-modal="true" :aria-label="tr('Lista de asistencia')">
          <div class="c-drawer-head">
            <span class="c-ico ok"><svg class="i" viewBox="0 0 24 24"><path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg></span>
            <div style="min-width: 0;">
              <h2>{{ lista?.clase.nombre || tr('Lista de asistencia') }}</h2>
              <small v-if="lista">{{ diaSemana(lista.clase.fecha) }} · {{ lista.clase.inicio }} · {{ lista.asistentes.length }}/{{ lista.clase.capacidad }} {{ tr('lugares') }}</small>
            </div>
            <button type="button" class="c-x" :aria-label="tr('Cerrar')" @click="cerrarLista">×</button>
          </div>
          <div v-if="claseAbierta?.mia && lista?.clase.fecha === hoyIso" class="ag-drawer-scan">
            <button type="button" class="c-btn c-scan" @click="escaner = { sesion: claseAbierta, modo: 'rostro' }"><CoachIcono :d="ICON.rostro" :tam="16" />{{ tr('Pasar lista con rostro') }}</button>
            <button type="button" class="c-btn c-scan" @click="escaner = { sesion: claseAbierta, modo: 'qr' }"><CoachIcono :d="ICON.qr" :tam="16" />{{ tr('Con QR') }}</button>
          </div>
          <div v-if="errorLista" class="c-error">{{ errorLista }}</div>
          <div v-if="cargandoLista" class="c-grid"><div v-for="n in 4" :key="n" class="c-skel" style="height: 56px;"></div></div>
          <div v-if="esFutura" class="c-ok" style="background: var(--c-s2); color: var(--c-texto-2);">{{ tr('La asistencia se marca el día de la clase.') }}</div>
          <template v-if="lista">
            <div v-if="lista.asistentes.length" class="ag-roll">
              <div><strong>{{ presentes }}</strong><span>{{ tr('de') }} {{ lista.asistentes.length }} {{ tr('presentes') }}</span></div>
              <div class="c-meter" style="flex: 1;"><i :style="{ width: `${lista.asistentes.length ? (presentes * 100) / lista.asistentes.length : 0}%` }"></i></div>
              <button type="button" class="c-btn sm soft" :disabled="esFutura || !!marcando || presentes === lista.asistentes.length" @click="marcarTodos">{{ tr('Marcar a todos') }}</button>
            </div>
            <div class="c-card">
              <div v-if="!lista.asistentes.length" class="c-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6" /></svg><strong>{{ tr('Sin reservas todavía') }}</strong><span>{{ tr('Cuando los socios reserven esta clase desde su app aparecerán aquí para pasar lista.') }}</span></div>
              <div v-for="a in lista.asistentes" :key="a.reserva_id" class="c-row">
                <span class="c-avatar"><img v-if="a.foto" :src="a.foto" alt="" />{{ a.foto ? '' : iniciales(a.nombre) }}</span>
                <div class="grow"><strong>{{ a.nombre }}</strong><small>{{ a.fija ? tr('Lugar fijo') : tr('Reserva') }}<template v-if="a.posicion"> {{ tr('· lugar') }} {{ a.posicion }}</template></small></div>
                <button type="button" class="c-btn sm ag-check" :class="{ on: a.asistio }" :aria-pressed="a.asistio" :disabled="esFutura || marcando === a.reserva_id" @click="marcar(a)">
                  <svg class="i" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>{{ a.asistio ? tr('Asistió') : tr('Marcar') }}
                </button>
              </div>
            </div>
          </template>
        </aside>
      </div>
    </Transition></Teleport>
  </section>
</template>

<style scoped>
/* Navegación de semanas y resumen */
.ag-nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--c-sp-3) var(--c-sp-5); margin-bottom: var(--c-sp-4); }
.ag-nav-sem { display: flex; align-items: center; gap: var(--c-sp-2); }
.ag-rango { min-width: 0; margin: 0 var(--c-sp-2); color: var(--c-titulo); font: 600 1.4rem/1.2 var(--c-font-titulo); }

/* Próximas clases propias */
.ag-prox { margin-top: var(--c-gap); }
.ag-prox h2 { margin: 0 0 var(--c-sp-3); color: var(--c-titulo); font: 600 1.25rem/1.25 var(--c-font-titulo); }
.ag-prox-lista { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: var(--c-gap); }
.ag-prox-item { display: grid; align-content: start; gap: 6px; color: var(--c-texto-2); font: inherit; text-align: left; cursor: pointer; }
.ag-prox-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ag-prox-top b { color: var(--c-acento); font: 700 1.6rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.ag-prox-item strong { color: var(--c-titulo); font-size: 1.08rem; overflow-wrap: anywhere; }
.ag-prox-item small { color: var(--c-texto-3); font-size: var(--c-fs-sm); }

/* Calendario semanal */
.ag-cal { padding: 0; overflow: hidden; }
.ag-cal-head { display: grid; grid-template-columns: 56px repeat(7, minmax(0, 1fr)); border-bottom: 1px solid var(--c-borde); }
.ag-cal-dia { display: grid; justify-items: center; gap: 2px; padding: var(--c-sp-3) 0; border-left: 1px solid var(--c-borde); }
.ag-cal-dia small { color: var(--c-texto-3); font-size: var(--c-fs-sm); font-weight: 600; text-transform: none; letter-spacing: 0; }
.ag-cal-dia b { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; color: var(--c-titulo); font: 700 1.25rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.ag-cal-dia.pasado b { color: var(--c-texto-3); }
.ag-cal-dia.hoy small { color: var(--c-acento); }
.ag-cal-dia.hoy b { background: var(--c-acento); color: var(--c-fondo); }
.ag-cal-cuerpo { position: relative; display: grid; grid-template-columns: 56px repeat(7, minmax(0, 1fr)); max-height: 720px; overflow-y: auto; box-sizing: content-box; padding-bottom: 8px; }
.ag-cal-horas { position: relative; }
.ag-cal-horas span { position: absolute; right: 8px; transform: translateY(-50%); color: var(--c-texto-3); font-size: .76rem; font-variant-numeric: tabular-nums; }
.ag-cal-horas span:first-child { transform: none; }
.ag-cal-col { position: relative; border-left: 1px solid var(--c-borde); }
.ag-cal-col.hoy { background: color-mix(in srgb, var(--c-acento) 5%, transparent); }
.ag-cal-linea { position: absolute; left: 0; right: 0; height: 1px; background: var(--c-borde); opacity: .6; }
.ag-cal-ahora { position: absolute; left: 0; right: 0; height: 2px; background: var(--c-accion); z-index: 2; }
.ag-cal-ahora::before { content: ''; position: absolute; left: -4px; top: -3px; width: 8px; height: 8px; border-radius: 50%; background: var(--c-accion); }
.ag-bloque { position: absolute; z-index: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; margin-left: 2px; padding: 6px 8px; overflow: hidden; border: 1px solid var(--c-borde-fuerte); border-radius: var(--c-r-sm); background: var(--c-s3); color: var(--c-texto); font: inherit; text-align: left; cursor: pointer; transition: transform var(--c-dur-1) var(--c-ease-press); }
.ag-bloque:hover { z-index: 3; transform: translateY(-1px); border-color: var(--c-texto-3); }
.ag-bloque:active { transform: scale(.98); }
.ag-bloque:focus-visible { z-index: 3; outline: 2px solid var(--c-acento); outline-offset: 1px; }
.ag-bloque strong { color: var(--c-titulo); font-size: .84rem; line-height: 1.2; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ag-bloque small { color: var(--c-texto-3); font-size: .76rem; font-variant-numeric: tabular-nums; }
.ag-bloque.corto small, .ag-bloque.corto .ag-bloque-pie { display: none; }
.ag-bloque.corto strong { -webkit-line-clamp: 1; line-clamp: 1; }
.ag-bloque.mia { border-color: color-mix(in srgb, var(--c-acento) 55%, transparent); background: color-mix(in srgb, var(--c-acento) 14%, var(--c-s1)); box-shadow: inset 3px 0 0 var(--c-acento); }
.ag-bloque.curso { border-color: var(--c-ok); box-shadow: inset 3px 0 0 var(--c-ok); }
.ag-bloque.llena .ag-cupo i { background: var(--c-pend); }
.ag-bloque.fin { opacity: .5; }
.ag-bloque-pie { display: flex; align-items: center; gap: 6px; margin-top: auto; color: var(--c-texto-2); font-size: .76rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.ag-cupo { flex: 1; height: 4px; min-width: 16px; border-radius: var(--c-r-pill); background: var(--c-borde); overflow: hidden; }
.ag-cupo i { display: block; height: 100%; background: var(--c-acento); transform-origin: left; }
.ag-leyenda { display: flex; flex-wrap: wrap; gap: var(--c-sp-4); padding: var(--c-sp-3) var(--c-sp-4); border-top: 1px solid var(--c-borde); color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.ag-leyenda span::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 3px; vertical-align: -1px; }
.ag-leyenda .mia::before { background: var(--c-acento); }
.ag-leyenda .curso::before { background: var(--c-ok); }
.ag-leyenda .llena::before { background: var(--c-pend); }
.ag-leyenda .fin::before { background: var(--c-borde-fuerte); }

/* Móvil */
.ag-movil { display: none; }
.ag-tira { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--c-sp-1); margin-bottom: var(--c-sp-4); }
.ag-tira-dia { position: relative; display: grid; justify-items: center; gap: 2px; padding: var(--c-sp-2) 0 var(--c-sp-3); border: 1px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s1); color: var(--c-texto-3); cursor: pointer; transition: transform var(--c-dur-1) var(--c-ease-press); }
.ag-tira-dia:active { transform: scale(.95); }
.ag-tira-dia small { font-size: var(--c-fs-sm); font-weight: 600; text-transform: none; letter-spacing: 0; }
.ag-tira-dia b { color: var(--c-titulo); font: 700 1.2rem/1 var(--c-font-titulo); }
.ag-tira-dia.hoy small { color: var(--c-acento); }
.ag-tira-dia.on { border-color: var(--c-titulo); background: var(--c-titulo); }
.ag-tira-dia.on small, .ag-tira-dia.on b { color: var(--c-fondo); }
.ag-tira-dia:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.ag-tira-punto { position: absolute; bottom: 5px; width: 4px; height: 4px; border-radius: 50%; background: var(--c-acento); }
.ag-movil-tit { display: flex; align-items: baseline; gap: var(--c-sp-2); margin: 0 0 var(--c-sp-3); color: var(--c-titulo); font: 600 1.4rem/1.2 var(--c-font-titulo); }
.ag-movil-tit small { color: var(--c-texto-3); font: 500 var(--c-fs-sm)/1 var(--c-font-texto); text-transform: none; }
.ag-none { margin: 0; padding: var(--c-sp-5); border: 1px dashed var(--c-borde-fuerte); border-radius: var(--c-r-md); color: var(--c-texto-3); text-align: center; }
.ag-dia-lista { display: grid; gap: var(--c-sp-2); margin: 0; padding: 0; list-style: none; }
.ag-tarj { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--c-sp-2) var(--c-sp-3); align-items: start; padding: var(--c-sp-4); border: 1px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s1); }
.ag-tarj.mia { box-shadow: inset 3px 0 0 var(--c-acento); }
.ag-tarj.curso { box-shadow: inset 3px 0 0 var(--c-ok); }
.ag-tarj.fin { opacity: .6; }
.ag-tarj-hora { display: grid; min-width: 48px; color: var(--c-titulo); font: 700 1.1rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.ag-tarj-hora small { margin-top: 3px; color: var(--c-texto-3); font: 600 .7rem/1 var(--c-font-texto); }
.ag-tarj-txt { display: grid; gap: 3px; min-width: 0; }
.ag-tarj-txt strong { color: var(--c-titulo); overflow-wrap: anywhere; }
.ag-tarj-txt small { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.ag-tarj-acc { grid-column: 1 / -1; display: flex; gap: var(--c-sp-2); justify-content: flex-end; }
.ag-tarj-acc .c-btn { flex: 1 1 0; max-width: 160px; }

/* Lista de asistencia */
.ag-drawer-scan { display: grid; grid-template-columns: 1fr 1fr; gap: var(--c-sp-2); margin-bottom: var(--c-sp-4); }
.ag-roll { display: flex; align-items: center; gap: var(--c-sp-4); margin-bottom: var(--c-sp-4); }
.ag-roll strong { color: var(--c-titulo); font: 700 2.2rem/1 var(--c-font-titulo); margin-right: 6px; }
.ag-roll span { color: var(--c-texto-3); font-size: .82rem; }
.ag-check svg { opacity: .35; }
.ag-check.on { border-color: transparent; background: var(--c-ok); color: var(--c-fondo); }
.ag-check.on svg { opacity: 1; }

@media (max-width: 899px) {
  .ag-cal { display: none; }
  .ag-movil { display: block; }
}
@media (max-width: 480px) {
  .ag-roll { flex-wrap: wrap; }
  .ag-rango { font-size: 1.25rem; }
  .ag-drawer-scan { grid-template-columns: 1fr; }
}
</style>
