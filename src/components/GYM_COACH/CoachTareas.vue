<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import FfSelector from '@/components/ui/FfSelector.vue'
// Tareas del entrenador: pendientes del día, atrasadas y próximas, con alta rápida y recordatorio por fecha.
// Son privadas de cada entrenador (el servidor filtra por ID_Personal).
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { tx } from '@/composables/useUiLang'
import { textoSeguro } from '@/utils/erroresApi'
import CoachIcono from './CoachIcono.vue'
import { coachApi, fechaCorta } from './coachApi'

interface Tarea { id: number; texto: string; fecha: string | null; hecha: boolean; cliente_id: number | null; socio: string | null }
const tareas = ref<Tarea[]>([])
const disponible = ref(true)
const cargando = ref(true)
const error = ref('')
const texto = ref('')
const cuando = ref<'hoy' | 'manana' | 'sin'>('hoy')
const guardando = ref(false)

const iso = (d: number) => new Date(Date.now() + d * 86400000).toLocaleDateString('en-CA', { timeZone: zonaActual() })
const hoy = iso(0)
const cargar = async () => {
  try {
    const d = await coachApi<{ disponible: boolean; tareas: Tarea[] }>('/tareas')
    tareas.value = d.tareas; disponible.value = d.disponible; error.value = ''
  } catch (e) { error.value = textoSeguro(e, tx('No se pudieron cargar tus tareas.', 'Your tasks could not be loaded.')) }
  finally { cargando.value = false }
}
onMounted(cargar)

const grupos = computed(() => {
  const pend = tareas.value.filter((t) => !t.hecha)
  return [
    { k: 'atrasadas', l: tx('Atrasadas', 'Overdue'), items: pend.filter((t) => t.fecha && t.fecha < hoy) },
    { k: 'hoy', l: tx('Hoy', 'Today'), items: pend.filter((t) => t.fecha === hoy) },
    { k: 'proximas', l: tx('Próximas', 'Upcoming'), items: pend.filter((t) => t.fecha && t.fecha > hoy) },
    { k: 'sin', l: tx('Sin fecha', 'No date'), items: pend.filter((t) => !t.fecha) },
  ].filter((g) => g.items.length)
})
const hechas = computed(() => tareas.value.filter((t) => t.hecha))
const pendientesHoy = computed(() => tareas.value.filter((t) => !t.hecha && t.fecha && t.fecha <= hoy).length)

