<script setup lang="ts">
import FfSelector from '@/components/ui/FfSelector.vue'
import { tr } from './coachTextos'
// Catálogo ilustrado: los mismos ejercicios con imagen que ve el socio, más los del gimnasio.
// Se eligen varios a la vez; quien lo abre decide qué hacer con ellos (añadirlos al día o a la biblioteca).
import { computed, onMounted, ref, watch } from 'vue'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import { textoSeguro } from '@/utils/erroresApi'
import { cargarCatalogoEjercicios } from '@/utils/catalogoEjercicios'
import { ORIGEN_MEDIOS_PREDETERMINADO, urlMedio } from '@/utils/medios'
import { uiLang } from '@/composables/useUiLang'
import CoachIcono from './CoachIcono.vue'
import { EQUIPOS, GRUPOS, biblioteca, cargarBiblioteca } from './bibliotecaEjercicios'
import { plural, opcionesDe } from './coachApi'

export interface EjercicioElegido { nombre: string; grupo: string; equipo: string; instrucciones: string; imagen: string }
interface Item extends EjercicioElegido { id: string; miniatura: string; video: string; musculo: string; buscar: string }
const props = withDefaults(defineProps<{ titulo?: string; accion?: string; maximo?: number; soloCatalogo?: boolean; ocupado?: boolean }>(), { titulo: tr('Elegir ejercicios'), accion: tr('Agregar'), maximo: 20 })
const emit = defineEmits<{ cerrar: []; elegir: [items: EjercicioElegido[]] }>()

const GRUPO_DE: Record<string, string> = { chest: 'pecho', back: 'espalda', shoulders: 'hombro', neck: 'hombro', 'upper arms': 'brazo', 'lower arms': 'brazo', 'upper legs': 'pierna', 'lower legs': 'pierna', waist: 'core', cardio: 'cardio' }
const EQUIPO_DE: Record<string, string> = { 'body weight': 'peso_corporal', dumbbell: 'mancuerna', barbell: 'barra', 'ez barbell': 'barra', 'olympic barbell': 'barra', 'trap bar': 'barra', cable: 'polea', band: 'banda', 'resistance band': 'banda', kettlebell: 'kettlebell', 'leverage machine': 'maquina', 'smith machine': 'maquina', 'sled machine': 'maquina' }
// El catálogo trae los nombres en inglés: así se encuentran también escribiendo en español.
const SINONIMOS: Array<[RegExp, string]> = [
  [/\bsquat/, 'sentadilla'], [/bench press|chest press/, 'press banca pecho'], [/deadlift/, 'peso muerto'], [/\brow\b/, 'remo'], [/pull-?up|chin-?up/, 'dominada'], [/pulldown/, 'jalon'],
  [/push-?up/, 'lagartija flexion'], [/lunge/, 'zancada desplante'], [/curl/, 'curl'], [/triceps/, 'triceps'], [/biceps/, 'biceps'], [/calf/, 'pantorrilla talones'], [/plank/, 'plancha'],
  [/crunch|sit-?up/, 'abdominal'], [/shoulder press|military/, 'press militar hombro'], [/lateral raise/, 'elevacion lateral'], [/\braise/, 'elevacion'], [/\bfly/, 'apertura'], [/bridge|hip thrust/, 'puente gluteo'],
  [/leg press/, 'prensa pierna'], [/extension/, 'extension'], [/glute/, 'gluteo'], [/hamstring/, 'femoral isquiotibial'], [/\bdip/, 'fondos'], [/shrug/, 'encogimiento'], [/stretch/, 'estiramiento'], [/run/, 'correr'], [/jump/, 'salto'],
]
const limpiar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const catalogo = ref<Item[]>([])
const cargando = ref(true)
const error = ref('')
const origen = ref<'catalogo' | 'gimnasio'>('catalogo')
const busqueda = ref('')
const grupo = ref('')
const equipo = ref('')
const limite = ref(40)

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const lista = await cargarCatalogoEjercicios()
    catalogo.value = lista.map((x) => {
      const nombre = String(x.name || ''), en = nombre.toLowerCase(), objetivo = String(x.target || '')
      const g = objetivo === 'glutes' ? 'gluteo' : GRUPO_DE[String(x.body_part)] || 'cuerpo'
      const eq = EQUIPO_DE[String(x.equipment)] || 'otro'
      const inst = x.instructions as Record<string, string> | undefined
      return {
        id: `c${x.id}`, nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), grupo: g, equipo: eq, instrucciones: String(inst?.[uiLang.value] || inst?.es || inst?.en || ''),
        imagen: x.image ? `${ORIGEN_MEDIOS_PREDETERMINADO}/${String(x.image).replace(/^\//, '')}` : '', miniatura: urlMedio(x.image), video: urlMedio(x.gif_url), musculo: objetivo,
        buscar: limpiar(`${en} ${SINONIMOS.filter(([re]) => re.test(en)).map(([, s]) => s).join(' ')} ${GRUPOS[g]} ${EQUIPOS[eq]}`),
      }
    }).filter((x) => x.nombre)
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar el catálogo. Revisa tu conexión.')) }
  finally { cargando.value = false }
}
onMounted(() => { void cargar(); void cargarBiblioteca().catch(() => {}) })

