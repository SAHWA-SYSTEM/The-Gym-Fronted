<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import { tr } from './coachTextos'
// Metas y logros del socio: metas con fecha y avance calculado en el servidor con datos reales
// (último peso, visitas del mes, mejor carga del ejercicio), rachas de asistencia e insignias obtenidas.
import { computed, reactive, ref } from 'vue'
import { textoSeguro } from '@/utils/erroresApi'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import CoachIcono from './CoachIcono.vue'
import { coachApi, fechaCorta, plural } from './coachApi'

export interface Meta {
  id: number; tipo: 'peso' | 'asistencia' | 'record' | 'otro'; titulo: string
  valor_inicial: number | null; valor_meta: number | null; ejercicio: string | null
  valor_actual: number | null; avance: number | null; fecha_limite: string | null; cumplida: boolean; cumplida_en: string | null
}
export interface Logros {
  disponible: boolean; metas: Meta[]
  rachas: { actual: number; mejor: number; visitas_mes: number; visitas_total: number }
  insignias: Array<{ clave: string; titulo: string; detalle: string }>
}

const props = defineProps<{ clienteId: number; logros: Logros | null | undefined; ejercicios: string[]; pesoActual: number | null }>()
const emit = defineEmits<{ (e: 'cambio'): void }>()

const TIPOS: Record<Meta['tipo'], { l: string; u: string }> = {
  peso: { l: tr('Peso'), u: 'kg' }, asistencia: { l: tr('Visitas en el mes'), u: 'visitas' }, record: { l: tr('Récord'), u: 'kg' }, otro: { l: tr('Otra'), u: '' },
}
const INSIGNIA_ICONO: Record<string, string> = {
  primera: 'M5 3v18M5 4h12l-2 4 2 4H5',
  cincuenta: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 12l3 3 5-6',
  racha7: 'M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-8z',
  semanas: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18M8 15h2M14 15h2',
  record: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  meta: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
}
const ICON = { mas: 'M12 5v14M5 12h14', borrar: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6', check: 'M5 12.5l4.5 4.5L19 7', fuego: INSIGNIA_ICONO.racha7! }

const activas = computed(() => (props.logros?.metas || []).filter((m) => !m.cumplida))
const cumplidas = computed(() => (props.logros?.metas || []).filter((m) => m.cumplida))
const num = (n: number | null) => (n === null ? '—' : Number.isInteger(n) ? String(n) : n.toFixed(1))
const diasRestantes = (iso: string | null) => (iso ? Math.round((new Date(`${iso}T12:00:00`).getTime() - Date.now()) / 86400000) : null)
const plazo = (m: Meta) => {
  const d = diasRestantes(m.fecha_limite)
  if (d === null) return { t: tr('Sin fecha límite'), tono: '' }
  if (d < 0) return { t: tr('Venció el {0}', fechaCorta(m.fecha_limite)), tono: 'off' }
  if (d === 0) return { t: tr('Vence hoy'), tono: 'pend' }
  return { t: tr('Faltan {0}', plural(d, 'día')), tono: d <= 7 ? 'pend' : '' }
}
const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })

