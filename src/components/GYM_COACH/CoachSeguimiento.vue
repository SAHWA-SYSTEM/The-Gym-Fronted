<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import { tr } from './coachTextos'
// Seguimiento de rutinas: por cada plan activo de la sede, qué días entrenó el socio (últimas 4 semanas),
// cumplimiento y aviso de abandono. Datos de Coach_Plan_Registros (sesiones marcadas por el socio).
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { textoSeguro } from '@/utils/erroresApi'
import CoachIcono from './CoachIcono.vue'
import CoachVacio from './CoachVacio.vue'
import { coachApi, fechaCorta, iniciales, plural } from './coachApi'

interface Fila {
  plan_id: number; plan: string; dias_por_semana: number; cliente_id: number; socio: string; foto: string | null; entrenador: string
  inicio: string | null; adherencia: number | null; sesiones_semana: number; ultima_sesion: string | null
  dias_sin_entrenar: number | null; dias_hechos: string[]; abandono: boolean
}
const filas = ref<Fila[]>([])
const umbral = ref(10)
const disponible = ref(true)
const cargando = ref(true)
const error = ref('')
const filtro = ref<'todos' | 'abandono' | 'bajo'>('todos')
const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const d = await coachApi<{ disponible: boolean; umbral_abandono: number; planes: Fila[] }>('/seguimiento')
    filas.value = d.planes; disponible.value = d.disponible; umbral.value = d.umbral_abandono
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar el seguimiento.')) }
  finally { cargando.value = false }
}
onMounted(cargar)

