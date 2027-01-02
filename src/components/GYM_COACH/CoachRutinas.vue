<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import FfEncabezado from '@/components/ui/FfEncabezado.vue'
import FfResumen, { type DatoResumen } from '@/components/ui/FfResumen.vue'
import { tx } from '@/composables/useUiLang'
import { tr } from './coachTextos'
import { textoSeguro } from '@/utils/erroresApi';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { emitirNotificacion } from '@/utils/notificacionesBus';
// Biblioteca de rutinas del entrenador: plantillas reutilizables que se asignan a uno o varios socios.
// Cada socio recibe su propia copia (editable sin tocar la plantilla) y la ve en su app en Entrenadores → Mi plan.
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
const route = useRoute()
const router = useRouter()
import CoachIcono from './CoachIcono.vue'
import CoachRutinaEditor from './CoachRutinaEditor.vue'
import CoachVacio from './CoachVacio.vue'
import { gruposDe } from './gruposMusculares'
import CoachPlanVista from './CoachPlanVista.vue'
import CoachSeguimiento from './CoachSeguimiento.vue'
import CoachBiblioteca from './CoachBiblioteca.vue'
import {
  NIVELES, borradorDesde, borradorVacio, coachApi, sociosDeSede, errorPlan, fechaCorta, iniciales, limpiarBorrador, plural, tonoEstatus,
  type Plan, type PlanBorrador,
} from './coachApi'

interface Socio { id: number; nombre: string; foto: string | null; estatus: string; plan_entrenamiento: string | null }

const plantillas = ref<Plan[]>([])
const disponible = ref(true)
const cargando = ref(true)
const error = ref('')
const busqueda = ref('')
// Sección visible (se refleja en ?ver= para poder enlazarla).
type Seccion = 'plantillas' | 'seguimiento' | 'biblioteca'
const SECCIONES: Array<{ k: Seccion; l: string }> = [{ k: 'plantillas', l: tr('Plantillas') }, { k: 'seguimiento', l: tr('Seguimiento') }, { k: 'biblioteca', l: tr('Ejercicios') }]
const seccion = ref<Seccion>(SECCIONES.some((x) => x.k === route.query.ver) ? (route.query.ver as Seccion) : 'plantillas')
const irA = (k: Seccion) => { seccion.value = k; void router.replace({ query: { ...route.query, ver: k === 'plantillas' ? undefined : k } }) }

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const d = await coachApi<{ disponible: boolean; plantillas: Plan[] }>('/plantillas')
    disponible.value = d.disponible
    plantillas.value = d.plantillas
  } catch (e) { error.value = textoSeguro(e, tr('No se pudieron cargar las rutinas.'))}
  finally { cargando.value = false }
}
onMounted(() => {
  void cargar()
  // Acción rápida de Inicio: abre el editor de una rutina nueva (?nueva=1).
  if (route.query.nueva === '1') nueva()
})

const filtradas = computed(() => {
  const t = busqueda.value.trim().toLowerCase()
  return t ? plantillas.value.filter((p) => `${p.nombre} ${p.objetivo || ''}`.toLowerCase().includes(t)) : plantillas.value
})
const DIAS_CORTOS = [['lunes', 'L'], ['martes', 'M'], ['miercoles', 'X'], ['jueves', 'J'], ['viernes', 'V'], ['sabado', 'S'], ['domingo', 'D']] as const
const diasDe = (p: Plan) => new Set(p.bloques.map((b) => b.dia).filter(Boolean))
const tonoNivel: Record<string, string> = { principiante: 'ok', intermedio: 'warn', avanzado: 'off' }
const totalAsignadas = computed(() => plantillas.value.reduce((s, p) => s + (p.asignada_a || 0), 0))

