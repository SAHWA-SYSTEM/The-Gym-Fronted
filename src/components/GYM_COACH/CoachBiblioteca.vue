<script setup lang="ts">
import FfSelector from '@/components/ui/FfSelector.vue'
import { tr } from './coachTextos'
// Biblioteca de ejercicios: buscador, filtro por grupo muscular, ficha con instrucciones e imagen o video,
// y alta/edición (solo de los ejercicios propios). Los nombres alimentan el editor de rutinas.
import { computed, onMounted, reactive, ref } from 'vue'
import { textoSeguro } from '@/utils/erroresApi'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import CoachIcono from './CoachIcono.vue'
import CoachVacio from './CoachVacio.vue'
import CoachCatalogo, { type EjercicioElegido } from './CoachCatalogo.vue'
import { coachApi, plural, opcionesDe } from './coachApi'
import { EQUIPOS, GRUPOS, biblioteca, cargarBiblioteca, videoIncrustable, type EjercicioBiblioteca } from './bibliotecaEjercicios'

const error = ref('')
const busqueda = ref('')
const grupo = ref('')
onMounted(() => cargarBiblioteca(true).catch((e) => { error.value = textoSeguro(e, tr('No se pudo cargar la biblioteca.')) }))

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const filtrados = computed(() => {
  const q = sinAcentos(busqueda.value.trim())
  return biblioteca.lista.filter((e) => (!grupo.value || e.grupo === grupo.value) && (!q || sinAcentos(`${e.nombre} ${EQUIPOS[e.equipo || ''] || ''}`).includes(q)))
})
const conteo = computed(() => {
  const c: Record<string, number> = {}
  for (const e of biblioteca.lista) c[e.grupo] = (c[e.grupo] || 0) + 1
  return c
})

const ficha = ref<EjercicioBiblioteca | null>(null)
const video = computed(() => videoIncrustable(ficha.value?.video ?? null))

