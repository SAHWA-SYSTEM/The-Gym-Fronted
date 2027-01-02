<script setup lang="ts">
import { zonaActual, ahoraLocal } from '@/utils/region';
import { enlaceWhatsApp } from '@/utils/whatsapp';
import FfEncabezado from '@/components/ui/FfEncabezado.vue'
import FfSelector from '@/components/ui/FfSelector.vue'
import { tx } from '@/composables/useUiLang'
import { tr } from './coachTextos'
import { textoSeguro } from '@/utils/erroresApi';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { emitirNotificacion } from '@/utils/notificacionesBus';
// Socios de la sede del entrenador: búsqueda, estatus y panel de seguimiento
// (medidas y progreso, notas/indicaciones, bitácora de comidas y asistencia).
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import CoachIcono from './CoachIcono.vue'
import CoachVacio from './CoachVacio.vue'
import CoachPlanCliente from './CoachPlanCliente.vue'
import CoachProgreso, { type Medida, type Record_ } from './CoachProgreso.vue'
import CoachExpediente, { type DatosExpediente } from './CoachExpediente.vue'
import CoachMetas, { type Logros } from './CoachMetas.vue'
import CoachActividad from './CoachActividad.vue'
import CoachEntrenar from './CoachEntrenar.vue'
import CoachNutricion, { type PlanNutricional } from './CoachNutricion.vue'
import CoachCalculadora from './CoachCalculadora.vue'
import CoachMensaje from './CoachMensaje.vue'
import { alturaCm } from './calculosSocio'
import { coachApi, sociosDeSede, coachSesion, fechaCorta, iniciales, plural, tonoEstatus, type PlanBorrador } from './coachApi'

interface ClienteFila { id: number; nombre: string; foto: string | null; estatus: string; plan: string; vencimiento: string | null; ultima_asistencia: string | null; peso: number | null; peso_fecha: string | null; plan_entrenamiento: string | null }
interface Nota { id: number; tipo: string; texto: string; visible_miembro: boolean; fecha: string; autor: string; propia: boolean }
interface Comida { id: number; fecha: string | null; tipo: string; descripcion: string; calorias: number | null }
interface Detalle extends DatosExpediente {
  cliente: DatosExpediente['cliente'] & { foto: string | null }
  medidas: Medida[]; records?: Record_[]; records_disponible?: boolean; logros?: Logros; asistencias: string[]; notas: Nota[]; comidas: Comida[]
  plan_nutricional: PlanNutricional | null
}

const LOCALES = ['riesgo', 'ausentes', 'sinplan']
const clientes = ref<ClienteFila[]>([])
const cargando = ref(true)
const error = ref('')
const busqueda = ref('')
const estatus = ref('todos')
let consulta = 0
let temporizador: ReturnType<typeof setTimeout> | null = null

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    // Los filtros del resumen se calculan aquí con los mismos datos de la lista (no son estatus del servidor).
    const turno = ++consulta
    const lista = await sociosDeSede<ClienteFila>({ q: busqueda.value.trim(), estatus: LOCALES.includes(estatus.value) ? 'todos' : estatus.value })
    if (turno === consulta) clientes.value = lista // al escribir rápido, solo cuenta la última búsqueda
  } catch (e) { error.value = textoSeguro(e, tr('No se pudieron cargar los socios.'))}
  finally { cargando.value = false }
}
watch(busqueda, () => { if (temporizador) clearTimeout(temporizador); temporizador = setTimeout(cargar, 350) })
watch(estatus, cargar)
const route = useRoute()
onMounted(async () => {
  // Inicio puede abrir la lista ya filtrada (?estatus=activos).
  const q = String(route.query.estatus || '')
  if ((filtros.some((f) => f.k === q) || LOCALES.includes(q)) && q !== estatus.value) estatus.value = q
  else await cargar()
  const socio = Number(route.query.socio || 0)
  const tab = String(route.query.tab || '') as Pestana
  if (socio > 0) void abrir(socio, pestanas.some((p) => p.k === tab) ? tab : 'expediente')
})

const filtros: Array<{ k: string; l: string }> = [
  { k: 'todos', l: tr('Todos') }, { k: 'activos', l: tr('Con acceso') }, { k: 'pendientes', l: tr('Pendientes') }, { k: 'inactivos', l: tr('Inactivos') },
]
const ICON = {
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3',
  tarjetas: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  lista: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  pesa: 'M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16',
  ficha: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  enviar: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
}
// Vista elegida (tarjetas o lista): se recuerda en este dispositivo.
const vista = ref<'tarjetas' | 'lista'>(localStorage.getItem('coach_socios_vista') === 'lista' ? 'lista' : 'tarjetas')
// Notificaciones y otras pantallas enlazan a un socio con esta misma ruta ya abierta.
watch(() => route.query.socio, (id) => {
  const n = Number(id || 0)
  const tab = String(route.query.tab || '') as Pestana
  if (n > 0) void abrir(n, pestanas.some((p) => p.k === tab) ? tab : 'expediente')
})
watch(vista, (v) => localStorage.setItem('coach_socios_vista', v))
const diasAlerta = computed(() => coachSesion.prefs.dias_seguimiento || 10)
const tonoDias = (iso: string | null) => { const d = diasSinVenir(iso); return d === null ? '' : d >= diasAlerta.value * 2 ? 'off' : d >= diasAlerta.value ? 'pend' : 'ok' }
const diasParaVencer = (iso: string | null) => (iso ? Math.round((new Date(`${iso.slice(0, 10)}T12:00:00`).getTime() - Date.now()) / 86400000) : null)
const tonoVence = (iso: string | null) => { const d = diasParaVencer(iso); return d === null ? '' : d < 0 ? 'off' : d <= 7 ? 'pend' : '' }
const venceTexto = (iso: string | null) => {
  const d = diasParaVencer(iso)
  if (d === null) return { cifra: '—', texto: tr('Sin vencimiento') }
  if (d < 0) return { cifra: fechaCorta(iso), texto: tr('Venció') }
  if (d === 0) return { cifra: tr('Hoy'), texto: tr('Vence') }
  return { cifra: d <= 30 ? tr('En {0}', plural(d, 'día')) : fechaCorta(iso), texto: tr('Vence') }
}
const sinPlan = computed(() => clientes.value.filter((c) => !c.plan_entrenamiento).length)
const diasSinVenir = (iso: string | null) => {
  if (!iso) return null
  const d = Math.floor((Date.now() - new Date(`${iso.slice(0, 10)}T12:00:00`).getTime()) / 86400000)
  return Number.isFinite(d) ? Math.max(0, d) : null
}