const cifras = computed<DatoResumen[]>(() => {
  const l = plantillas.value
  const usada = [...l].sort((a, b) => (b.asignada_a || 0) - (a.asignada_a || 0))[0]
  return [
    { etiqueta: tx('Rutinas guardadas', 'Saved routines'), valor: l.length, nota: tx('Listas para asignar', 'Ready to assign'), icono: 'M6 3h12v18l-6-4-6 4z' },
    { etiqueta: tx('Planes activos', 'Active plans'), valor: totalAsignadas.value, nota: tx('Socios que las siguen hoy', 'Members following them today'), tono: 'ok', icono: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11' },
    { etiqueta: tx('Ejercicios', 'Exercises'), valor: l.reduce((s, p) => s + (p.ejercicios || 0), 0), nota: tx('Sumando tus plantillas', 'Across your templates'), icono: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12' },
    { etiqueta: tx('La más usada', 'Most used'), valor: usada?.asignada_a ? plural(usada.asignada_a, 'socio') : '—', nota: usada?.asignada_a ? usada.nombre : tx('Aún no asignas ninguna', 'None assigned yet'), tono: 'acento', icono: 'M12 3l2.7 5.6 6.1.8-4.500 4.300 1.100 6.100L12 16.900 6.600 19.800l1.100-6.100L3.200 9.400l6.100-.8z' },
  ]
})

/* ---------- Plantillas de inicio rápido ---------- */
const ej = (nombre: string, series: number, repeticiones: string, descanso = '60 s') => ({ nombre, series, repeticiones, carga: null, descanso, notas: null })
const presets: Array<{ titulo: string; desc: string; crear: () => PlanBorrador }> = [
  {
    titulo: tr('Cuerpo completo · 3 días'), desc: tr('Ideal para principiantes'), crear: () => ({
      nombre: tr('Cuerpo completo · 3 días'), objetivo: tr('Acondicionamiento general'), nivel: 'principiante', descripcion: tr('Calienta 10 minutos antes de cada sesión. Prioriza la técnica sobre la carga.'), duracion_semanas: 6,
      bloques: [
        { nombre: 'Full body A', dia: 'lunes', ejercicios: [ej(tr('Sentadilla goblet'), 3, '12'), ej(tr('Press de pecho con mancuernas'), 3, '10-12'), ej(tr('Remo con mancuerna'), 3, '12'), ej(tr('Plancha'), 3, '30 s', '45 s')] },
        { nombre: 'Full body B', dia: 'miercoles', ejercicios: [ej(tr('Peso muerto rumano'), 3, '10-12'), ej(tr('Press militar sentado'), 3, '10'), ej(tr('Jalón al pecho'), 3, '12'), ej(tr('Puente de glúteo'), 3, '15')] },
        { nombre: 'Full body C', dia: 'viernes', ejercicios: [ej(tr('Zancadas'), 3, tr('10 por pierna')), ej(tr('Lagartijas'), 3, tr('Al fallo técnico')), ej(tr('Remo en polea baja'), 3, '12'), ej(tr('Crunch abdominal'), 3, '15')] },
      ],
    }),
  },
  {
    titulo: tr('Torso / Pierna · 4 días'), desc: tr('Hipertrofia intermedia'), crear: () => ({
      nombre: tr('Torso / Pierna · 4 días'), objetivo: tr('Ganar masa muscular'), nivel: 'intermedio', descripcion: tr('Sube la carga cuando completes todas las series en el rango alto de repeticiones.'), duracion_semanas: 8,
      bloques: [
        { nombre: tr('Torso fuerza'), dia: 'lunes', ejercicios: [ej(tr('Press banca'), 4, '6-8', '2 min'), ej(tr('Remo con barra'), 4, '6-8', '2 min'), ej(tr('Press militar'), 3, '8-10', '90 s'), ej(tr('Dominadas asistidas'), 3, '8-10', '90 s')] },
        { nombre: tr('Pierna fuerza'), dia: 'martes', ejercicios: [ej(tr('Sentadilla libre'), 4, '6-8', '2 min'), ej(tr('Peso muerto rumano'), 3, '8-10', '2 min'), ej(tr('Prensa'), 3, '10-12', '90 s'), ej(tr('Elevación de talones'), 4, '12-15')] },
        { nombre: tr('Torso volumen'), dia: 'jueves', ejercicios: [ej(tr('Press inclinado mancuernas'), 3, '10-12'), ej(tr('Jalón al pecho'), 3, '10-12'), ej(tr('Elevaciones laterales'), 3, '12-15'), ej(tr('Curl + extensión de tríceps'), 3, '12-15')] },
        { nombre: tr('Pierna volumen'), dia: 'viernes', ejercicios: [ej(tr('Sentadilla búlgara'), 3, tr('10 por pierna'), '90 s'), ej('Hip thrust', 3, '10-12', '90 s'), ej(tr('Curl femoral'), 3, '12-15'), ej(tr('Extensión de cuádriceps'), 3, '12-15')] },
      ],
    }),
  },
  {
    titulo: tr('Quema de grasa · 3 días'), desc: tr('Circuitos metabólicos'), crear: () => ({
      nombre: tr('Quema de grasa · 3 días'), objetivo: tr('Bajar grasa corporal'), nivel: 'intermedio', descripcion: tr('Circuitos: completa todos los ejercicios seguidos y descansa al final de cada vuelta.'), duracion_semanas: 6,
      bloques: [
        { nombre: tr('Circuito tren inferior'), dia: 'lunes', ejercicios: [ej(tr('Sentadilla con salto'), 4, '15', '30 s'), ej('Kettlebell swing', 4, '20', '30 s'), ej(tr('Zancadas alternas'), 4, '20', '30 s'), ej(tr('Bicicleta estática (sprint)'), 4, '40 s', '60 s')] },
        { nombre: tr('Circuito tren superior'), dia: 'miercoles', ejercicios: [ej('Burpees', 4, '12', '30 s'), ej(tr('Remo con banda'), 4, '15', '30 s'), ej(tr('Lagartijas'), 4, '12', '30 s'), ej('Battle ropes', 4, '30 s', '60 s')] },
        { nombre: 'Cardio + core', dia: 'viernes', ejercicios: [ej(tr('Caminadora inclinada'), 1, '20 min', '—'), ej('Mountain climbers', 3, '40 s', '30 s'), ej(tr('Plancha lateral'), 3, tr('30 s por lado'), '30 s'), ej('Dead bug', 3, '12', '30 s')] },
      ],
    }),
  },
]

/* ---------- Editor ---------- */
const editor = reactive<{ abierto: boolean; id: number | null; borrador: PlanBorrador }>({ abierto: false, id: null, borrador: borradorVacio() })
const guardando = ref(false)
const guardado = ref(false)
const errorEditor = ref('')
const nueva = (preset?: () => PlanBorrador) => { Object.assign(editor, { abierto: true, id: null, borrador: preset ? preset() : borradorVacio() }); errorEditor.value = '' }
// Copia editable: se guarda como una rutina nueva y la original no cambia.
const duplicar = (p: Plan) => { const b = borradorDesde(p); b.nombre = tr('{0} (copia)', b.nombre.slice(0, 110)); Object.assign(editor, { abierto: true, id: null, borrador: b }); errorEditor.value = '' }
const editar = (p: Plan) => { Object.assign(editor, { abierto: true, id: p.id, borrador: borradorDesde(p) }); errorEditor.value = '' }
const guardar = async () => {
  if (guardando.value) return
  const cuerpo = limpiarBorrador(editor.borrador)
  if (cuerpo.nombre.length < 3) { errorEditor.value = tr('Ponle un nombre de al menos 3 letras.'); return }
  if (cuerpo.bloques.some((b) => !b.ejercicios.length)) { errorEditor.value = tr('Cada día necesita al menos un ejercicio con nombre.'); return }
  guardando.value = true
  errorEditor.value = ''
  try {
    const r = await coachApi<{ message: string }>(editor.id ? `/plantillas/${editor.id}` : '/plantillas', { method: editor.id ? 'PUT' : 'POST', body: cuerpo })
    emitirNotificacion(r.message, 'success')
    // Confirmación animada en el botón y luego cierra.
    guardado.value = true
    await cargar()
    await new Promise((res) => setTimeout(res, 650))
    editor.abierto = false
    guardado.value = false
  } catch (e) { errorEditor.value = errorPlan(e, tr('No se pudo guardar la rutina.')) }
  finally { guardando.value = false }
}
const eliminando = ref(false)
const rutinaAEliminar = ref<Plan | null>(null)
const eliminar = (p: Plan) => {
  if (eliminando.value) return
  rutinaAEliminar.value = p
}
const confirmarEliminar = async () => {
  const p = rutinaAEliminar.value
  if (!p || eliminando.value) return
  eliminando.value = true
  try {
    const r = await coachApi<{ message: string }>(`/plantillas/${p.id}`, { method: 'DELETE' })
    rutinaAEliminar.value = null
    emitirNotificacion(r.message, 'success')
    await cargar()
  } catch (e) {
    error.value = textoSeguro(e, tr('No se pudo eliminar.'))
    emitirNotificacion(error.value, 'error')
  } finally {
    eliminando.value = false
  }
}

/* ---------- Vista previa ---------- */
const vista = ref<Plan | null>(null)

/* ---------- Asignar ---------- */
const asignar = reactive<{ plan: Plan | null; socios: Socio[]; elegidos: number[]; filtro: string; fecha: string; cargando: boolean; enviando: boolean; error: string }>({
  plan: null, socios: [], elegidos: [], filtro: '', fecha: '', cargando: false, enviando: false, error: '',
})
const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })
const abrirAsignar = async (p: Plan) => {
  Object.assign(asignar, { plan: p, elegidos: [], filtro: '', fecha: hoyIso, error: '', cargando: true })
  try { asignar.socios = await sociosDeSede<Socio>({ estatus: 'activos' }) }
  catch (e) { asignar.error = textoSeguro(e, tr('No se pudieron cargar los socios.'))}
  finally { asignar.cargando = false }
}
const sociosFiltrados = computed(() => {
  const t = asignar.filtro.trim().toLowerCase()
  return t ? asignar.socios.filter((s) => s.nombre.toLowerCase().includes(t)) : asignar.socios
})
const conPlan = computed(() => asignar.socios.filter((s) => asignar.elegidos.includes(s.id) && s.plan_entrenamiento).length)
const todosVisibles = computed(() => sociosFiltrados.value.length > 0 && sociosFiltrados.value.every((s) => asignar.elegidos.includes(s.id)))
const alternarTodos = () => {
  const ids = sociosFiltrados.value.map((s) => s.id)
  asignar.elegidos = todosVisibles.value ? asignar.elegidos.filter((id) => !ids.includes(id)) : [...new Set([...asignar.elegidos, ...ids])]
}
const confirmarAsignar = async () => {
  if (!asignar.plan || !asignar.elegidos.length || asignar.enviando) return
  asignar.enviando = true
  asignar.error = ''
  try {
    const r = await coachApi<{ message: string }>(`/plantillas/${asignar.plan.id}/asignar`, { method: 'POST', body: { clientes: asignar.elegidos, fecha_inicio: asignar.fecha || null } })
    emitirNotificacion(tr('{0} Les llegó un aviso en su app.', r.message), 'success')
    asignar.plan = null
    await cargar()
  } catch (e) { asignar.error = textoSeguro(e, tr('No se pudo asignar.'))}
  finally { asignar.enviando = false }
}