// 28 días (más antiguo → hoy) agrupados en 4 semanas para la tira de cumplimiento.
const dias28 = computed(() => Array.from({ length: 28 }, (_, i) => new Date(Date.now() - (27 - i) * 86400000).toLocaleDateString('en-CA', { timeZone: zonaActual() })))
const tono = (a: number | null) => (a === null ? '' : a >= 75 ? 'ok' : a >= 40 ? 'pend' : 'off')
const abandonos = computed(() => filas.value.filter((f) => f.abandono).length)
const bajos = computed(() => filas.value.filter((f) => !f.abandono && (f.adherencia ?? 0) < 40).length)
const promedio = computed(() => {
  const v = filas.value.map((f) => f.adherencia).filter((x): x is number => x !== null)
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null
})
const visibles = computed(() => filas.value.filter((f) => filtro.value === 'todos' || (filtro.value === 'abandono' ? f.abandono : !f.abandono && (f.adherencia ?? 0) < 40)))
const ultimaTexto = (f: Fila) => (f.ultima_sesion ? (f.dias_sin_entrenar === 0 ? tr('Entrenó hoy') : tr('Última sesión hace {0}', plural(f.dias_sin_entrenar ?? 0, 'día'))) : tr('Sin sesiones registradas'))
const ICON = { alerta: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', enviar: 'M22 2 11 13M22 2l-7 20-4-9-9-4z' }
</script>

<template>
  <div class="sg">
    <p v-if="!disponible" class="c-error">{{ tr('El seguimiento estará disponible cuando el servidor active las rutinas.') }}</p>
    <div v-if="error" class="c-error">{{ error }} <button type="button" class="c-btn sm" @click="cargar">{{ tr('Reintentar') }}</button></div>

    <div v-if="!cargando && filas.length" class="sg-resumen">
      <div><b>{{ filas.length }}</b><span>{{ filas.length === 1 ? tr('plan activo') : tr('planes activos') }}</span></div>
      <div :class="tono(promedio)"><b>{{ promedio === null ? '—' : `${promedio}%` }}</b><span>{{ tr('cumplimiento promedio (4 sem.)') }}</span></div>
      <div :class="{ off: abandonos }"><b>{{ abandonos }}</b><span>{{ umbral }}{{ tr('+ días sin entrenar') }}</span></div>
    </div>
    <div v-if="!cargando && filas.length" class="c-chips" role="group" :aria-label="tr('Filtrar')">
      <button type="button" class="c-chip" :class="{ on: filtro === 'todos' }" :aria-pressed="filtro === 'todos'" @click="filtro = 'todos'">{{ tr('Todos') }}</button>
      <button type="button" class="c-chip" :class="{ on: filtro === 'abandono' }" :aria-pressed="filtro === 'abandono'" @click="filtro = 'abandono'">{{ tr('Abandonando ·') }} {{ abandonos }}</button>
      <button type="button" class="c-chip" :class="{ on: filtro === 'bajo' }" :aria-pressed="filtro === 'bajo'" @click="filtro = 'bajo'">{{ tr('Menos de 40% ·') }} {{ bajos }}</button>
    </div>

    <div v-if="cargando" class="c-grid"><div v-for="n in 4" :key="n" class="c-skel" style="height: 104px;"></div></div>
    <div v-else-if="!visibles.length" class="c-card">
      <CoachVacio :ilustracion="filas.length ? 'todo-bien' : 'rutina'" :titulo="filas.length ? tr('Nadie en este filtro') : tr('Sin planes activos')"
        :texto="filas.length ? tr('Buen trabajo: nadie cumple esta condición.') : tr('Asigna una rutina a tus socios para seguir su cumplimiento aquí.')" />
    </div>
    <ul v-else class="sg-lista c-escalonado">
      <li v-for="(f, i) in visibles" :key="f.plan_id" class="c-card sg-fila" :class="{ alerta: f.abandono }" :style="{ '--i': i }">
        <div class="sg-quien">
          <span class="sg-ava"><img v-if="f.foto" :src="f.foto" alt="" />{{ f.foto ? '' : iniciales(f.socio) }}</span>
          <span class="sg-txt">
            <strong>{{ f.socio }}</strong>
            <small>{{ f.plan }} · {{ plural(f.dias_por_semana, 'día') }}{{ tr('/sem.') }}<template v-if="f.entrenador"> · {{ f.entrenador }}</template></small>
          </span>
        </div>
        <div class="sg-tira" role="img" :aria-label="tr('{0} en las últimas 4 semanas', plural(f.dias_hechos.length, 'sesión', 'sesiones'))">
          <span v-for="d in dias28" :key="d" :class="{ on: f.dias_hechos.includes(d), antes: f.inicio && d < f.inicio }" :title="fechaCorta(d)"></span>
        </div>
        <div class="sg-datos">
          <b :class="tono(f.adherencia)">{{ f.adherencia === null ? '—' : `${f.adherencia}%` }}</b>
          <small>{{ ultimaTexto(f) }}</small>
        </div>
        <div class="sg-acc">
          <span v-if="f.abandono" class="c-tag off"><CoachIcono :d="ICON.alerta" :tam="14" />{{ tr('Abandonando') }}</span>
          <RouterLink class="c-btn sm" :to="{ name: 'GYM_COACH-clientes', query: { socio: f.cliente_id, tab: 'plan' } }">{{ tr('Ver plan') }}</RouterLink>
          <RouterLink class="c-btn sm icon" :to="{ name: 'GYM_COACH-avisos', query: { socio: f.cliente_id } }" :aria-label="tr('Enviar mensaje a {0}', f.socio)"><CoachIcono :d="ICON.enviar" :tam="16" /></RouterLink>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.sg { display: grid; gap: var(--c-sp-4); }
.sg-resumen { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--c-sp-3); }
.sg-resumen > div { padding: var(--c-sp-4); border-radius: var(--c-r-md); background: var(--c-s1); border: 1px solid var(--c-borde); display: grid; gap: 2px; }
.sg-resumen b { font: 700 var(--c-fs-cifra)/1 var(--c-font-titulo); color: var(--c-titulo); }
.sg-resumen span { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.sg-resumen .ok b { color: var(--c-ok); } .sg-resumen .pend b { color: var(--c-pend); } .sg-resumen .off b { color: var(--c-off); }
.sg-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--c-sp-3); }
.sg-fila { display: grid; grid-template-columns: minmax(0, 1fr) minmax(220px, 1.1fr) 170px 250px; gap: var(--c-sp-4); align-items: center; }
.sg-fila.alerta { border-color: color-mix(in srgb, var(--c-off) 45%, var(--c-borde)); }
.sg-quien { display: flex; align-items: center; gap: var(--c-sp-3); min-width: 0; }
.sg-ava { width: 42px; height: 42px; flex: none; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: var(--c-s3); font-weight: 700; color: var(--c-acento); }
.sg-ava img { width: 100%; height: 100%; object-fit: cover; }
.sg-txt { min-width: 0; display: grid; gap: 2px; }
.sg-txt strong { overflow-wrap: anywhere; }
.sg-txt strong { color: var(--c-titulo); }
.sg-txt small { color: var(--c-texto-2); font-size: var(--c-fs-sm); line-height: 1.4; overflow-wrap: anywhere; }
.sg-tira { display: grid; grid-template-columns: repeat(28, 1fr); gap: 3px; }
.sg-tira span { height: 26px; border-radius: 3px; background: var(--c-s3); }
.sg-tira span:nth-child(7n) { margin-right: 4px; }
.sg-tira span.on { background: var(--c-ok); }
.sg-tira span.antes { opacity: .35; }
.sg-datos { display: grid; justify-items: end; gap: 2px; text-align: right; }
.sg-datos b { font: 700 var(--c-fs-xl)/1 var(--c-font-titulo); color: var(--c-titulo); }
.sg-datos b.ok { color: var(--c-ok); } .sg-datos b.pend { color: var(--c-pend); } .sg-datos b.off { color: var(--c-off); }
.sg-datos small { color: var(--c-texto-2); white-space: nowrap; }
.sg-acc { display: flex; gap: var(--c-sp-2); align-items: center; justify-content: flex-end; flex-wrap: wrap; }
.sg-acc .c-tag { display: inline-flex; align-items: center; gap: 4px; }
@media (max-width: 1100px) {
  .sg-fila { grid-template-columns: 1fr auto; }
  .sg-tira { grid-column: 1 / -1; grid-row: 2; }
  .sg-acc { grid-column: 1 / -1; justify-content: flex-start; }
}
@media (max-width: 560px) {
  .sg-fila { grid-template-columns: 1fr; gap: var(--c-sp-3); }
  .sg-datos { grid-row: auto; justify-items: start; text-align: left; display: flex; align-items: baseline; gap: var(--c-sp-2); flex-wrap: wrap; }
  .sg-datos small { white-space: normal; }
  .sg-resumen { grid-template-columns: 1fr 1fr; }
  .sg-resumen > div:last-child { grid-column: 1 / -1; }
  .sg-tira span { height: 18px; }
  .sg-tira { gap: 2px; }
  .sg-tira span:nth-child(7n) { margin-right: 2px; }
}
</style>