/* ---------- Socios en riesgo ---------- */
// Motivos reales: días sin venir ≥ umbral del coach, membresía por vencer (≤ 7 días) o vencida hace ≤ 30 días.
const motivosRiesgo = (c: ClienteFila): Array<{ t: string; tono: string }> => {
  const m: Array<{ t: string; tono: string }> = []
  const dias = diasSinVenir(c.ultima_asistencia)
  if (dias === null) m.push({ t: tr('Nunca ha venido'), tono: 'pend' })
  else if (dias >= diasAlerta.value) m.push({ t: tr('{0} sin venir', plural(dias, 'día')), tono: dias >= diasAlerta.value * 2 ? 'off' : 'pend' })
  const v = diasParaVencer(c.vencimiento)
  if (v !== null && v >= 0 && v <= 7) m.push({ t: v === 0 ? tr('Vence hoy') : tr('Vence en {0}', plural(v, 'día')), tono: 'pend' })
  else if (v !== null && v < 0 && v >= -30) m.push({ t: tr('Venció hace {0}', plural(-v, 'día')), tono: 'off' })
  return m
}
const enRiesgo = computed(() => clientes.value.filter((c) => motivosRiesgo(c).length))
const ausentes = computed(() => clientes.value.filter((c) => (diasSinVenir(c.ultima_asistencia) ?? 0) >= diasAlerta.value))
const visibles = computed(() => (estatus.value === 'riesgo' ? enRiesgo.value : estatus.value === 'ausentes' ? ausentes.value
  : estatus.value === 'sinplan' ? clientes.value.filter((c) => !c.plan_entrenamiento) : clientes.value))