/* ---------- Alta ---------- */
const abierto = ref(false)
const guardando = ref(false)
const error = ref('')
const form = reactive({ tipo: 'peso' as Meta['tipo'], titulo: '', valor_inicial: '', valor_meta: '', ejercicio: '', fecha_limite: '' })
const nueva = () => {
  Object.assign(form, { tipo: 'peso', titulo: '', valor_inicial: props.pesoActual === null ? '' : String(props.pesoActual), valor_meta: '', ejercicio: '', fecha_limite: '' })
  error.value = ''; abierto.value = true
}
const tituloSugerido = computed(() => {
  const v = String(form.valor_meta).trim() // un campo numérico entrega número, no texto
  if (form.tipo === 'peso' && v) return tr('Llegar a {0} kg', v)
  if (form.tipo === 'asistencia' && v) return tr('Venir {0} veces al mes', v)
  if (form.tipo === 'record' && v && form.ejercicio.trim()) return tr('{0} con {1} kg', form.ejercicio.trim(), v)
  return ''
})
const guardar = async () => {
  if (guardando.value) return
  const titulo = form.titulo.trim() || tituloSugerido.value
  if (titulo.length < 2) { error.value = tr('Escribe la meta.'); return }
  guardando.value = true; error.value = ''
  const n = (x: string | number) => (String(x).trim() === '' ? null : Number(x))
  try {
    await coachApi(`/clientes/${props.clienteId}/metas`, {
      method: 'POST',
      body: { tipo: form.tipo, titulo, valor_inicial: form.tipo === 'peso' ? n(form.valor_inicial) : null, valor_meta: form.tipo === 'otro' ? null : n(form.valor_meta),
        ejercicio: form.tipo === 'record' ? form.ejercicio.trim() || null : null, fecha_limite: form.fecha_limite || null },
    })
    abierto.value = false
    emitirNotificacion(tr('Meta creada.'), 'success')
    emit('cambio')
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo crear la meta.')) }
  finally { guardando.value = false }
}
const marcar = async (m: Meta, cumplida: boolean) => {
  try {
    await coachApi(`/metas/${m.id}`, { method: 'PATCH', body: { cumplida } })
    emitirNotificacion(cumplida ? tr('¡Meta cumplida!') : tr('Meta reabierta.'), 'success')
    emit('cambio')
  } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudo actualizar la meta.')), 'error') }
}
const aEliminar = ref<Meta | null>(null)
const eliminar = async () => {
  if (!aEliminar.value || guardando.value) return
  guardando.value = true
  try {
    await coachApi(`/metas/${aEliminar.value.id}`, { method: 'DELETE' })
    aEliminar.value = null
    emit('cambio')
  } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudo eliminar la meta.')), 'error') }
  finally { guardando.value = false }
}
</script>

<template>
  <div class="mt">
    <p v-if="logros && !logros.disponible" class="c-error">{{ tr('Las metas estarán disponibles pronto.') }}</p>

    <!-- Rachas -->
    <div class="mt-rachas">
      <div class="prota">
        <CoachIcono :d="ICON.fuego" :tam="22" caja />
        <span><b>{{ logros?.rachas.actual ?? 0 }}</b> {{ (logros?.rachas.actual ?? 0) === 1 ? tr('día') : tr('días') }} {{ tr('de racha') }}</span>
      </div>
      <div><b>{{ logros?.rachas.mejor ?? 0 }}</b><span>{{ tr('mejor racha') }}</span></div>
      <div><b>{{ logros?.rachas.visitas_mes ?? 0 }}</b><span>{{ tr('visitas este mes') }}</span></div>
      <div><b>{{ logros?.rachas.visitas_total ?? 0 }}</b><span>{{ tr('visitas en el año') }}</span></div>
    </div>

    <!-- Metas -->
    <section class="c-card mt-card">
      <div class="mt-head">
        <h3>{{ tr('Metas') }}</h3>
        <button type="button" class="c-btn sm primary" :disabled="logros?.disponible === false" @click="nueva"><CoachIcono :d="ICON.mas" :tam="16" />{{ tr('Nueva meta') }}</button>
      </div>
      <p v-if="!activas.length && !cumplidas.length" class="mt-nada">{{ tr('Sin metas todavía. Una meta con fecha ayuda a que el socio sepa hacia dónde va.') }}</p>
      <ul v-if="activas.length" class="mt-lista c-escalonado">
        <li v-for="(m, i) in activas" :key="m.id" class="mt-meta" :style="{ '--i': i }">
          <div class="mt-meta-top">
            <span class="c-tag hl">{{ TIPOS[m.tipo].l }}</span>
            <strong>{{ m.titulo }}</strong>
            <small :class="plazo(m).tono">{{ plazo(m).t }}</small>
          </div>
          <div v-if="m.avance !== null" class="mt-barra" role="progressbar" :aria-valuenow="m.avance" aria-valuemin="0" aria-valuemax="100" :aria-label="tr('Avance de {0}', m.titulo)">
            <span :style="{ transform: `scaleX(${m.avance / 100})` }"></span>
          </div>
          <div class="mt-meta-pie">
            <small v-if="m.tipo !== 'otro'">
              {{ tr('Actual:') }} <b>{{ m.valor_actual === null ? tr('sin datos') : `${num(m.valor_actual)} ${TIPOS[m.tipo].u}` }}</b> {{ tr('· Meta:') }} <b>{{ num(m.valor_meta) }} {{ TIPOS[m.tipo].u }}</b>
              <template v-if="m.avance !== null"> · {{ m.avance }}%</template>
            </small>
            <small v-else>{{ tr('Se marca a mano cuando la cumpla.') }}</small>
            <span class="mt-acc">
              <button type="button" class="c-btn sm" @click="marcar(m, true)"><CoachIcono :d="ICON.check" :tam="16" />{{ tr('Cumplida') }}</button>
              <button type="button" class="c-btn sm icon danger" :aria-label="tr('Eliminar meta {0}', m.titulo)" @click="aEliminar = m"><CoachIcono :d="ICON.borrar" :tam="16" /></button>
            </span>
          </div>
        </li>
      </ul>
      <details v-if="cumplidas.length" class="mt-hechas">
        <summary>{{ plural(cumplidas.length, 'meta cumplida', 'metas cumplidas') }}</summary>
        <ul>
          <li v-for="m in cumplidas" :key="m.id">
            <CoachIcono :d="ICON.check" :tam="16" /><span>{{ m.titulo }}</span><small>{{ fechaCorta(m.cumplida_en) }}</small>
            <button type="button" class="c-btn sm ghost" @click="marcar(m, false)">{{ tr('Reabrir') }}</button>
          </li>
        </ul>
      </details>
    </section>

    <!-- Insignias -->
    <section class="c-card mt-card">
      <h3>{{ tr('Logros') }}</h3>
      <p v-if="!logros?.insignias.length" class="mt-nada">{{ tr('Aún sin logros. Se desbloquean con su asistencia, sus récords y sus metas.') }}</p>
      <ul v-else class="mt-insignias c-escalonado">
        <li v-for="(x, i) in logros.insignias" :key="x.clave" :style="{ '--i': i }">
          <CoachIcono :d="INSIGNIA_ICONO[x.clave] || ICON.check" :tam="22" caja />
          <span><strong>{{ x.titulo }}</strong><small>{{ x.detalle }}</small></span>
        </li>
      </ul>
    </section>

    <FfDialogo v-if="abierto" :titulo="tr('Nueva meta')" ancho="md" :ocupado="guardando" @cerrar="abierto = false">
      <form id="mt-form" class="coach mt-form" @submit.prevent="guardar">
        <div class="c-chips mt-ancho" role="group" :aria-label="tr('Tipo de meta')">
          <button v-for="(t, k) in TIPOS" :key="k" type="button" class="c-chip" :class="{ on: form.tipo === k }" :aria-pressed="form.tipo === k" @click="form.tipo = k">{{ t.l }}</button>
        </div>
        <label v-if="form.tipo === 'record'" class="c-label mt-ancho">{{ tr('Ejercicio') }}
          <input v-model="form.ejercicio" class="c-input" list="mt-ejercicios" maxlength="120" :placeholder="tr('Ej. Sentadilla')" autocomplete="off" />
          <datalist id="mt-ejercicios"><option v-for="n in ejercicios" :key="n" :value="n" /></datalist>
        </label>
        <label v-if="form.tipo === 'peso'" class="c-label">{{ tr('Peso inicial (kg)') }}<input v-model="form.valor_inicial" class="c-input" type="number" step="0.1" min="0" inputmode="decimal" /></label>
        <label v-if="form.tipo !== 'otro'" class="c-label">{{ form.tipo === 'asistencia' ? tr('Visitas al mes') : tr('Meta (kg)') }}
          <input v-model="form.valor_meta" class="c-input" type="number" :step="form.tipo === 'asistencia' ? 1 : 0.5" min="0" inputmode="decimal" />
        </label>
        <label class="c-label">{{ tr('Fecha límite (opcional)') }}<input v-model="form.fecha_limite" class="c-input" type="date" :min="hoyIso" /></label>
        <label class="c-label mt-ancho">{{ tr('Descripción') }}
          <input v-model="form.titulo" class="c-input" maxlength="160" :placeholder="tituloSugerido || tr('Ej. Correr 5 km sin parar')" />
        </label>
        <p v-if="error" class="c-error mt-ancho">{{ error }}</p>
      </form>
      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="abierto = false">{{ tr('Cancelar') }}</FfButton>
        <FfButton variante="primario" type="submit" form="mt-form" :cargando="guardando">{{ tr('Crear meta') }}</FfButton>
      </template>
    </FfDialogo>

    <FfDialogo v-if="aEliminar" :titulo="tr('Eliminar meta')" ancho="sm" :ocupado="guardando" @cerrar="aEliminar = null">
      <p style="margin: 0;">{{ tr('¿Eliminar «') }}{{ aEliminar.titulo }}»?</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="aEliminar = null">{{ tr('Cancelar') }}</FfButton>
        <FfButton variante="peligro" :cargando="guardando" @click="eliminar">{{ tr('Eliminar') }}</FfButton>
      </template>
    </FfDialogo>
  </div>
</template>

<style scoped>
.mt { display: grid; gap: var(--c-sp-4); }
.mt-rachas { display: grid; grid-template-columns: 1.6fr repeat(3, minmax(0, 1fr)); gap: var(--c-sp-3); }
.mt-rachas > div { display: grid; gap: 2px; align-content: center; }
.mt-rachas b { font: 700 var(--c-fs-xl)/1 var(--c-font-titulo); color: var(--c-titulo); }
.mt-rachas span { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.mt-rachas .prota { display: flex; align-items: center; gap: var(--c-sp-3); --tint: var(--c-acento); }
.mt-rachas .prota b { font-size: var(--c-fs-cifra); color: var(--c-acento); margin-right: 4px; }
.mt-card { display: grid; gap: var(--c-sp-3); }
.mt-card h3 { margin: 0; }
.mt-head { display: flex; justify-content: space-between; align-items: center; gap: var(--c-sp-3); flex-wrap: wrap; }
.mt-nada { margin: 0; color: var(--c-texto-2); }
.mt-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--c-sp-3); }
.mt-meta { padding: var(--c-sp-4) 0; border-top: 1px solid var(--c-borde); display: grid; gap: var(--c-sp-3); }
.mt-meta-top { display: flex; align-items: center; gap: var(--c-sp-2); flex-wrap: wrap; }
.mt-meta-top strong { flex: 1; min-width: 10rem; overflow-wrap: anywhere; }
.mt-meta-top small { color: var(--c-texto-2); }
.mt-meta-top small.pend { color: var(--c-pend); } .mt-meta-top small.off { color: var(--c-off); }
.mt-barra { height: 8px; border-radius: 99px; background: var(--c-s3); overflow: hidden; }
.mt-barra span { display: block; height: 100%; background: var(--c-ok); transform-origin: left; transition: transform var(--c-dur-3) var(--c-ease); }
.mt-meta-pie { display: flex; justify-content: space-between; align-items: center; gap: var(--c-sp-3); flex-wrap: wrap; }
.mt-meta-pie small { color: var(--c-texto-2); }
.mt-meta-pie b { color: var(--c-texto); }
.mt-acc { display: flex; gap: var(--c-sp-2); }
.mt-hechas summary { cursor: pointer; color: var(--c-texto-2); font-weight: 600; }
.mt-hechas ul { list-style: none; margin: var(--c-sp-2) 0 0; padding: 0; display: grid; gap: 4px; }
.mt-hechas li { display: flex; align-items: center; gap: var(--c-sp-2); color: var(--c-ok); }
.mt-hechas li span { flex: 1; color: var(--c-texto); overflow-wrap: anywhere; }
.mt-hechas li small { color: var(--c-texto-2); }
.mt-insignias { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: var(--c-sp-3); }
.mt-insignias li { display: flex; align-items: center; gap: var(--c-sp-3); padding: var(--c-sp-2) 0; --tint: var(--c-pend); }
.mt-insignias span { display: grid; gap: 2px; min-width: 0; }
.mt-insignias small { color: var(--c-texto-2); }
.mt :deep(.c-ico-caja) { width: 40px; height: 40px; border-radius: 12px; }
.mt-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-3); }
.mt-form .c-input { width: 100%; }
.mt-ancho { grid-column: 1 / -1; }
@media (max-width: 640px) {
  .mt-rachas { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .mt-rachas .prota { grid-column: 1 / -1; }
  .mt-form { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) { .mt-barra span { transition: none; } }
</style>