const delGimnasio = computed<Item[]>(() => biblioteca.lista.map((e) => ({
  id: `g${e.id}`, nombre: e.nombre, grupo: e.grupo, equipo: e.equipo || '', instrucciones: e.instrucciones || '', imagen: e.imagen || '', miniatura: e.imagen || '', video: '', musculo: '',
  buscar: limpiar(`${e.nombre} ${GRUPOS[e.grupo] || ''} ${EQUIPOS[e.equipo || ''] || ''}`),
})))
const lista = computed(() => (origen.value === 'catalogo' ? catalogo.value : delGimnasio.value))
const filtrados = computed(() => {
  const palabras = limpiar(busqueda.value.trim()).split(/\s+/).filter(Boolean)
  return lista.value.filter((x) => (!grupo.value || x.grupo === grupo.value) && (!equipo.value || x.equipo === equipo.value) && palabras.every((p) => x.buscar.includes(p)))
})
watch([origen, busqueda, grupo, equipo], () => { limite.value = 40 })

const elegidos = ref<Item[]>([])
const esta = (x: Item) => elegidos.value.some((e) => e.id === x.id)
const lleno = computed(() => elegidos.value.length >= props.maximo)
const alternar = (x: Item) => {
  if (esta(x)) elegidos.value = elegidos.value.filter((e) => e.id !== x.id)
  else if (!lleno.value) elegidos.value.push(x)
}
const detalle = ref<Item | null>(null)
const confirmar = () => emit('elegir', elegidos.value.map(({ nombre, grupo: g, equipo: e, instrucciones, imagen }) => ({ nombre, grupo: g, equipo: e, instrucciones, imagen })))
</script>

<template>
  <FfDialogo :titulo="detalle ? detalle.nombre : titulo" :subtitulo="detalle ? `${GRUPOS[detalle.grupo] || ''} · ${EQUIPOS[detalle.equipo] || ''}` : ''" ancho="lg" :ocupado="ocupado" @cerrar="detalle ? (detalle = null) : emit('cerrar')">
    <div v-if="detalle" class="coach ct-det">
      <img v-if="detalle.video || detalle.miniatura" :src="detalle.video || detalle.miniatura" :alt="detalle.nombre" />
      <p>{{ detalle.instrucciones || tr('Sin instrucciones todavía.') }}</p>
    </div>
    <div v-show="!detalle" class="coach ct">
      <div v-if="!soloCatalogo" class="c-tabs" role="tablist" :aria-label="tr('De dónde')">
        <button type="button" role="tab" :class="{ on: origen === 'catalogo' }" :aria-selected="origen === 'catalogo'" @click="origen = 'catalogo'">{{ tr('Catálogo') }}</button>
        <button type="button" role="tab" :class="{ on: origen === 'gimnasio' }" :aria-selected="origen === 'gimnasio'" @click="origen = 'gimnasio'">{{ tr('Del gimnasio') }}</button>
      </div>
      <div class="ct-filtros">
        <label class="c-search"><CoachIcono d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3" :tam="18" /><input v-model="busqueda" class="c-input" type="search" :placeholder="tr('Buscar ejercicio')" :aria-label="tr('Buscar ejercicio')" /></label>
        <FfSelector v-model="grupo" :opciones="opcionesDe(GRUPOS, tr('Todo el cuerpo'))" :etiqueta="tr('Grupo muscular')" />
        <FfSelector v-model="equipo" :opciones="opcionesDe(EQUIPOS, tr('Todo el equipo'))" :etiqueta="tr('Equipo')" />
      </div>
      <div v-if="error && origen === 'catalogo'" class="c-error">{{ error }} <button type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>
      <div v-else-if="cargando && origen === 'catalogo'" class="ct-grid"><div v-for="n in 8" :key="n" class="c-skel" style="height: 190px"></div></div>
      <p v-else-if="!filtrados.length" class="c-empty">{{ lista.length ? tr('Ningún ejercicio coincide. Quita un filtro o prueba otra palabra.') : tr('El gimnasio aún no tiene ejercicios propios.') }}</p>
      <template v-else>
        <p class="ct-cuenta">{{ plural(filtrados.length, 'ejercicio') }}</p>
        <ul class="ct-grid">
          <li v-for="x in filtrados.slice(0, limite)" :key="x.id" :class="{ on: esta(x) }">
            <button type="button" class="ct-item" :aria-pressed="esta(x)" :disabled="lleno && !esta(x)" @click="alternar(x)">
              <span class="ct-img"><img v-if="x.miniatura" :src="x.miniatura" alt="" loading="lazy" referrerpolicy="no-referrer" /><CoachIcono v-else d="M6.5 6.5h11M6.5 17.5h11M3 9.5v5M21 9.5v5M6.5 4v16M17.5 4v16" :tam="28" />
                <i v-if="esta(x)"><CoachIcono d="M20 6 9 17l-5-5" :tam="18" /></i></span>
              <strong>{{ x.nombre }}</strong>
              <small>{{ GRUPOS[x.grupo] || x.grupo }}<template v-if="x.equipo"> · {{ EQUIPOS[x.equipo] || x.equipo }}</template></small>
            </button>
            <button type="button" class="ct-ver" :aria-label="tr('Cómo se hace {0}', x.nombre)" @click="detalle = x"><CoachIcono d="M12 16v-5M12 8h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20" :tam="18" /></button>
          </li>
        </ul>
        <button v-if="filtrados.length > limite" type="button" class="c-btn ct-mas" @click="limite += 40">{{ tr('Mostrar más') }}</button>
      </template>
    </div>
    <template #pie>
      <template v-if="detalle">
        <FfButton variante="secundario" @click="detalle = null">{{ tr('Volver') }}</FfButton>
        <FfButton :disabled="lleno && !esta(detalle)" @click="alternar(detalle); detalle = null">{{ esta(detalle) ? tr('Quitar') : tr('Elegir') }}</FfButton>
      </template>
      <template v-else>
        <FfButton variante="secundario" :disabled="ocupado" @click="emit('cerrar')">{{ tr('Cancelar') }}</FfButton>
        <FfButton :disabled="!elegidos.length" :cargando="ocupado" @click="confirmar">{{ accion }}<template v-if="elegidos.length"> ({{ elegidos.length }})</template></FfButton>
      </template>
    </template>
  </FfDialogo>