const resumen = computed(() => [
  { k: 'todos', n: clientes.value.length, l: tr('Socios'), tono: '', icono: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
  { k: 'riesgo', n: enRiesgo.value.length, l: tr('Necesitan atención'), tono: 'off', icono: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z' },
  { k: 'ausentes', n: ausentes.value.length, l: tr('{0} días o más sin venir', diasAlerta.value), tono: 'pend', icono: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3.3 2' },
  { k: 'sinplan', n: sinPlan.value, l: tr('Sin plan'), tono: 'acento', icono: ICON.pesa },
])
const vacio = computed(() => (!busqueda.value.trim() && estatus.value === 'riesgo' ? tr('Nadie necesita atención') : !busqueda.value.trim() && estatus.value === 'ausentes' ? tr('Todos han venido')
  : !busqueda.value.trim() && estatus.value === 'sinplan' ? tr('Todos tienen plan') : busqueda.value || estatus.value !== 'todos' ? tr('No hay socios con esos filtros') : tr('Aún no hay socios en esta sede')))
const visitaTexto = (iso: string | null) => { const d = diasSinVenir(iso); return d === null ? tr('Nunca ha venido') : d === 0 ? tr('Vino hoy') : d === 1 ? tr('Vino ayer') : tr('Hace {0} días', d) }

/* ---------- Reporte mensual PDF ---------- */
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const mesesReporte = computed(() => [0, 1].map((atras) => {
  const d = ahoraLocal(); d.setDate(1); d.setMonth(d.getMonth() - atras)
  return { k: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, l: `${MESES_L[d.getMonth()]} ${d.getFullYear()}` }
}))
const mesReporte = ref(mesesReporte.value[0]!.k)
const generando = ref(false)
const descargarReporte = async () => {
  if (!detalle.value || generando.value) return
  generando.value = true
  try {
    const { generarReporteMensual } = await import('./reporteMensual')
    const d = detalle.value
    await generarReporteMensual({
      gimnasio: coachSesion.gimnasio || 'SAHWA', entrenador: coachSesion.nombre,
      cliente: { nombre: d.cliente.nombre, membresia: d.cliente.membresia, vencimiento: d.cliente.vencimiento, estatus: d.cliente.estatus },
      asistencias: d.asistencias, medidas: d.medidas, records: d.records || [], logros: d.logros ?? null,
      plan: d.plan_actual ? { nombre: d.plan_actual.nombre, inicio: d.plan_actual.inicio } : null,
    }, mesReporte.value)
    emitirNotificacion(tr('Reporte descargado.'), 'success')
  } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudo generar el reporte.')), 'error') }
  finally { generando.value = false }
}

/* ---------- Panel de detalle ---------- */
const abierto = ref<number | null>(null)
const detalle = ref<Detalle | null>(null)
const cargandoDetalle = ref(false)
const errorDetalle = ref('')
type Pestana = 'expediente' | 'plan' | 'progreso' | 'metas' | 'actividad' | 'comidas' | 'asistencia' | 'notas'
const pestana = ref<Pestana>('expediente')
const pestanas: Array<{ k: Pestana; l: string }> = [
  { k: 'expediente', l: tr('Expediente') }, { k: 'plan', l: 'Plan' }, { k: 'progreso', l: tr('Progreso') }, { k: 'metas', l: tr('Metas') }, { k: 'actividad', l: tr('Su semana') }, { k: 'comidas', l: tr('Alimentación') }, { k: 'asistencia', l: tr('Asistencia') }, { k: 'notas', l: tr('Notas') },
]
const filaAbierta = computed(() => clientes.value.find((c) => c.id === abierto.value) || null)
const guardando = ref(false)

/* ---------- Herramientas sobre el socio abierto (o elegido desde la lista) ---------- */
type Herramienta = 'entrenar' | 'nutricion' | 'calculadora' | 'mensaje'
const herramienta = ref<Herramienta | null>(null)
const mensajeA = ref<{ id: number; nombre: string } | null>(null)
const ultimaMedida = (k: 'peso' | 'altura') => detalle.value?.medidas.find((m) => m[k] !== null)?.[k] ?? null
const alturaSocio = computed(() => alturaCm(ultimaMedida('altura')))
const nombreCorto = computed(() => detalle.value?.cliente.nombre.split(' ')[0] || tr('El socio'))
const planInicial = ref<PlanBorrador | null>(null)
const convertirSemana = (b: PlanBorrador) => { planInicial.value = b; pestana.value = 'plan' }
const versionPlan = ref(0)
const sesionLista = async () => { herramienta.value = null; versionPlan.value++; await cargarDetalle() }
const nutricionLista = async () => { herramienta.value = null; pestana.value = 'comidas'; await cargarDetalle() }
const herramientas = [
  { k: 'entrenar' as const, l: tr('Entrenar'), d: 'M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16' },
  { k: 'nutricion' as const, l: tr('Alimentación'), d: 'M3 2v7a3 3 0 0 0 6 0V2M6 2v20M21 15V2a5 5 0 0 0-5 5v6h5v9' },
  { k: 'calculadora' as const, l: tr('Calculadora'), d: 'M6 2h12a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM8 6h8v3H8zM8.500 13h.01M12 13h.01M15.500 13h.01M8.500 17h.01M12 17h.01M15.500 17h.01' },
  { k: 'mensaje' as const, l: tr('Mensaje'), d: 'M22 2 11 13M22 2l-7 20-4-9-9-4z' },
]

const abrir = async (id: number, tab: Pestana = 'expediente') => {
  abierto.value = id
  pestana.value = tab
  planInicial.value = null
  if (detalle.value?.cliente.id !== id) detalle.value = null
  await cargarDetalle()
}
const cerrar = () => { abierto.value = null; detalle.value = null; errorDetalle.value = '' }
const cargarDetalle = async () => {
  if (!abierto.value) return
  cargandoDetalle.value = true
  errorDetalle.value = ''
  try { detalle.value = await coachApi<Detalle>(`/clientes/${abierto.value}`) }
  catch (e) { errorDetalle.value = textoSeguro(e, tr('No se pudo cargar el socio.'))}
  finally { cargandoDetalle.value = false }
}
const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape' && abierto.value && !herramienta.value && !e.defaultPrevented) cerrar() }
onMounted(() => window.addEventListener('keydown', alTeclear))
onUnmounted(() => window.removeEventListener('keydown', alTeclear))

const nota = reactive({ texto: '', tipo: 'nota', visible_miembro: false })
const guardarNota = async () => {
  if (!abierto.value || guardando.value || nota.texto.trim().length < 2) return
  guardando.value = true
  errorDetalle.value = ''
  try {
    await coachApi(`/clientes/${abierto.value}/notas`, { method: 'POST', body: { ...nota, texto: nota.texto.trim() } })
    emitirNotificacion(nota.visible_miembro ? tr('Nota guardada y enviada al socio.') : tr('Nota guardada.'), 'success')
    Object.assign(nota, { texto: '', tipo: 'nota', visible_miembro: false })
    await cargarDetalle()
  } catch (e) { errorDetalle.value = textoSeguro(e, tr('No se pudo guardar la nota.'))}
  finally { guardando.value = false }
}
const notaAEliminar = ref<number | null>(null)
const eliminarNota = (id: number) => {
  if (guardando.value) return
  notaAEliminar.value = id
}
const confirmarEliminarNota = async () => {
  const id = notaAEliminar.value
  if (id === null || guardando.value) return
  guardando.value = true
  try {
    await coachApi(`/notas/${id}`, { method: 'DELETE' })
    notaAEliminar.value = null
    emitirNotificacion(tr('Nota eliminada.'), 'success')
    await cargarDetalle()
  } catch (e) {
    errorDetalle.value = textoSeguro(e, tr('No se pudo eliminar la nota.'))
    emitirNotificacion(errorDetalle.value, 'error')
  } finally {
    guardando.value = false
  }
}

const tiposNota: Record<string, string> = { nota: tr('Nota'), progreso: tr('Progreso'), rutina: tr('Rutina'), alimentacion: tr('Alimentación') }
const tiposComida: Record<string, string> = { desayuno: tr('Desayuno'), colacion: tr('Colación'), comida: tr('Comida'), cena: tr('Cena'), otro: tr('Otro') }
const comidasPorDia = computed(() => {
  const grupos: Record<string, Comida[]> = {}
  for (const c of detalle.value?.comidas || []) (grupos[c.fecha || ''] ||= []).push(c)
  return Object.entries(grupos)
})
// Últimos 60 días (más antiguo → hoy) para el mapa de asistencia.
const mapaAsistencia = computed(() => {
  const vino = new Set(detalle.value?.asistencias || [])
  return Array.from({ length: 60 }, (_, i) => {
    const fecha = new Date(Date.now() - (59 - i) * 86400000).toLocaleDateString('en-CA', { timeZone: zonaActual() })
    return { fecha, vino: vino.has(fecha) }
  })
})
const objetivos: Record<string, string> = { lose: tr('Bajar grasa'), maintain: tr('Mantener'), gain: tr('Ganar músculo') }
</script>

<template>
  <section>
    <FfEncabezado icono="usuarios" :ruta="tx('Tu sede / Personas', 'Your branch / People')" :titulo="tx('Mis', 'My')" :acento="tx('socios', 'members')" :detalle="tr('Quién viene, quién se está alejando y quién necesita un plan.')" />

    <div class="cl-resumen" role="group" :aria-label="tr('Resumen, toca para filtrar')">
      <button v-for="x in resumen" :key="x.k" type="button" :class="[x.tono, { on: estatus === x.k }]" :aria-pressed="estatus === x.k" @click="estatus = estatus === x.k ? 'todos' : x.k">
        <span><CoachIcono :d="x.icono" :tam="18" />{{ x.l }}</span><b>{{ cargando && !clientes.length ? '–' : x.n }}</b><i v-if="x.k !== 'todos'" aria-hidden="true"><u :style="{ transform: `scaleX(${clientes.length ? x.n / clientes.length : 0})` }"></u></i><small v-else>{{ tx('Toca una cifra para filtrar', 'Tap a number to filter') }}</small>
      </button>
    </div>

    <div class="c-toolbar cl-toolbar">
      <label class="c-search">
        <CoachIcono :d="ICON.buscar" :tam="18" />
        <input v-model="busqueda" class="c-input" type="search" :placeholder="tr('Buscar por nombre o correo')" :aria-label="tr('Buscar socio')" />
      </label>
      <FfSelector v-model="estatus" :opciones="[...filtros.map((f) => ({ valor: f.k, texto: f.l })), { valor: 'riesgo', texto: tr('Necesitan atención') }, { valor: 'ausentes', texto: tr('Sin venir') }, { valor: 'sinplan', texto: tr('Sin plan') }]" :etiqueta="tr('Filtrar por estatus')" />
      <div class="cl-vista" role="group" :aria-label="tr('Vista')">
        <button type="button" :class="{ on: vista === 'tarjetas' }" :aria-pressed="vista === 'tarjetas'" :aria-label="tr('Vista en tarjetas')" @click="vista = 'tarjetas'"><CoachIcono :d="ICON.tarjetas" :tam="18" /></button>
        <button type="button" :class="{ on: vista === 'lista' }" :aria-pressed="vista === 'lista'" :aria-label="tr('Vista en lista')" @click="vista = 'lista'"><CoachIcono :d="ICON.lista" :tam="18" /></button>
      </div>
    </div>
    <div v-if="error" class="c-error">{{ error }} <button type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>

    <div v-if="cargando" class="c-grid c-cards"><div v-for="n in 6" :key="n" class="c-skel" style="height: 196px;"></div></div>
    <div v-else-if="!visibles.length" class="c-card">
      <CoachVacio :ilustracion="LOCALES.includes(estatus) && !busqueda ? 'todo-bien' : 'socios'" :titulo="vacio"
        :texto="busqueda || estatus !== 'todos' ? tr('Prueba con otro nombre o estatus.') : tr('Cuando recepción inscriba socios en tu sede, aparecerán aquí.')"
        :accion="busqueda || estatus !== 'todos' ? tr('Quitar filtros') : undefined" @accion="busqueda = ''; estatus = 'todos'" />
    </div>

    <!-- Tarjetas -->
    <div v-else-if="vista === 'tarjetas'" class="c-grid c-cards c-escalonado">
      <article v-for="(c, i) in visibles" :key="c.id" class="c-card click cl-card" :style="{ '--i': i }" tabindex="0" role="button" :aria-label="tr('Expediente de {0}', c.nombre)"
        @click="abrir(c.id)" @keydown.enter.self="abrir(c.id)" @keydown.space.self.prevent="abrir(c.id)">
        <div class="cl-top">
          <span class="cl-ava" :class="tonoEstatus(c.estatus)"><img v-if="c.foto" :src="c.foto" alt="" loading="lazy" />{{ c.foto ? '' : iniciales(c.nombre) }}</span>
          <div class="grow">
            <strong>{{ c.nombre }}</strong>
            <small><i :class="tonoEstatus(c.estatus)">{{ tr(c.estatus) }}</i> · {{ c.plan || tr('Sin membresía') }}</small>
          </div>
        </div>
        <div v-if="estatus === 'riesgo'" class="cl-motivos">
          <span v-for="m in motivosRiesgo(c)" :key="m.t" class="c-tag" :class="m.tono">{{ m.t }}</span>
        </div>
        <dl class="cl-datos">
          <div><dt>{{ tr('Visita') }}</dt><dd :class="tonoDias(c.ultima_asistencia)">{{ visitaTexto(c.ultima_asistencia) }}</dd></div>
          <div><dt>{{ venceTexto(c.vencimiento).texto }}</dt><dd :class="tonoVence(c.vencimiento)">{{ venceTexto(c.vencimiento).cifra }}</dd></div>
          <div><dt>Plan</dt><dd :class="{ nada: !c.plan_entrenamiento }">{{ c.plan_entrenamiento || tr('Sin asignar') }}</dd></div>
          <div><dt>{{ tx('Peso', 'Weight') }}</dt><dd :class="{ nada: !c.peso }">{{ c.peso ? `${c.peso} kg · ${fechaCorta(c.peso_fecha)}` : tx('Sin registrar', 'Not recorded') }}</dd></div>
        </dl>
        <div class="cl-acc" @click.stop>
          <button type="button" class="c-btn sm" @click="abrir(c.id)">{{ tr('Ver ficha') }}</button>
          <button type="button" class="c-btn sm" :class="{ soft: !c.plan_entrenamiento }" @click="abrir(c.id, 'plan')">{{ c.plan_entrenamiento ? 'Plan' : tr('Asignar plan') }}</button>
          <button type="button" class="c-btn sm icon" :aria-label="tr('Enviar mensaje a {0}', c.nombre)" @click="mensajeA = c"><CoachIcono :d="ICON.enviar" :tam="18" /></button>
        </div>
      </article>
    </div>

    <!-- Lista -->
    <div v-else class="c-card cl-tabla-wrap">
      <table class="cl-tabla">
        <thead><tr><th scope="col">{{ tr('Socio') }}</th><th scope="col">{{ tr('Estatus') }}</th><th scope="col">{{ tr('Sin venir') }}</th><th scope="col">{{ tr('Vence') }}</th><th scope="col">Plan</th><th scope="col"><span class="sr-only">{{ tr('Acciones') }}</span></th></tr></thead>
        <tbody class="c-escalonado">
          <tr v-for="(c, i) in visibles" :key="c.id" :style="{ '--i': i }">
            <th scope="row">
              <button type="button" class="cl-fila-btn" @click="abrir(c.id)">
                <span class="cl-ava sm" :class="tonoEstatus(c.estatus)"><img v-if="c.foto" :src="c.foto" alt="" />{{ c.foto ? '' : iniciales(c.nombre) }}</span>
                <span class="cl-fila-txt"><strong>{{ c.nombre }}</strong><small>{{ c.plan || tr('Sin membresía') }}</small></span>
              </button>
            </th>
            <td><span class="c-tag" :class="tonoEstatus(c.estatus)"><span class="dot"></span>{{ tr(c.estatus) }}</span></td>
            <td :class="tonoDias(c.ultima_asistencia)" class="num">{{ diasSinVenir(c.ultima_asistencia) === null ? '—' : plural(diasSinVenir(c.ultima_asistencia)!, 'día') }}</td>
            <td :class="tonoVence(c.vencimiento)" class="num">{{ fechaCorta(c.vencimiento) }}</td>
            <td class="cl-td-plan">{{ c.plan_entrenamiento || '—' }}</td>
            <td class="cl-td-acc">
              <button type="button" class="c-btn sm icon" :aria-label="tr('Plan de {0}', c.nombre)" @click="abrir(c.id, 'plan')"><CoachIcono :d="ICON.pesa" :tam="16" /></button>
              <button type="button" class="c-btn sm icon" :aria-label="tr('Enviar mensaje a {0}', c.nombre)" @click="mensajeA = c"><CoachIcono :d="ICON.enviar" :tam="16" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Teleport to="body"><Transition name="c-ov">
      <div v-if="abierto" class="c-overlay coach" @click.self="cerrar">
        <aside class="c-drawer" role="dialog" aria-modal="true" :aria-label="detalle?.cliente.nombre || tr('Socio')">
          <div class="c-drawer-head">
            <span class="c-avatar lg"><img v-if="detalle?.cliente.foto" :src="detalle.cliente.foto" alt="" />{{ detalle?.cliente.foto ? '' : iniciales(detalle?.cliente.nombre || filaAbierta?.nombre || '') }}</span>
            <div style="min-width: 0;">
              <h2>{{ detalle?.cliente.nombre || filaAbierta?.nombre || tr('Cargando…') }}</h2>
              <small v-if="detalle" class="cl-meta">
                <span class="c-tag" :class="tonoEstatus(detalle.cliente.estatus)">{{ tr(detalle.cliente.estatus) }}</span>
                <template v-if="detalle.cliente.edad">{{ detalle.cliente.edad }} {{ tr('años') }}</template>
                <template v-if="detalle.cliente.vencimiento"> {{ tr('· Vence') }} {{ fechaCorta(detalle.cliente.vencimiento) }}</template>
              </small>
            </div>
            <button type="button" class="c-x" :aria-label="tr('Cerrar')" @click="cerrar">×</button>
          </div>

          <div v-if="errorDetalle" class="c-error">{{ errorDetalle }}</div>
          <div v-if="cargandoDetalle && !detalle" class="c-grid"><div class="c-skel" style="height: 90px;"></div><div class="c-skel" style="height: 260px;"></div></div>

          <template v-if="detalle">
            <div class="cl-herr" role="group" :aria-label="tr('Herramientas')">
              <button v-for="h in herramientas" :key="h.k" type="button" @click="h.k === 'mensaje' ? (mensajeA = detalle.cliente) : (herramienta = h.k)"><CoachIcono :d="h.d" :tam="22" /><span>{{ h.l }}</span></button>
            </div>
            <div class="cl-contact">
              <a v-if="detalle.cliente.celular" class="c-btn sm" :href="enlaceWhatsApp(detalle.cliente.celular)" target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a v-if="detalle.cliente.correo" class="c-btn sm" :href="`mailto:${detalle.cliente.correo}`">{{ tr('Correo') }}</a>
              <span class="cl-reporte">
                <FfSelector v-model="mesReporte" :opciones="mesesReporte.map((m) => ({ valor: m.k, texto: m.l }))" :etiqueta="tr('Mes del reporte')" />
                <button type="button" class="c-btn sm" :disabled="generando" @click="descargarReporte">{{ generando ? tr('Generando…') : tr('Reporte PDF') }}</button>
              </span>
            </div>

            <div class="c-tabs" role="tablist">
              <button v-for="p in pestanas" :key="p.k"
                type="button" role="tab" :class="{ on: pestana === p.k }" :aria-selected="pestana === p.k" @click="pestana = p.k">{{ p.l }}</button>
            </div>

            <!-- EXPEDIENTE -->
            <CoachExpediente v-if="pestana === 'expediente'" :datos="detalle" @ir="pestana = $event" @guardado="cargarDetalle" />

            <!-- METAS Y LOGROS -->
            <CoachMetas v-else-if="pestana === 'metas'" :cliente-id="detalle.cliente.id" :logros="detalle.logros"
              :ejercicios="[...new Set((detalle.records || []).map((r) => r.ejercicio))]"
              :peso-actual="detalle.medidas.find((m) => m.peso !== null)?.peso ?? null" @cambio="cargarDetalle" />

            <!-- PROGRESO -->
            <CoachProgreso v-else-if="pestana === 'progreso'" :cliente-id="detalle.cliente.id" :medidas="detalle.medidas" :records="detalle.records || []"
              :records-disponible="detalle.records_disponible !== false" @cambio="cargarDetalle" />

            <!-- PLAN -->
            <CoachPlanCliente v-else-if="pestana === 'plan'" :key="versionPlan" :cliente-id="detalle.cliente.id" :nombre="nombreCorto" :inicial="planInicial" @cambio="cargar" @entrenar="herramienta = 'entrenar'" />

            <!-- SU SEMANA Y SUS CLASES -->
            <CoachActividad v-else-if="pestana === 'actividad'" :key="detalle.cliente.id" :cliente-id="detalle.cliente.id" :nombre="nombreCorto" @convertir="convertirSemana" />

            <!-- NOTAS -->
            <div v-else-if="pestana === 'notas'" class="c-grid">
              <form class="c-card c-form" @submit.prevent="guardarNota">
                <div class="c-card-head">
                  <span class="c-ico"><svg class="i" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></span>
                  <div><h3>{{ tr('Nueva nota de seguimiento') }}</h3><small>{{ tr('Privada o visible para el socio') }}</small></div>
                </div>
                <div class="c-chips" role="group" :aria-label="tr('Tipo de nota')">
                  <button v-for="(l, k) in tiposNota" :key="k" type="button" class="c-chip" :class="{ on: nota.tipo === k }" :aria-pressed="nota.tipo === k" @click="nota.tipo = String(k)">{{ l }}</button>
                </div>
                <textarea v-model="nota.texto" class="c-textarea" maxlength="2000" :aria-label="tr('Texto de la nota')" :placeholder="tr('Ej. Aumentar carga en sentadilla a 60 kg la próxima semana.')" />
                <label class="c-switch"><input v-model="nota.visible_miembro" type="checkbox" data-fito-alias="visible para el socio|visible|avisarle|mostrarsela" /><i></i>{{ tr('Mostrarla al socio y avisarle en su app') }}</label>
                <div><button type="submit" class="c-btn primary" :disabled="guardando || nota.texto.trim().length < 2">{{ guardando ? tr('Guardando…') : tr('Guardar nota') }}</button></div>
              </form>
              <div class="c-card">
                <h3>{{ tr('Historial') }}</h3>
                <p v-if="!detalle.notas.length" class="c-empty">{{ tr('Sin notas todavía.') }}</p>
                <div v-for="n in detalle.notas" :key="n.id" class="c-row" style="align-items: flex-start;">
                  <div class="grow">
                    <small><span class="c-tag hl">{{ tiposNota[n.tipo] || n.tipo }}</span> {{ fechaCorta(n.fecha) }} · {{ n.autor || tr('Entrenador') }}<template v-if="n.visible_miembro"> · <span class="c-tag ok">{{ tr('Visible') }}</span></template></small>
                    <p class="cl-note">{{ n.texto }}</p>
                  </div>
                  <button v-if="n.propia" type="button" class="c-btn sm icon danger" :title="tr('Eliminar')" :disabled="guardando" @click="eliminarNota(n.id)"><svg class="i" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg></button>
                </div>
              </div>
            </div>

            <!-- ALIMENTACIÓN -->
            <div v-else-if="pestana === 'comidas'" class="c-grid">
              <div class="c-card">
                <div class="c-card-head">
                  <div><h3>{{ tr('Metas de alimentación') }}</h3><small>{{ tr('Son las mismas que ve en Nutrición, en su app') }}</small></div>
                  <button type="button" class="c-btn sm" :class="{ soft: !detalle.plan_nutricional }" @click="herramienta = 'nutricion'">{{ detalle.plan_nutricional ? tr('Ajustar') : tr('Definir metas') }}</button>
                </div>
                <dl v-if="detalle.plan_nutricional" class="cl-nutri">
                  <div><dt>{{ tr('Objetivo') }}</dt><dd>{{ objetivos[detalle.plan_nutricional.objetivo] || detalle.plan_nutricional.objetivo }}</dd></div>
                  <div><dt>{{ tr('Calorías al día') }}</dt><dd>{{ detalle.plan_nutricional.calorias_meta?.toLocaleString() ?? '—' }}</dd></div>
                  <div><dt>{{ tr('Comidas al día') }}</dt><dd>{{ detalle.plan_nutricional.comidas_por_dia }}</dd></div>
                  <div><dt>{{ tr('Agua') }}</dt><dd>{{ detalle.plan_nutricional.agua_litros ? `${detalle.plan_nutricional.agua_litros} L` : '—' }}</dd></div>
                </dl>
                <p v-else class="cl-nada">{{ tr('Aún no tiene metas. Defínelas con sus medidas y le llegarán a su app.') }}</p>
              </div>
              <div class="c-card">
                <h3>{{ tr('Lo que registró (últimos 14 días)') }}</h3>
                <p v-if="!comidasPorDia.length" class="c-empty">{{ tr('El socio aún no registra comidas en su app.') }}</p>
                <div v-for="[dia, lista] in comidasPorDia" :key="dia" class="cl-day">
                  <div class="cl-day-head">
                    <strong>{{ fechaCorta(dia) }}</strong>
                    <span class="c-tag">{{ lista.reduce((s, c) => s + (c.calorias || 0), 0) }} kcal</span>
                  </div>
                  <div v-for="c in lista" :key="c.id" class="c-row">
                    <span class="c-tag hl">{{ tiposComida[c.tipo] || c.tipo }}</span>
                    <div class="grow"><small style="color: var(--m-text);">{{ c.descripcion }}</small></div>
                    <small>{{ c.calorias ? `${c.calorias} kcal` : '' }}</small>
                  </div>
                </div>
              </div>
            </div>

            <!-- ASISTENCIA -->
            <div v-else class="c-card">
              <div class="c-card-head">
                <span class="c-ico ok"><svg class="i" viewBox="0 0 24 24"><path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg></span>
                <div><h3>{{ plural(detalle.asistencias.length, 'visita') }} {{ tr('en 60 días') }}</h3><small>{{ detalle.asistencias[0] ? tr('Última: {0}', fechaCorta(detalle.asistencias[0])) : tr('Sin asistencias') }}</small></div>
              </div>
              <div class="cl-heat">
                <span v-for="d in mapaAsistencia" :key="d.fecha" :class="{ on: d.vino }" :title="fechaCorta(d.fecha)"></span>
              </div>
              <p class="cl-heat-legend"><span>{{ tr('Hace 60 días') }}</span><span>{{ tr('Hoy') }}</span></p>
            </div>
          </template>
        </aside>
      </div>
    </Transition></Teleport>

    <template v-if="detalle && herramienta">
      <CoachEntrenar v-if="herramienta === 'entrenar'" :cliente-id="detalle.cliente.id" :nombre="detalle.cliente.nombre" :records="detalle.records || []"
        @cerrar="herramienta = null" @registrada="sesionLista" @asignar="herramienta = null; pestana = 'plan'" />
      <CoachNutricion v-else-if="herramienta === 'nutricion'" :cliente-id="detalle.cliente.id" :nombre="detalle.cliente.nombre" :plan="detalle.plan_nutricional" :peso="ultimaMedida('peso')" :altura="alturaSocio" :edad="detalle.cliente.edad"
        @cerrar="herramienta = null" @guardado="nutricionLista" />
      <CoachCalculadora v-else-if="herramienta === 'calculadora'" :nombre="detalle.cliente.nombre" :peso="ultimaMedida('peso')" :altura="alturaSocio" :edad="detalle.cliente.edad" :records="detalle.records || []" @cerrar="herramienta = null" />
    </template>
    <CoachMensaje v-if="mensajeA" :cliente-id="mensajeA.id" :nombre="mensajeA.nombre" @cerrar="mensajeA = null" />

    <FfDialogo
      v-if="notaAEliminar !== null"
      :titulo="tr('Eliminar nota')"
      ancho="sm"
      :ocupado="guardando"
      @cerrar="notaAEliminar = null"
    >
      <p style="margin: 0;">{{ tr('¿Eliminar esta nota? Esta acción no se puede deshacer.') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="notaAEliminar = null">{{ tr('Cancelar') }}</FfButton>
        <FfButton variante="peligro" :cargando="guardando" :texto-cargando="tr('Eliminando…')" @click="confirmarEliminarNota">{{ tr('Eliminar') }}</FfButton>
      </template>
    </FfDialogo>
  </section>
</template>

<style scoped>
/* Resumen: cada cifra filtra la lista */
.cl-resumen { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--c-gap); margin-bottom: var(--c-gap); }
.cl-resumen button { --tono: var(--c-titulo); display: grid; gap: 6px; padding: var(--c-sp-4) var(--c-sp-5); border: 1px solid var(--c-borde); border-radius: var(--c-r-lg); background: var(--c-s1); color: var(--c-texto-2); font: 500 var(--c-fs-sm)/1.35 var(--c-font-texto); text-align: left; cursor: pointer; }
.cl-resumen .off { --tono: var(--c-off); } .cl-resumen .pend { --tono: var(--c-pend); } .cl-resumen .acento { --tono: var(--c-acento); }
.cl-resumen b { color: var(--tono); font: 700 var(--c-fs-cifra)/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.cl-resumen button.on { border-color: var(--tono); background: var(--c-s2); }
.cl-resumen button:focus-visible, .cl-herr button:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.cl-toolbar .c-search { flex: 1 1 260px; }
.cl-vista { display: inline-flex; padding: 3px; border-radius: var(--c-r-sm); background: var(--c-s3); }
.cl-vista button { display: grid; place-items: center; width: 42px; height: 40px; border: 0; border-radius: 8px; background: transparent; color: var(--c-texto-3); cursor: pointer; }
.cl-vista button.on { background: var(--c-s1); color: var(--c-titulo); }
.cl-vista button:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 1px; }

.cl-resumen button { background: linear-gradient(160deg, color-mix(in srgb, var(--tono) 9%, transparent), transparent 62%) var(--c-s1); text-align: left; align-content: start; }
.cl-resumen span { display: flex; align-items: center; gap: 8px; }
.cl-resumen span :deep(svg) { color: var(--tono); }
.cl-resumen small { color: var(--c-texto-3); font-size: .78rem; }
.cl-resumen i { height: 6px; margin-top: 4px; overflow: hidden; border-radius: 9px; background: var(--c-borde); }
.cl-resumen u { display: block; height: 100%; border-radius: inherit; background: var(--tono); transform-origin: left; transition: transform .8s var(--c-ease); }

/* Tarjetas */
.c-cards { grid-template-columns: repeat(auto-fill, minmax(min(100%, 310px), 1fr)); }
.cl-card { display: flex; flex-direction: column; gap: var(--c-sp-4); outline: none; }
.cl-card:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.cl-top { display: flex; align-items: center; gap: var(--c-sp-4); }
.cl-top .grow { flex: 1; min-width: 0; display: grid; gap: 4px; }
.cl-top strong { color: var(--c-titulo); font-size: 1.1rem; line-height: 1.25; overflow-wrap: anywhere; }
.cl-top small { color: var(--c-texto-2); font-size: var(--c-fs-sm); line-height: 1.35; overflow-wrap: anywhere; }
.cl-top i { font-style: normal; font-weight: 600; }
.cl-top i.ok { color: var(--c-ok); } .cl-top i.warn { color: var(--c-pend); } .cl-top i.off { color: var(--c-off); }
/* Avatar con anillo del estado: verde activo, amarillo pendiente o por vencer, rojo inactivo */
.cl-ava { --anillo: var(--c-neutro); display: grid; place-items: center; flex: none; width: 56px; height: 56px; border-radius: 50%; overflow: hidden; background: var(--c-s3); color: var(--c-titulo); font: 700 1.05rem/1 var(--c-font-titulo); box-shadow: 0 0 0 2px var(--c-s1), 0 0 0 4px var(--anillo); }
.cl-ava img { width: 100%; height: 100%; object-fit: cover; }
.cl-ava.ok { --anillo: var(--c-ok); } .cl-ava.warn { --anillo: var(--c-pend); } .cl-ava.off { --anillo: var(--c-off); }
.cl-ava.sm { width: 38px; height: 38px; font-size: .8rem; }
.cl-motivos { display: flex; flex-wrap: wrap; gap: 6px; }
.cl-datos { display: grid; margin: 0; }
.cl-datos > div { display: flex; align-items: baseline; justify-content: space-between; gap: var(--c-sp-4); padding: 9px 0; border-top: 1px solid var(--c-borde); font-size: var(--c-fs-sm); }
.cl-datos dt { flex: none; color: var(--c-texto-3); }
.cl-datos dd { margin: 0; color: var(--c-titulo); font-weight: 600; text-align: right; line-height: 1.35; overflow-wrap: anywhere; }
.cl-datos .pend, td.pend { color: var(--c-pend); }
.cl-datos .off, td.off { color: var(--c-off); }
.cl-datos .nada { color: var(--c-texto-3); font-weight: 400; }
.cl-acc { display: grid; grid-template-columns: 1fr 1fr auto; gap: var(--c-sp-2); margin-top: auto; }

/* Vista en lista */
.cl-tabla-wrap { padding: 0 !important; overflow-x: auto; }
.cl-tabla { width: 100%; border-collapse: collapse; font-size: var(--c-fs-sm); }
.cl-tabla th, .cl-tabla td { padding: var(--c-sp-3) var(--c-sp-4); border-top: 1px solid var(--c-borde); text-align: left; vertical-align: middle; }
.cl-tabla thead th { border-top: 0; color: var(--c-texto-2); font-weight: 600; white-space: nowrap; }
.cl-tabla tbody tr:hover { background: var(--c-s2); }
.cl-tabla .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.cl-fila-btn { display: flex; align-items: center; gap: var(--c-sp-3); min-width: 200px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.cl-fila-btn:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 4px; border-radius: 6px; }
.cl-fila-txt { display: grid; min-width: 0; }
.cl-fila-txt strong { color: var(--c-titulo); font-size: var(--c-fs-md); overflow-wrap: anywhere; }
.cl-fila-txt small { color: var(--c-texto-3); font-weight: 400; }
.cl-td-plan { max-width: 220px; color: var(--c-texto-2); }
.cl-td-acc { white-space: nowrap; text-align: right !important; }
.cl-td-acc .c-btn + .c-btn { margin-left: var(--c-sp-1); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* Ficha del socio */
.cl-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; font-size: var(--c-fs-sm); }
.cl-herr { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--c-sp-2); margin-bottom: var(--c-sp-3); }
.cl-herr button { display: grid; justify-items: center; gap: 8px; min-height: 84px; padding: var(--c-sp-3) 6px; border: 0; border-radius: var(--c-r-md); background: var(--c-s2); color: var(--c-acento); font: 600 var(--c-fs-sm)/1.2 var(--c-font-texto); cursor: pointer; align-content: center; transition: transform var(--c-dur-1); }
.cl-herr button:first-child { background: var(--c-accion); color: var(--c-on-accion); }
.cl-herr button:not(:first-child) span { color: var(--c-titulo); }
.cl-herr button:not(:first-child):hover { background: var(--c-s3); }
.cl-herr button:active { transform: scale(.97); }
.cl-contact { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-sp-2); margin-bottom: var(--c-sp-3); }
.cl-reporte { display: inline-flex; gap: var(--c-sp-2); margin-left: auto; align-items: center; }
.cl-reporte :deep(.ff-sel) { min-width: 180px; }
.cl-nota, .cl-note { margin: 6px 0 0; white-space: pre-wrap; color: var(--c-texto); line-height: 1.5; overflow-wrap: anywhere; }
.cl-nada { margin: 0; color: var(--c-texto-2); }
.cl-nutri { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--c-sp-4); margin: 0; }
.cl-nutri dt { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.cl-nutri dd { margin: 4px 0 0; color: var(--c-titulo); font-size: 1.1rem; font-weight: 650; }
.cl-day + .cl-day { margin-top: var(--c-sp-5); }
.cl-day-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
.cl-day-head strong { color: var(--c-titulo); }
.cl-heat { display: grid; grid-template-columns: repeat(15, 1fr); gap: 5px; }
.cl-heat span { aspect-ratio: 1; border-radius: 5px; background: var(--c-s3); }
.cl-heat span.on { background: var(--c-ok); }
.cl-heat-legend { display: flex; justify-content: space-between; margin: 8px 0 0; color: var(--c-texto-3); font-size: var(--c-fs-sm); }

@media (max-width: 900px) { .cl-resumen { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 760px) { .cl-tabla :is(th, td):is(:nth-child(4), :nth-child(5)) { display: none; } }
@media (max-width: 560px) {
  .cl-resumen button { padding: var(--c-sp-3) var(--c-sp-4); }
  .cl-toolbar .c-search { flex-basis: 100%; }
  .cl-tabla :is(th, td):nth-child(2) { display: none; }
  .cl-tabla th, .cl-tabla td { padding: var(--c-sp-3); }
  .cl-fila-btn { min-width: 0; }
  .cl-nutri { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cl-reporte { margin-left: 0; width: 100%; }
  .cl-reporte > * { flex: 1; }
}
@media (max-width: 400px) { .cl-herr button { font-size: .74rem; } .cl-heat { grid-template-columns: repeat(12, 1fr); } }
</style>
