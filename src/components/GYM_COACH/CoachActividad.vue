<script setup lang="ts">
import { tr } from './coachTextos'
// Lo que el socio hace por su cuenta en la app: la semana que armó en "Mis rutinas" y las clases que aparta.
import { computed, onMounted, ref } from 'vue'
import { textoSeguro } from '@/utils/erroresApi'
import CoachVacio from './CoachVacio.vue'
import { borradorVacio, coachApi, diaLargo, diaSemana, plural, type PlanBorrador } from './coachApi'

interface EjSemana { nombre: string; musculo: string | null; series: string | number | null; repeticiones: string | null; descanso: string | null }
interface Clase { id: number; fecha: string; nombre: string; inicio: string; fin: string; instructor: string; asistio: boolean }
const props = defineProps<{ clienteId: number; nombre: string }>()
const emit = defineEmits<{ convertir: [borrador: PlanBorrador] }>()

const datos = ref<{ hoy: string; proximas: Clase[]; pasadas: Clase[]; semana: Array<{ dia: string; ejercicios: EjSemana[] }> } | null>(null)
const error = ref('')
const cargar = async () => {
  error.value = ''
  try { datos.value = await coachApi(`/clientes/${props.clienteId}/actividad`) }
  catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar su actividad.')) }
}
onMounted(cargar)
const asistidas = computed(() => datos.value?.pasadas.filter((c) => c.asistio).length ?? 0)
const series = (v: string | number | null) => { const m = String(v ?? '').match(/\d+/g); return m ? Math.min(20, Number(m[m.length - 1])) : 3 }
const convertir = () => {
  if (!datos.value) return
  emit('convertir', {
    ...borradorVacio(), nombre: tr('Semana de {0}', props.nombre),
    bloques: datos.value.semana.map((d) => ({
      nombre: diaLargo(d.dia), dia: d.dia,
      ejercicios: d.ejercicios.slice(0, 20).map((e) => ({ nombre: e.nombre.slice(0, 80), series: series(e.series), repeticiones: e.repeticiones?.slice(0, 20) || null, carga: null, descanso: e.descanso?.slice(0, 20) || null, notas: null })),
    })),
  })
}
</script>

<template>
  <div class="ac">
    <div v-if="error" class="c-error">{{ error }} <button type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>
    <div v-else-if="!datos" class="c-skel" style="height: 260px"></div>
    <template v-else>
      <section class="c-card">
        <header class="ac-head">
          <div><h3>{{ tr('La semana que armó') }}</h3><small>{{ tr('Rutinas que') }} {{ nombre }} {{ tr('eligió en su app') }}</small></div>
          <button v-if="datos.semana.length" type="button" class="c-btn sm soft" @click="convertir">{{ tr('Convertir en plan') }}</button>
        </header>
        <CoachVacio v-if="!datos.semana.length" ilustracion="rutina" :titulo="tr('No ha armado su semana')" :texto="tr('Cuando elija ejercicios en Rutinas los verás aquí y podrás mejorarlos.')" />
        <div v-else class="ac-semana">
          <article v-for="d in datos.semana" :key="d.dia">
            <h4>{{ diaLargo(d.dia) }}<small>{{ plural(d.ejercicios.length, 'ejercicio') }}</small></h4>
            <ul><li v-for="(e, i) in d.ejercicios" :key="i"><span>{{ e.nombre }}</span><small>{{ [e.series, e.repeticiones].filter(Boolean).join(' × ') }}</small></li></ul>
          </article>
        </div>
      </section>

      <section class="c-card">
        <header class="ac-head"><div><h3>{{ tr('Clases apartadas') }}</h3><small>{{ datos.pasadas.length ? tr('Fue a {0} de {1} en los últimos 30 días', asistidas, datos.pasadas.length) : tr('Sin clases en los últimos 30 días') }}</small></div></header>
        <CoachVacio v-if="!datos.proximas.length && !datos.pasadas.length" ilustracion="calendario" :titulo="tr('No aparta clases')" :texto="tr('Invítalo a una clase de la semana desde la Agenda.')" :accion="tr('Ver la agenda')" :a="{ name: 'GYM_COACH-agenda' }" />
        <template v-else>
          <div v-for="c in datos.proximas" :key="c.id" class="c-row">
            <div class="grow"><strong>{{ c.nombre }}</strong><small>{{ diaSemana(c.fecha) }} · {{ c.inicio }}–{{ c.fin }}<template v-if="c.instructor"> · {{ c.instructor }}</template></small></div>
            <span class="c-tag hl">{{ c.fecha === datos.hoy ? tr('Hoy') : tr('Próxima') }}</span>
          </div>
          <div v-for="c in datos.pasadas" :key="c.id" class="c-row">
            <div class="grow"><strong>{{ c.nombre }}</strong><small>{{ diaSemana(c.fecha) }} · {{ c.inicio }}</small></div>
            <span class="c-tag" :class="c.asistio ? 'ok' : 'off'">{{ c.asistio ? tr('Asistió') : tr('Faltó') }}</span>
          </div>
        </template>
      </section>
    </template>
  </div>
</template>

<style scoped>
.ac { display: grid; gap: var(--c-sp-4); }
.ac-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: var(--c-sp-3); margin-bottom: var(--c-sp-4); }
.ac-head h3 { margin: 0; }
.ac-head small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.ac-semana { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); gap: var(--c-sp-5); }
.ac-semana h4 { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0 0 6px; padding-bottom: 8px; border-bottom: 2px solid var(--c-acento); color: var(--c-titulo); font: 600 1rem/1.2 var(--c-font-texto); letter-spacing: 0; text-transform: none; }
.ac-semana h4 small, .ac-semana li small { color: var(--c-texto-3); font-size: var(--c-fs-sm); font-weight: 400; white-space: nowrap; }
.ac-semana ul { margin: 0; padding: 0; list-style: none; }
.ac-semana li { display: flex; justify-content: space-between; gap: var(--c-sp-3); padding: 8px 0; color: var(--c-texto); font-size: var(--c-fs-sm); line-height: 1.35; overflow-wrap: anywhere; }
</style>