const vacio = () => ({ id: 0, nombre: '', grupo: 'pierna', equipo: '', instrucciones: '', imagen: '', video: '' })
const form = reactive(vacio())
const editando = ref(false)
const guardando = ref(false)
const errorForm = ref('')
const nuevo = () => { Object.assign(form, vacio()); errorForm.value = ''; editando.value = true }
const editar = (e: EjercicioBiblioteca) => {
  Object.assign(form, { id: e.id, nombre: e.nombre, grupo: e.grupo, equipo: e.equipo || '', instrucciones: e.instrucciones || '', imagen: e.imagen || '', video: e.video || '' })
  ficha.value = null; errorForm.value = ''; editando.value = true
}
const guardar = async () => {
  if (guardando.value) return
  if (form.nombre.trim().length < 2) { errorForm.value = tr('Escribe el nombre del ejercicio.'); return }
  guardando.value = true
  errorForm.value = ''
  const cuerpo = { nombre: form.nombre.trim(), grupo: form.grupo, equipo: form.equipo || null, instrucciones: form.instrucciones.trim() || null, imagen: form.imagen.trim() || null, video: form.video.trim() || null }
  try {
    await coachApi(form.id ? `/ejercicios/${form.id}` : '/ejercicios', { method: form.id ? 'PUT' : 'POST', body: cuerpo })
    emitirNotificacion(form.id ? tr('Ejercicio actualizado.') : tr('Ejercicio agregado a la biblioteca.'), 'success')
    editando.value = false
    await cargarBiblioteca(true)
  } catch (e) { errorForm.value = textoSeguro(e, tr('No se pudo guardar el ejercicio.')) }
  finally { guardando.value = false }
}
// Alta desde el catálogo ilustrado: llegan con imagen e instrucciones; los que ya están no se repiten.
const catalogo = ref(false)
const agregarElegidos = async (items: EjercicioElegido[]) => {
  if (guardando.value) return
  guardando.value = true
  const yaEstan = new Set(biblioteca.lista.map((e) => sinAcentos(e.nombre)))
  const nuevos = items.filter((x) => !yaEstan.has(sinAcentos(x.nombre)))
  let hechos = 0, fallo = ''
  for (const x of nuevos) {
    try { await coachApi('/ejercicios', { method: 'POST', body: { nombre: x.nombre.slice(0, 120), grupo: x.grupo, equipo: x.equipo || null, instrucciones: x.instrucciones.slice(0, 3000) || null, imagen: x.imagen || null, video: null } }); hechos++ }
    catch (e) { fallo = textoSeguro(e, tr('No se pudieron agregar todos.')); break }
  }
  await cargarBiblioteca(true).catch(() => {})
  guardando.value = false
  catalogo.value = false
  if (fallo) emitirNotificacion(fallo, 'error')
  else emitirNotificacion(hechos ? `${plural(hechos, 'ejercicio agregado', 'ejercicios agregados')}.` : tr('Esos ejercicios ya estaban en la biblioteca.'), hechos ? 'success' : 'info')
}
const aEliminar = ref<EjercicioBiblioteca | null>(null)
const eliminar = async () => {
  if (!aEliminar.value || guardando.value) return
  guardando.value = true
  try {
    await coachApi(`/ejercicios/${aEliminar.value.id}`, { method: 'DELETE' })
    aEliminar.value = null; ficha.value = null
    emitirNotificacion(tr('Ejercicio eliminado.'), 'success')
    await cargarBiblioteca(true)
  } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudo eliminar.')), 'error') }
  finally { guardando.value = false }
}
const ICON = { buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3', mas: 'M12 5v14M5 12h14', video: 'M23 7l-7 5 7 5zM1 5h15v14H1z' }
</script>

<template>
  <div class="bl">
    <div class="c-toolbar bl-toolbar">
      <label class="c-search">
        <CoachIcono :d="ICON.buscar" :tam="18" />
        <input v-model="busqueda" class="c-input" type="search" :placeholder="tr('Buscar ejercicio o equipo')" :aria-label="tr('Buscar ejercicio')" />
      </label>
      <button type="button" class="c-btn" :disabled="!biblioteca.disponible" @click="catalogo = true">{{ tr('Traer del catálogo') }}</button>
      <button type="button" class="c-btn primary" :disabled="!biblioteca.disponible" @click="nuevo"><CoachIcono :d="ICON.mas" :tam="18" />{{ tr('Agregar ejercicio') }}</button>
    </div>
    <div class="c-chips bl-grupos" role="group" :aria-label="tr('Grupo muscular')">
      <button type="button" class="c-chip" :class="{ on: !grupo }" :aria-pressed="!grupo" @click="grupo = ''">{{ tr('Todos') }} <small>{{ biblioteca.lista.length }}</small></button>
      <button v-for="(l, k) in GRUPOS" :key="k" type="button" class="c-chip" :class="{ on: grupo === k }" :aria-pressed="grupo === k" @click="grupo = grupo === k ? '' : String(k)">
        {{ l }} <small v-if="conteo[k]">{{ conteo[k] }}</small>
      </button>
    </div>

    <p v-if="!biblioteca.disponible" class="c-error">{{ tr('La biblioteca estará disponible cuando se actualice la base de datos del servidor.') }}</p>
    <div v-if="error" class="c-error">{{ error }}</div>

    <div v-if="biblioteca.cargando && !biblioteca.cargada" class="c-grid c-cards"><div v-for="n in 6" :key="n" class="c-skel" style="height: 120px;"></div></div>
    <div v-else-if="!filtrados.length" class="c-card">
      <CoachVacio ilustracion="rutina" :titulo="biblioteca.lista.length ? tr('Sin resultados') : tr('Tu biblioteca está vacía')"
        :texto="biblioteca.lista.length ? tr('Prueba con otro nombre o grupo.') : tr('Agrega los ejercicios que usas: aparecerán como sugerencia al armar rutinas.')"
        :accion="biblioteca.lista.length ? tr('Quitar filtros') : (biblioteca.disponible ? tr('Agregar ejercicio') : undefined)"
        @accion="biblioteca.lista.length ? ((busqueda = ''), (grupo = '')) : nuevo()" />
    </div>
    <div v-else class="bl-grid c-escalonado">
      <button v-for="(e, i) in filtrados" :key="e.id" type="button" class="bl-item" :style="{ '--i': i }" @click="ficha = e">
        <span class="bl-img" :class="{ vacia: !e.imagen }">
          <img v-if="e.imagen" :src="e.imagen" alt="" loading="lazy" referrerpolicy="no-referrer" />
          <span v-else>{{ (GRUPOS[e.grupo] || e.grupo).slice(0, 2) }}</span>
        </span>
        <span class="bl-txt">
          <strong>{{ e.nombre }}</strong>
          <small>{{ GRUPOS[e.grupo] || e.grupo }}<template v-if="e.equipo"> · {{ EQUIPOS[e.equipo] || e.equipo }}</template></small>
        </span>
        <CoachIcono v-if="e.video" :d="ICON.video" :tam="16" class="bl-vid" />
      </button>
    </div>

    <CoachCatalogo v-if="catalogo" :titulo="tr('Traer del catálogo')" :accion="tr('Agregar a la biblioteca')" solo-catalogo :ocupado="guardando" @cerrar="catalogo = false" @elegir="agregarElegidos" />

    <!-- Ficha -->
    <FfDialogo v-if="ficha" :titulo="ficha.nombre" ancho="md" @cerrar="ficha = null">
      <div class="coach bl-ficha">
        <div class="bl-tags">
          <span class="c-tag hl">{{ GRUPOS[ficha.grupo] || ficha.grupo }}</span>
          <span v-if="ficha.equipo" class="c-tag">{{ EQUIPOS[ficha.equipo] || ficha.equipo }}</span>
          <small v-if="ficha.autor">{{ tr('Agregado por') }} {{ ficha.autor }}</small>
        </div>
        <div v-if="video" class="bl-video"><iframe :src="video" :title="`Video: ${ficha.nombre}`" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" /></div>
        <img v-else-if="ficha.imagen" class="bl-foto" :src="ficha.imagen" :alt="ficha.nombre" referrerpolicy="no-referrer" />
        <a v-if="ficha.video && !video" class="c-btn sm" :href="ficha.video" target="_blank" rel="noopener noreferrer">{{ tr('Abrir video') }}</a>
        <p v-if="ficha.instrucciones" class="bl-instr">{{ ficha.instrucciones }}</p>
        <p v-else class="bl-nada">{{ tr('Sin instrucciones todavía.') }}</p>
      </div>
      <template #pie>
        <FfButton v-if="ficha.propio" variante="peligro" @click="aEliminar = ficha">{{ tr('Eliminar') }}</FfButton>
        <FfButton v-if="ficha.propio" variante="secundario" @click="editar(ficha)">{{ tr('Editar') }}</FfButton>
        <FfButton variante="primario" @click="ficha = null">{{ tr('Cerrar') }}</FfButton>
      </template>
    </FfDialogo>

    <!-- Alta / edición -->
    <FfDialogo v-if="editando" :titulo="form.id ? tr('Editar ejercicio') : tr('Agregar ejercicio')" ancho="md" :ocupado="guardando" @cerrar="editando = false">
      <form id="bl-form" class="coach bl-form" @submit.prevent="guardar">
        <label class="c-label bl-ancho">{{ tr('Nombre') }}<input v-model="form.nombre" class="c-input" maxlength="120" :placeholder="tr('Ej. Remo con mancuerna')" /></label>
        <div class="c-label">{{ tr('Grupo muscular') }}
          <FfSelector v-model="form.grupo" :opciones="opcionesDe(GRUPOS)" :etiqueta="tr('Grupo muscular')" />
        </div>
        <div class="c-label">{{ tr('Equipo') }}
          <FfSelector v-model="form.equipo" :opciones="opcionesDe(EQUIPOS, tr('Sin especificar'))" :etiqueta="tr('Equipo')" />
        </div>
        <label class="c-label bl-ancho">{{ tr('Instrucciones') }}<textarea v-model="form.instrucciones" class="c-textarea" rows="4" maxlength="3000" :placeholder="tr('Postura, ejecución y errores comunes')" /></label>
        <label class="c-label bl-ancho">{{ tr('Imagen (enlace https, opcional)') }}<input v-model="form.imagen" class="c-input" type="url" maxlength="500" placeholder="https://…" /></label>
        <label class="c-label bl-ancho">{{ tr('Video (YouTube o Vimeo, opcional)') }}<input v-model="form.video" class="c-input" type="url" maxlength="500" placeholder="https://youtu.be/…" /></label>
        <p v-if="errorForm" class="c-error bl-ancho">{{ errorForm }}</p>
      </form>
      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="editando = false">{{ tr('Cancelar') }}</FfButton>
        <FfButton variante="primario" type="submit" form="bl-form" :cargando="guardando">{{ tr('Guardar') }}</FfButton>
      </template>
    </FfDialogo>

    <FfDialogo v-if="aEliminar" :titulo="tr('Eliminar ejercicio')" ancho="sm" :ocupado="guardando" @cerrar="aEliminar = null">
      <p style="margin: 0;">{{ tr('¿Eliminar «') }}{{ aEliminar.nombre }}{{ tr('» de la biblioteca? Las rutinas que ya lo usan no cambian.') }}</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="aEliminar = null">{{ tr('Cancelar') }}</FfButton>
        <FfButton variante="peligro" :cargando="guardando" @click="eliminar">{{ tr('Eliminar') }}</FfButton>
      </template>
    </FfDialogo>
  </div>
</template>

<style scoped>
.bl { display: grid; gap: var(--c-sp-4); }
.bl-toolbar { display: flex; gap: var(--c-sp-3); flex-wrap: wrap; align-items: center; }
.bl-toolbar .c-search { flex: 1; min-width: 220px; }
.bl-grupos small { opacity: .7; margin-left: 2px; }
.bl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: var(--c-sp-3); }
.bl-item { display: flex; align-items: center; gap: var(--c-sp-3); padding: var(--c-sp-3); border-radius: var(--c-r-md); border: 1px solid var(--c-borde); background: var(--c-s1); color: inherit; font: inherit; text-align: left; cursor: pointer; min-width: 0; transition: transform var(--c-dur-1) var(--c-ease), border-color var(--c-dur-1) var(--c-ease); }
.bl-item:hover { border-color: var(--c-acento); }
.bl-item:active { transform: scale(.99); }
.bl-item:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.bl-img { width: 76px; height: 76px; flex: none; border-radius: var(--c-r-sm); overflow: hidden; display: grid; place-items: center; background: var(--c-s3); }
.bl-img img { width: 100%; height: 100%; object-fit: cover; }
.bl-img.vacia span { font: 700 var(--c-fs-md)/1 var(--c-font-titulo); text-transform: uppercase; color: var(--c-acento); }
.bl-txt { flex: 1; min-width: 0; display: grid; gap: 2px; }
.bl-txt strong { overflow-wrap: anywhere; line-height: 1.25; }
.bl-txt small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.bl-vid { color: var(--c-texto-2); }
.bl-ficha { display: grid; gap: var(--c-sp-3); }
.bl-tags { display: flex; flex-wrap: wrap; gap: var(--c-sp-2); align-items: center; }
.bl-tags small { color: var(--c-texto-2); }
.bl-video { position: relative; aspect-ratio: 16 / 9; border-radius: var(--c-r-md); overflow: hidden; background: var(--c-s3); }
.bl-video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.bl-foto { width: 100%; max-height: 320px; object-fit: contain; border-radius: var(--c-r-md); background: var(--c-s3); }
.bl-instr { margin: 0; white-space: pre-line; overflow-wrap: anywhere; line-height: 1.55; }
.bl-nada { margin: 0; color: var(--c-texto-2); }
.bl-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-3); }
.bl-form .c-input, .bl-form .c-textarea { width: 100%; box-sizing: border-box; }
.bl-ancho { grid-column: 1 / -1; }
@media (max-width: 520px) { .bl-form { grid-template-columns: 1fr; } }
</style>