const alTeclear = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return
  if (asignar.plan && !asignar.enviando) asignar.plan = null
  else if (vista.value) vista.value = null
}
onMounted(() => window.addEventListener('keydown', alTeclear))
onUnmounted(() => window.removeEventListener('keydown', alTeclear))
</script>

<template>
  <section>
    <FfEncabezado icono="clases" :ruta="tx('Entrenamiento / Planes', 'Training / Plans')" :titulo="tx('Mis', 'My')" :acento="tx('rutinas', 'routines')" :detalle="tr('Arma plantillas reutilizables y asígnalas a uno o varios socios. Cada socio recibe su copia y la ve en su app.')">
      <FfButton :disabled="!disponible" @click="nueva()"><template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></template>{{ tr('Nueva rutina') }}</FfButton>
    </FfEncabezado>

    <div v-if="!disponible" class="c-error">{{ tr('Las rutinas se activarán cuando el servidor termine de actualizarse. Intenta más tarde.') }}</div>
    <div v-if="error" class="c-error">{{ error }} <button type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>

    <div class="c-tabs rt-tabs" role="tablist" :aria-label="tr('Secciones de rutinas')">
      <button v-for="s in SECCIONES" :key="s.k" type="button" role="tab" :class="{ on: seccion === s.k }" :aria-selected="seccion === s.k" @click="irA(s.k)">{{ s.l }}</button>
    </div>
    <CoachSeguimiento v-if="seccion === 'seguimiento'" />
    <CoachBiblioteca v-else-if="seccion === 'biblioteca'" />
    <template v-else>
    <FfResumen :datos="cifras" :cargando="cargando" />

    <!-- Inicio rápido -->
    <section class="rt-quick" aria-labelledby="rt-quick-t">
      <h2 id="rt-quick-t" class="rt-sec-t">{{ tr('Empieza con una base') }}</h2>
      <div class="rt-presets">
        <button v-for="p in presets" :key="p.titulo" type="button" class="rt-preset" :disabled="!disponible" @click="nueva(p.crear)">
          <span class="rt-preset-txt"><strong>{{ p.titulo }}</strong><small>{{ p.desc }}</small></span>
          <CoachIcono d="M5 12h14M13 6l6 6-6 6" :tam="18" />
        </button>
      </div>
    </section>

    <div class="rt-lista-head">
      <h2 class="rt-sec-t">{{ tr('Tus plantillas') }}</h2>
      <label class="c-search">
        <CoachIcono d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3" :tam="18" />
        <input v-model="busqueda" class="c-input" type="search" :placeholder="tr('Buscar por nombre u objetivo')" :aria-label="tr('Buscar rutina')" />
      </label>
    </div>

    <div v-if="cargando" class="c-grid c-cards"><div v-for="n in 3" :key="n" class="c-skel" style="height: 230px;"></div></div>
    <div v-else-if="!filtradas.length" class="c-card">
      <CoachVacio ilustracion="rutina" :titulo="plantillas.length ? tr('Sin resultados') : tr('Aún no tienes rutinas')"
        :texto="plantillas.length ? tr('Prueba con otro nombre.') : tr('Crea la primera desde cero o parte de una base.')"
        :accion="plantillas.length ? tr('Quitar búsqueda') : tr('Crear rutina')" @accion="plantillas.length ? (busqueda = '') : nueva()" />
    </div>
    <div v-else class="c-grid c-cards c-escalonado">
      <article v-for="(p, i) in filtradas" :key="p.id" class="c-card rt-card" :style="{ '--i': i }">
        <div class="rt-card-top">
          <span v-if="p.nivel" class="c-tag" :class="tonoNivel[p.nivel]">{{ NIVELES[p.nivel] }}</span>
          <span v-if="p.asignada_a" class="rt-asig"><b>{{ p.asignada_a }}</b> {{ p.asignada_a === 1 ? tr('socio') : tr('socios') }}</span>
        </div>
        <div>
          <h3>{{ p.nombre }}</h3>
          <small class="rt-obj">{{ p.objetivo || tr('Sin objetivo definido') }}</small>
        </div>
        <div class="rt-semana" role="img" :aria-label="tr('{0} por semana', plural(p.dias_por_semana, 'día'))">
          <span v-for="[k, l] in DIAS_CORTOS" :key="k" :class="{ on: diasDe(p).has(k) }">{{ l }}</span>
        </div>
        <dl class="rt-cifras">
          <div><dt>{{ tx('Días', 'Days') }}</dt><dd>{{ p.dias_por_semana }}</dd></div>
          <div><dt>{{ tx('Ejercicios', 'Exercises') }}</dt><dd>{{ p.ejercicios }}</dd></div>
          <div><dt>{{ tx('Semanas', 'Weeks') }}</dt><dd>{{ p.duracion_semanas || '—' }}</dd></div>
        </dl>
        <ul v-if="gruposDe(p.bloques).length" class="rt-grupos" :aria-label="tx('Músculos que trabaja', 'Muscles worked')">
          <li v-for="g in gruposDe(p.bloques)" :key="g">{{ g }}</li>
        </ul>
        <div class="rt-actions">
          <button type="button" class="c-btn primary" @click="abrirAsignar(p)">{{ tr('Asignar a socios') }}</button>
          <button type="button" class="c-btn sm" @click="vista = p">{{ tr('Ver') }}</button>
          <button type="button" class="c-btn sm" @click="editar(p)">{{ tr('Editar') }}</button>
          <button type="button" class="c-btn sm icon ghost" :aria-label="tr('Duplicar {0}', p.nombre)" :title="tr('Duplicar')" @click="duplicar(p)"><CoachIcono d="M9 9h12v12H9zM5 15V5a2 2 0 0 1 2-2h8" :tam="18" /></button>
          <button type="button" class="c-btn sm icon ghost danger" :aria-label="tr('Eliminar {0}', p.nombre)" :disabled="eliminando" @click="eliminar(p)"><CoachIcono d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" :tam="16" /></button>
        </div>
      </article>
    </div>

    </template>

    <!-- Editor por pasos -->
    <Teleport to="body"><Transition name="c-ov">
      <CoachRutinaEditor v-if="editor.abierto" v-model="editor.borrador" :editando="!!editor.id" :guardando="guardando" :guardado="guardado" :error="errorEditor"
        @cerrar="editor.abierto = false" @guardar="guardar" />
    </Transition></Teleport>

    <!-- Vista previa -->
    <Teleport to="body"><Transition name="c-ov">
      <div v-if="vista" class="c-modal-wrap coach" @click.self="vista = null">
        <div class="c-modal" role="dialog" aria-modal="true" :aria-label="vista.nombre">
          <div class="c-modal-head">
            <span class="c-ico"><svg class="i" viewBox="0 0 24 24"><path d="M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16" /></svg></span>
            <div><h2>{{ vista.nombre }}</h2><small>{{ tr('Así la verá el socio en su app.') }}</small></div>
            <button type="button" class="c-x" :aria-label="tr('Cerrar')" @click="vista = null">×</button>
          </div>
          <div class="c-modal-body"><CoachPlanVista :plan="vista" /></div>
          <div class="c-modal-foot">
            <button type="button" class="c-btn" @click="editar(vista); vista = null">{{ tr('Editar') }}</button>
            <button type="button" class="c-btn primary" @click="abrirAsignar(vista); vista = null">{{ tr('Asignar a socios') }}</button>
          </div>
        </div>
      </div>
    </Transition></Teleport>

    <!-- Asignar -->
    <Teleport to="body"><Transition name="c-ov">
      <div v-if="asignar.plan" class="c-modal-wrap coach" @click.self="!asignar.enviando && (asignar.plan = null)">
        <div class="c-modal sm" role="dialog" aria-modal="true" :aria-label="tr('Asignar rutina')">
          <div class="c-modal-head">
            <span class="c-ico ok"><svg class="i" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6" /></svg></span>
            <div><h2>{{ tr('Asignar rutina') }}</h2><small>{{ asignar.plan.nombre }}</small></div>
            <button type="button" class="c-x" :aria-label="tr('Cerrar')" :disabled="asignar.enviando" @click="asignar.plan = null">×</button>
          </div>
          <div class="c-modal-body">
            <div v-if="asignar.error" class="c-error">{{ asignar.error }}</div>
            <div class="c-form">
              <label class="c-label">{{ tr('Inicia el') }}
                <input v-model="asignar.fecha" class="c-input" type="date" />
              </label>
              <div class="c-form" data-fito="persona" :data-etiqueta="tr('Socios')">
              <div class="as-head">
                <label class="c-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
                  <input v-model="asignar.filtro" class="c-input" type="search" :placeholder="tr('Filtrar socios')" :aria-label="tr('Filtrar socios')" /></label>
                <button type="button" class="c-btn sm" :disabled="!sociosFiltrados.length" @click="alternarTodos">{{ todosVisibles ? tr('Quitar todos') : tr('Elegir todos') }}</button>
              </div>
              <p v-if="asignar.cargando" class="c-empty">{{ tr('Cargando socios…') }}</p>
              <div v-else class="as-list">
                <label v-for="s in sociosFiltrados" :key="s.id" class="as-item" :class="{ on: asignar.elegidos.includes(s.id) }">
                  <input v-model="asignar.elegidos" type="checkbox" :value="s.id" />
                  <span class="c-avatar sm"><img v-if="s.foto" :src="s.foto" alt="" />{{ s.foto ? '' : iniciales(s.nombre) }}</span>
                  <span class="grow"><strong>{{ s.nombre }}</strong><small>{{ s.plan_entrenamiento ? tr('Plan actual: {0}', s.plan_entrenamiento) : tr('Sin plan activo') }}</small></span>
                  <span class="c-tag" :class="tonoEstatus(s.estatus)">{{ tr(s.estatus) }}</span>
                </label>
                <p v-if="!sociosFiltrados.length" class="c-empty">{{ tr('No hay socios con acceso activo que coincidan.') }}</p>
              </div>
              </div>
              <p v-if="conPlan" class="as-warn">{{ conPlan === 1 ? tr('1 socio ya tiene') : tr('{0} socios ya tienen', conPlan) }} {{ tr('un plan activo: se marcará como finalizado y quedará en su historial.') }}</p>
            </div>
          </div>
          <div class="c-modal-foot">
            <button type="button" class="c-btn" :disabled="asignar.enviando" @click="asignar.plan = null">{{ tr('Cancelar') }}</button>
            <button type="button" class="c-btn primary" :disabled="!asignar.elegidos.length || asignar.enviando" @click="confirmarAsignar">
              <span v-if="asignar.enviando" class="c-spinner"></span>{{ tr('Asignar a') }} {{ plural(asignar.elegidos.length, 'socio') }}
            </button>
          </div>
        </div>
      </div>
    </Transition></Teleport>

    <FfDialogo
      v-if="rutinaAEliminar"
      :titulo="tr('Eliminar rutina')"
      :subtitulo="rutinaAEliminar.nombre"
      ancho="sm"
      :ocupado="eliminando"
      @cerrar="rutinaAEliminar = null"
    >
      <p style="margin: 0;">{{ tr('¿Eliminar la rutina «') }}{{ rutinaAEliminar.nombre }}{{ tr('»? Los planes que ya asignaste a tus socios no se borran.') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="eliminando" @click="rutinaAEliminar = null">{{ tr('Cancelar') }}</FfButton>
        <FfButton variante="peligro" :cargando="eliminando" :texto-cargando="tr('Eliminando…')" @click="confirmarEliminar">{{ tr('Eliminar') }}</FfButton>
      </template>
    </FfDialogo>
  </section>
</template>

<style scoped>
.rt-sec-t { margin: 0 0 var(--c-sp-3); color: var(--c-titulo); font: 600 1.3rem/1.25 var(--c-font-titulo); }
.rt-quick { margin-bottom: var(--c-sp-6); }
.rt-presets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: var(--c-gap); }
.rt-preset { display: flex; align-items: center; justify-content: space-between; gap: var(--c-sp-3); min-height: 78px; padding: var(--c-sp-4); border: 0; border-radius: var(--c-r-md); background: var(--c-s2); color: var(--c-acento); text-align: left; cursor: pointer; }
.rt-preset:hover:not(:disabled) { background: var(--c-s3); }
.rt-preset:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.rt-preset:disabled { opacity: .5; cursor: not-allowed; }
.rt-preset-txt { display: grid; gap: 3px; min-width: 0; }
.rt-preset strong { color: var(--c-titulo); font-size: var(--c-fs-md); }
.rt-preset small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.rt-lista-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--c-sp-3); margin-bottom: var(--c-sp-4); }
.rt-lista-head .rt-sec-t { margin: 0; }
.rt-lista-head .c-search { flex: 0 1 340px; }
.c-cards { grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); }
.rt-card { display: flex; flex-direction: column; gap: var(--c-sp-4); height: 100%; }
.rt-card-top { display: flex; align-items: center; justify-content: space-between; gap: var(--c-sp-2); min-height: 26px; }
.rt-asig { margin-left: auto; color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.rt-asig b { color: var(--c-ok); }
.rt-card h3 { margin: 0 0 4px !important; font-size: 1.3rem !important; overflow-wrap: anywhere; }
.rt-obj { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.rt-semana { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.rt-semana > span { display: grid; place-items: center; height: 34px; border-radius: var(--c-r-sm); background: var(--c-s3); color: var(--c-texto-3); font-size: .82rem; font-weight: 600; }
.rt-semana > span.on { background: var(--c-acento); color: var(--c-fondo); }
.rt-cifras { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border-radius: var(--c-r-md); background: var(--c-s2); }
.rt-cifras > div { min-width: 0; padding: 10px 6px; text-align: center; }
.rt-cifras > div + div { border-left: 1px solid var(--c-borde); }
.rt-cifras dt { color: var(--c-texto-2); font-size: .78rem; }
.rt-cifras dd { margin: 2px 0 0; color: var(--c-titulo); font: 600 1.35rem/1.1 var(--c-font-titulo); }
.rt-grupos { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
.rt-grupos li { padding: 4px 10px; border-radius: 999px; background: color-mix(in srgb, var(--c-acento) 13%, transparent); color: var(--c-texto-2); font-size: .8rem; line-height: 1.35; }
.rt-actions { display: grid; grid-template-columns: 1fr 1fr auto auto; gap: 8px; margin-top: auto; padding-top: var(--c-sp-1, 4px); }
.rt-actions .c-btn { min-width: 0; min-height: 42px; }
.rt-actions .c-btn.primary { grid-column: 1 / -1; min-height: 46px; }
.rt-actions .c-btn.icon { width: 42px; border-color: var(--c-borde-fuerte); }
@media (max-width: 560px) { .rt-lista-head .c-search { flex: 1 1 100%; } }
.as-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.as-head .c-search { min-width: 0; flex: 1 1 180px; }
.as-list { display: grid; gap: 6px; max-height: 340px; overflow-y: auto; padding: 2px; }
.as-item { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border: 1px solid var(--c-borde); border-radius: var(--c-r-md); cursor: pointer; transition: border-color .2s, background-color .2s; }
.as-item.on { border-color: var(--c-acento); background: var(--c-s3); }
.as-item input { width: 17px; height: 17px; accent-color: var(--c-acento); }
.as-item .grow { flex: 1; min-width: 0; display: grid; }
.as-item strong { color: var(--c-titulo); display: -webkit-box; overflow: hidden; line-height: 1.3; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
.as-item small { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.as-warn { margin: 0; padding: 10px 12px; border-radius: var(--c-r-md); background: color-mix(in srgb, var(--m-amber) 10%, transparent); color: var(--m-amber); font-size: .84rem; }
</style>