</template>

<style scoped>
.ct { display: grid; gap: var(--c-sp-4); }
.ct .c-tabs { margin: 0; }
.ct-filtros { display: grid; grid-template-columns: minmax(0, 1fr) 180px 180px; gap: var(--c-sp-3); }
.ct-cuenta { margin: 0; color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.ct-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--c-sp-4) var(--c-sp-3); margin: 0; padding: 0; list-style: none; }
.ct-grid li { position: relative; min-width: 0; }
.ct-item { display: grid; gap: 4px; align-content: start; width: 100%; padding: 0; border: 0; background: none; color: var(--c-texto); font: inherit; text-align: left; cursor: pointer; }
.ct-item:disabled { opacity: .45; cursor: default; }
.ct-item:focus-visible, .ct-ver:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 3px; border-radius: var(--c-r-md); }
.ct-img { position: relative; display: grid; place-items: center; aspect-ratio: 1; margin-bottom: 4px; overflow: hidden; border: 2px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s3); color: var(--c-texto-3); }
.ct-img img { width: 100%; height: 100%; object-fit: cover; }
.on .ct-img { border-color: var(--c-acento); }
.ct-img i { position: absolute; left: 8px; top: 8px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--c-acento); color: var(--c-fondo); }
.ct-item strong { color: var(--c-titulo); font-size: var(--c-fs-sm); line-height: 1.3; overflow-wrap: anywhere; }
.ct-item small { color: var(--c-texto-3); font-size: .78rem; line-height: 1.35; }
.ct-ver { position: absolute; right: 6px; top: 6px; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 50%; background: var(--c-s1); color: var(--c-titulo); cursor: pointer; }
.ct-mas { justify-self: center; }
.ct-det { display: grid; grid-template-columns: minmax(0, 300px) minmax(0, 1fr); gap: var(--c-sp-5); align-items: start; }
.ct-det img { width: 100%; border-radius: var(--c-r-md); background: var(--c-s3); }
.ct-det p { margin: 0; line-height: 1.65; white-space: pre-line; }
@media (max-width: 680px) {
  .ct-filtros { grid-template-columns: 1fr 1fr; }
  .ct-filtros .c-search { grid-column: 1 / -1; }
  .ct-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ct-det { grid-template-columns: minmax(0, 1fr); }
  .ct-det img { max-width: 320px; justify-self: center; }
}
</style>