const agregar = async () => {
  const t = texto.value.trim()
  if (t.length < 2 || guardando.value) return
  guardando.value = true
  try {
    await coachApi('/tareas', { method: 'POST', body: { texto: t, fecha: cuando.value === 'sin' ? null : iso(cuando.value === 'hoy' ? 0 : 1) } })
    texto.value = ''
    await cargar()
  } catch (e) { error.value = textoSeguro(e, tx('No se pudo guardar la tarea.', 'The task could not be saved.')) }
  finally { guardando.value = false }
}
const marcar = async (t: Tarea) => {
  const previo = t.hecha
  t.hecha = !previo // respuesta inmediata; se revierte si falla
  try { await coachApi(`/tareas/${t.id}`, { method: 'PATCH', body: { hecha: t.hecha } }) }
  catch (e) { t.hecha = previo; error.value = textoSeguro(e, tx('No se pudo actualizar la tarea.', 'The task could not be updated.')) }
}
const borrar = async (t: Tarea) => {
  try { await coachApi(`/tareas/${t.id}`, { method: 'DELETE' }); tareas.value = tareas.value.filter((x) => x.id !== t.id) }
  catch (e) { error.value = textoSeguro(e, tx('No se pudo eliminar la tarea.', 'The task could not be deleted.')) }
}
const ICON = { lista: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2', x: 'M18 6 6 18M6 6l12 12' }
</script>

<template>
  <section class="c-card tr" aria-labelledby="tr-t">
    <div class="tr-head">
      <CoachIcono :d="ICON.lista" :tam="18" caja />
      <div class="grow"><h2 id="tr-t">{{ tx('Tus pendientes', 'Your to-dos') }}</h2><small>{{ pendientesHoy ? `${pendientesHoy} ${tx('para hoy', 'for today')}` : tx('Nada urgente por hoy', 'Nothing urgent today') }}</small></div>
    </div>
    <p v-if="!disponible" class="tr-nada">{{ tx('Las tareas estarán disponibles cuando se actualice la base de datos del servidor.', 'Tasks will be available once the server database is updated.') }}</p>
    <template v-else>
      <form class="tr-form" @submit.prevent="agregar">
        <input v-model="texto" class="c-input" maxlength="240" :placeholder="tx('Ej. Revisar técnica de Laura', 'E.g. Review Laura’s technique')" :aria-label="tx('Nueva tarea', 'New task')" />
        <FfSelector v-model="cuando" :opciones="[{ valor: 'hoy', texto: tx('Hoy', 'Today') }, { valor: 'manana', texto: tx('Mañana', 'Tomorrow') }, { valor: 'sin', texto: tx('Sin fecha', 'No date') }]" :etiqueta="tx('Para cuándo', 'When')" />
        <button type="submit" class="c-btn primary" :disabled="guardando || texto.trim().length < 2">{{ tx('Agregar', 'Add') }}</button>
      </form>
      <p v-if="error" class="c-error">{{ error }}</p>
      <div v-if="cargando" class="c-skel" style="height: 80px;"></div>
      <p v-else-if="!grupos.length && !hechas.length" class="tr-nada">{{ tx('Sin pendientes. Anota aquí llamadas, revisiones o recordatorios.', 'No to-dos. Note calls, reviews or reminders here.') }}</p>
      <div v-for="g in grupos" :key="g.k" class="tr-grupo">
        <h3 :class="g.k">{{ g.l }}</h3>
        <ul>
          <li v-for="t in g.items" :key="t.id">
            <label class="tr-check"><input type="checkbox" :checked="t.hecha" :aria-label="t.texto" @change="marcar(t)" /><i></i></label>
            <div class="tr-txt">
              <span>{{ t.texto }}</span>
              <small v-if="t.cliente_id || (t.fecha && g.k !== 'hoy')">
                <RouterLink v-if="t.cliente_id" :to="{ name: 'GYM_COACH-clientes', query: { socio: t.cliente_id } }">{{ t.socio }}</RouterLink>
                <template v-if="t.fecha && g.k !== 'hoy'">{{ fechaCorta(t.fecha) }}</template>
              </small>
            </div>
            <button type="button" class="c-btn sm icon ghost" :aria-label="`${tx('Eliminar tarea', 'Delete task')} ${t.texto}`" @click="borrar(t)"><CoachIcono :d="ICON.x" :tam="14" /></button>
          </li>
        </ul>
      </div>
      <details v-if="hechas.length" class="tr-hechas">
        <summary>{{ tx('Hechas esta semana', 'Done this week') }}: {{ hechas.length }}</summary>
        <ul>
          <li v-for="t in hechas" :key="t.id">
            <label class="tr-check hecha"><input type="checkbox" :checked="true" @change="marcar(t)" /><i></i><span>{{ t.texto }}</span></label>
          </li>
        </ul>
      </details>
    </template>
  </section>
</template>

<style scoped>
.tr { display: grid; gap: var(--c-sp-3); }
.tr-head { display: flex; align-items: center; gap: var(--c-sp-3); }
.tr-head h2:not(#ff) { text-transform: none; letter-spacing: normal;  margin: 0; font: 600 1.25rem/1.25 var(--c-font-titulo); color: var(--c-titulo); }
.tr-head small { color: var(--c-texto-2); }
.tr :deep(.c-ico-caja) { width: 38px; height: 38px; border-radius: 50%; }
.tr-form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--c-sp-2); }
.tr-form > :first-child { grid-column: 1 / -1; }
.tr-form .c-input { width: 100%; }
.tr-nada { margin: 0; color: var(--c-texto-2); }
.tr-grupo h3:not(#ff) { font-family: var(--c-font-texto); text-transform: none; letter-spacing: normal;  margin: 0 0 4px; font-size: var(--c-fs-sm); font-weight: 600; color: var(--c-texto-2); }
.tr-grupo h3:not(#ff).atrasadas { color: var(--c-off); }
.tr-grupo h3:not(#ff).hoy { color: var(--c-acento); }
ul { list-style: none; margin: 0; padding: 0; display: grid; }
li { display: flex; align-items: center; gap: var(--c-sp-2); min-height: 48px; padding: 4px 0; border-bottom: 1px solid var(--c-borde); }
li:last-child { border-bottom: 0; }
.tr-check { position: relative; flex: none; display: flex; align-items: center; gap: var(--c-sp-3); min-width: 32px; min-height: 40px; cursor: pointer; }
.tr-txt { flex: 1; min-width: 0; display: grid; gap: 1px; overflow-wrap: anywhere; }
.tr-txt small { display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--c-texto-2); }
.tr-txt a { color: var(--c-acento); }
.tr-check input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.tr-check i { width: 20px; height: 20px; flex: none; border-radius: 6px; border: 2px solid var(--c-borde-fuerte); display: grid; place-items: center; transition: background-color var(--c-dur-1) var(--c-ease), border-color var(--c-dur-1) var(--c-ease); }
.tr-check input:checked + i { background: var(--c-ok); border-color: var(--c-ok); }
.tr-check input:checked + i::after { content: ''; width: 9px; height: 5px; border: solid var(--c-on-accion, #fff); border-width: 0 0 2px 2px; transform: translateY(-1px) rotate(-45deg); }
.tr-check input:focus-visible + i { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.tr-check span { overflow-wrap: anywhere; }
.tr-check.hecha span { text-decoration: line-through; color: var(--c-texto-2); }
.tr-hechas summary { cursor: pointer; color: var(--c-texto-2); font-size: var(--c-fs-sm); font-weight: 600; }
</style>
