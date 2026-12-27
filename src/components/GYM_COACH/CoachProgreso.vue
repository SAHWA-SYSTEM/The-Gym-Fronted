<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import FfSelector from '@/components/ui/FfSelector.vue'
import { tr } from './coachTextos'
// Progreso del socio (panel del entrenador): gráfica por medida, comparación entre dos fechas,
// captura de medición y récords por ejercicio. Solo datos reales: sin datos, estado vacío.
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { textoSeguro } from '@/utils/erroresApi'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import CoachIcono from './CoachIcono.vue'
import CoachMiniGrafica from './CoachMiniGrafica.vue'
import { coachApi, fechaCorta, plural } from './coachApi'
import { biblioteca, cargarBiblioteca } from './bibliotecaEjercicios'

export interface Medida { id: number; fecha: string | null; peso: number | null; altura: number | null; grasa: number | null; musculo: number | null; pecho: number | null; cintura: number | null; brazo: number | null; piernas: number | null }
export interface Record_ { id: number; ejercicio: string; peso: number | null; reps: number; fecha: string | null; nota: string | null; autor: string; propio: boolean }

const props = defineProps<{ clienteId: number; medidas: Medida[]; records: Record_[]; recordsDisponible: boolean }>()
const emit = defineEmits<{ (e: 'cambio'): void }>()

type Clave = 'peso' | 'grasa' | 'musculo' | 'cintura' | 'pecho' | 'brazo' | 'piernas'
const METRICAS: Array<{ k: Clave; l: string; u: string }> = [
  { k: 'peso', l: tr('Peso'), u: 'kg' }, { k: 'grasa', l: tr('% grasa'), u: '%' }, { k: 'musculo', l: tr('Músculo'), u: 'kg' },
  { k: 'cintura', l: tr('Cintura'), u: 'cm' }, { k: 'pecho', l: tr('Pecho'), u: 'cm' }, { k: 'brazo', l: tr('Brazo'), u: 'cm' }, { k: 'piernas', l: tr('Pierna'), u: 'cm' },
]
const ICON = {
  linea: 'M3 3v18h18M7 14l4-4 3 3 5-6',
  comparar: 'M8 3v18M16 3v18M3 8h5M16 16h5',
  regla: 'M21.3 8.7 15.3 2.7a1 1 0 0 0-1.4 0L2.7 13.9a1 1 0 0 0 0 1.4l6 6a1 1 0 0 0 1.4 0L21.3 10.1a1 1 0 0 0 0-1.4zM7.5 10.5l2 2M10.5 7.5l2 2M13.5 4.5l2 2',
  trofeo: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  borrar: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
}
const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

/* ---------- Gráfica por medida ---------- */
// Medidas de más antigua a más reciente.
const cronologico = computed(() => [...props.medidas].reverse())
const disponibles = computed(() => METRICAS.filter((m) => props.medidas.some((x) => x[m.k] !== null)))
const metrica = ref<Clave>('peso')
watch(disponibles, (d) => { if (d.length && !d.some((m) => m.k === metrica.value)) metrica.value = d[0]!.k }, { immediate: true })
const def = computed(() => METRICAS.find((m) => m.k === metrica.value)!)

// La gráfica se dibuja al ancho real del contenedor (sin escalar): texto y puntos con tamaño legible en móvil.
const cont = ref<HTMLElement | null>(null)
const anchoReal = ref(300)
let obs: ResizeObserver | null = null
onMounted(() => {
  if (typeof ResizeObserver === 'undefined') return
  obs = new ResizeObserver(([e]) => { if (e) anchoReal.value = Math.max(260, Math.round(e.contentRect.width)) })
  if (cont.value) obs.observe(cont.value)
})
watch(cont, (el, previo) => { if (previo) obs?.unobserve(previo); if (el) obs?.observe(el) })
onBeforeUnmount(() => obs?.disconnect())
const H = 190, PX = 48, PY = 16
const W = computed(() => anchoReal.value)
const grafica = computed(() => {
  const pts = cronologico.value.filter((m) => m[metrica.value] !== null).slice(-20)
  if (!pts.length) return null
  const vals = pts.map((m) => Number(m[metrica.value]))
  const min = Math.min(...vals), max = Math.max(...vals)
  const pad = (max - min) * 0.15 || 1
  const lo = min - pad, hi = max + pad
  const w = W.value
  const x = (i: number) => (pts.length === 1 ? (w + PX) / 2 : PX + 8 + (i * (w - PX - 22)) / (pts.length - 1))
  const y = (v: number) => PY + (1 - (v - lo) / (hi - lo)) * (H - PY * 2)
  const puntos = pts.map((m, i) => ({ x: x(i), y: y(vals[i]!), v: vals[i]!, fecha: m.fecha, id: m.id }))
  const d = puntos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  return {
    puntos, d,
    area: puntos.length > 1 ? `${d} L${puntos[puntos.length - 1]!.x.toFixed(1)},${H - PY} L${puntos[0]!.x.toFixed(1)},${H - PY} Z` : '',
    ejes: [hi - pad, (hi + lo) / 2, lo + pad].map((v) => ({ v, y: y(v) })),
    cambio: +(vals[vals.length - 1]! - vals[0]!).toFixed(1),
    desde: pts[0]!.fecha, hasta: pts[pts.length - 1]!.fecha,
  }
})
const resumenGrafica = computed(() => grafica.value
  ? `${def.value.l}: ${grafica.value.puntos.map((p) => `${fechaCorta(p.fecha)} ${num(p.v)} ${def.value.u}`).join(', ')}`
  : '')
const puntoActivo = ref<number | null>(null)

/* ---------- Comparación entre dos fechas ---------- */
const idA = ref<number | null>(null)
const idB = ref<number | null>(null)
watch(() => props.medidas, (m) => {
  const ids = m.map((x) => x.id)
  if (!ids.includes(idA.value ?? -1)) idA.value = m.length > 1 ? m[m.length - 1]!.id : null
  if (!ids.includes(idB.value ?? -1)) idB.value = m.length ? m[0]!.id : null
}, { immediate: true })
const opcionFecha = (m: Medida) => `${fechaCorta(m.fecha)}${m.fecha ? ` ${m.fecha.slice(0, 4)}` : ''}`
const comparacion = computed(() => {
  const a = props.medidas.find((m) => m.id === idA.value), b = props.medidas.find((m) => m.id === idB.value)
  if (!a || !b) return []
  return METRICAS.filter((m) => a[m.k] !== null || b[m.k] !== null).map((m) => {
    const va = a[m.k] === null ? null : Number(a[m.k]), vb = b[m.k] === null ? null : Number(b[m.k])
    return { ...m, a: va, b: vb, dif: va !== null && vb !== null ? +(vb - va).toFixed(1) : null }
  })
})

/* ---------- Registrar medición ---------- */
const guardando = ref(false)
const error = ref('')
const medida = reactive<Record<string, string>>({ fecha: '', peso: '', grasa: '', musculo: '', cintura: '', pecho: '', brazo: '', piernas: '', altura: '' })
const camposMedida: Array<[string, string]> = [['peso', tr('Peso (kg)')], ['grasa', tr('% grasa')], ['musculo', tr('Músculo (kg)')], ['cintura', tr('Cintura (cm)')], ['pecho', tr('Pecho (cm)')], ['brazo', tr('Brazo (cm)')], ['piernas', tr('Pierna (cm)')], ['altura', tr('Altura (cm)')]]
const guardarMedida = async () => {
  if (guardando.value) return
  const cuerpo: Record<string, unknown> = Object.fromEntries(Object.entries(medida).filter(([k, v]) => k !== 'fecha' && v.trim() !== '').map(([k, v]) => [k, Number(v)]))
  if (!Object.keys(cuerpo).length) { error.value = tr('Captura al menos una medida.'); return }
  if (medida.fecha) cuerpo.fecha = medida.fecha
  guardando.value = true
  error.value = ''
  try {
    await coachApi(`/clientes/${props.clienteId}/medidas`, { method: 'POST', body: cuerpo })
    for (const k of Object.keys(medida)) medida[k] = ''
    emitirNotificacion(tr('Medición registrada.'), 'success')
    emit('cambio')
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo guardar la medición.')) }
  finally { guardando.value = false }
}

/* ---------- Récords por ejercicio ---------- */
const rec = reactive({ ejercicio: '', peso: '', reps: '', fecha: '' })
const errorRec = ref('')
onMounted(() => { void cargarBiblioteca().catch(() => {}) })
const nombresEjercicio = computed(() => [...new Set([...props.records.map((r) => r.ejercicio), ...biblioteca.lista.map((b) => b.nombre)])].sort((a, b) => a.localeCompare(b, 'es')))
// Mejor registro: más carga; a igual carga, más repeticiones. Peso corporal: más repeticiones.
const mejor = (lista: Record_[]) => [...lista].sort((x, y) => (y.peso ?? 0) - (x.peso ?? 0) || y.reps - x.reps)[0]!
const porEjercicio = computed(() => {
  const g = new Map<string, Record_[]>()
  for (const r of props.records) g.set(r.ejercicio, [...(g.get(r.ejercicio) || []), r])
  return [...g.entries()].map(([nombre, lista]) => {
    const crono = [...lista].reverse()
    const top = mejor(lista)
    const conPeso = crono.some((r) => r.peso !== null)
    return {
      nombre, lista, top, ultimo: lista[0]!, total: lista.length,
      serie: crono.slice(-14).map((r) => (conPeso ? r.peso ?? 0 : r.reps)),
      unidad: conPeso ? 'kg' : 'reps',
      nuevo: lista[0]!.id === top.id && lista.length > 1,
    }
  }).sort((a, b) => String(b.ultimo.fecha).localeCompare(String(a.ultimo.fecha)))
})
const abiertoEj = ref<string | null>(null)
const textoRec = (r: Record_) => (r.peso !== null ? `${num(r.peso)} kg × ${r.reps}` : tr('{0} · peso corporal', plural(r.reps, 'rep', 'reps')))
const guardarRecord = async () => {
  if (guardando.value) return
  errorRec.value = ''
  if (rec.ejercicio.trim().length < 2) { errorRec.value = tr('Escribe el ejercicio.'); return }
  if (!Number(rec.reps)) { errorRec.value = tr('Indica las repeticiones.'); return }
  guardando.value = true
  try {
    await coachApi(`/clientes/${props.clienteId}/records`, {
      method: 'POST',
      body: { ejercicio: rec.ejercicio.trim(), reps: Number(rec.reps), peso: rec.peso.trim() === '' ? null : Number(rec.peso), fecha: rec.fecha || null },
    })
    const nombre = rec.ejercicio.trim()
    Object.assign(rec, { peso: '', reps: '', fecha: '' })
    rec.ejercicio = nombre // suele capturarse otra serie del mismo ejercicio
    emitirNotificacion(tr('Registro guardado.'), 'success')
    emit('cambio')
  } catch (e) { errorRec.value = textoSeguro(e, tr('No se pudo guardar el registro.')) }
  finally { guardando.value = false }
}
const aEliminar = ref<Record_ | null>(null)
const eliminar = async () => {
  const r = aEliminar.value
  if (!r || guardando.value) return
  guardando.value = true
  try {
    await coachApi(`/records/${r.id}`, { method: 'DELETE' })
    aEliminar.value = null
    emitirNotificacion(tr('Registro eliminado.'), 'success')
    emit('cambio')
  } catch (e) { emitirNotificacion(textoSeguro(e, tr('No se pudo eliminar.')), 'error') }
  finally { guardando.value = false }
}
</script>

<template>
  <div class="pg">
    <!-- Gráfica -->
    <section class="c-card pg-card">
      <div class="pg-head">
        <CoachIcono :d="ICON.linea" :tam="18" caja />
        <div class="grow"><h3>{{ tr('Evolución') }}</h3><small v-if="grafica">{{ fechaCorta(grafica.desde) }} – {{ fechaCorta(grafica.hasta) }} · {{ plural(grafica.puntos.length, 'medición', 'mediciones') }}</small></div>
        <span v-if="grafica && grafica.puntos.length > 1" class="pg-delta">{{ grafica.cambio > 0 ? '+' : '' }}{{ num(grafica.cambio) }} {{ def.u }}</span>
      </div>
      <p v-if="!disponibles.length" class="pg-nada">{{ tr('Aún no hay mediciones. Registra la primera abajo para empezar a ver su evolución.') }}</p>
      <template v-else>
        <div class="c-chips" role="group" :aria-label="tr('Medida a graficar')">
          <button v-for="m in disponibles" :key="m.k" type="button" class="c-chip" :class="{ on: metrica === m.k }" :aria-pressed="metrica === m.k" @click="metrica = m.k">{{ m.l }}</button>
        </div>
        <div v-if="grafica" ref="cont" class="pg-graf">
          <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" role="img" :aria-label="resumenGrafica" @mouseleave="puntoActivo = null">
            <g class="pg-ejes">
              <template v-for="e in grafica.ejes" :key="e.y">
                <line :x1="PX" :x2="W - 4" :y1="e.y" :y2="e.y" />
                <text :x="PX - 6" :y="e.y + 4">{{ num(e.v) }}</text>
              </template>
            </g>
            <path v-if="grafica.area" class="pg-area" :d="grafica.area" />
            <path class="pg-linea" :d="grafica.d" />
            <g v-for="(p, i) in grafica.puntos" :key="p.id" class="pg-pt" :class="{ ult: i === grafica.puntos.length - 1, on: puntoActivo === i }" @mouseenter="puntoActivo = i">
              <circle :cx="p.x" :cy="p.y" r="14" class="hit" />
              <circle :cx="p.x" :cy="p.y" r="4.5" />
            </g>
          </svg>
          <div v-if="puntoActivo !== null && grafica.puntos[puntoActivo]" class="pg-tip"
            :style="{ left: `${(grafica.puntos[puntoActivo]!.x / W) * 100}%`, top: `${(grafica.puntos[puntoActivo]!.y / H) * 100}%` }">
            <b>{{ num(grafica.puntos[puntoActivo]!.v) }} {{ def.u }}</b>{{ fechaCorta(grafica.puntos[puntoActivo]!.fecha) }}
          </div>
          <div class="pg-fechas" :style="{ paddingLeft: `${PX}px` }"><span>{{ fechaCorta(grafica.desde) }}</span><span>{{ fechaCorta(grafica.hasta) }}</span></div>
        </div>
      </template>
    </section>

    <!-- Comparar -->
    <section v-if="medidas.length > 1" class="c-card pg-card">
      <div class="pg-head">
        <CoachIcono :d="ICON.comparar" :tam="18" caja />
        <div class="grow"><h3>{{ tr('Comparar fechas') }}</h3><small>{{ tr('Elige dos mediciones') }}</small></div>
      </div>
      <div class="pg-sel">
        <div class="c-label">{{ tr('Antes') }}
          <FfSelector :model-value="idA ?? 0" :opciones="medidas.map((m) => ({ valor: m.id, texto: opcionFecha(m) }))" :etiqueta="tr('Antes')" @update:model-value="idA = $event" />
        </div>
        <div class="c-label">{{ tr('Después') }}
          <FfSelector :model-value="idB ?? 0" :opciones="medidas.map((m) => ({ valor: m.id, texto: opcionFecha(m) }))" :etiqueta="tr('Después')" @update:model-value="idB = $event" />
        </div>
      </div>
      <table class="pg-tabla">
        <thead><tr><th scope="col">{{ tr('Medida') }}</th><th scope="col">{{ tr('Antes') }}</th><th scope="col">{{ tr('Después') }}</th><th scope="col">{{ tr('Cambio') }}</th></tr></thead>
        <tbody>
          <tr v-for="c in comparacion" :key="c.k">
            <th scope="row">{{ c.l }}</th>
            <td>{{ c.a === null ? '—' : `${num(c.a)} ${c.u}` }}</td>
            <td>{{ c.b === null ? '—' : `${num(c.b)} ${c.u}` }}</td>
            <td class="dif">{{ c.dif === null ? '—' : `${c.dif > 0 ? '+' : ''}${num(c.dif)} ${c.u}` }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- Récords -->
    <section class="c-card pg-card">
      <div class="pg-head">
        <CoachIcono :d="ICON.trofeo" :tam="18" caja />
        <div class="grow"><h3>{{ tr('Récords por ejercicio') }}</h3><small>{{ tr('Carga y repeticiones de sus mejores series') }}</small></div>
      </div>
      <p v-if="!recordsDisponible" class="c-error">{{ tr('Los récords estarán disponibles cuando se actualice la base de datos del servidor.') }}</p>
      <template v-else>
        <form class="pg-rec-form" @submit.prevent="guardarRecord">
          <label class="c-label pg-ej">{{ tr('Ejercicio') }}
            <input v-model="rec.ejercicio" class="c-input" list="pg-ejercicios" maxlength="120" :placeholder="tr('Ej. Sentadilla')" autocomplete="off" />
            <datalist id="pg-ejercicios"><option v-for="n in nombresEjercicio" :key="n" :value="n" /></datalist>
          </label>
          <label class="c-label">{{ tr('Carga (kg)') }}
            <input v-model="rec.peso" class="c-input" type="number" step="0.5" min="0" inputmode="decimal" :placeholder="tr('Vacío = corporal')" />
          </label>
          <label class="c-label">Reps
            <input v-model="rec.reps" class="c-input" type="number" step="1" min="1" inputmode="numeric" />
          </label>
          <label class="c-label">{{ tr('Fecha') }}
            <input v-model="rec.fecha" class="c-input" type="date" :max="hoyIso" />
          </label>
          <button type="submit" class="c-btn primary" :disabled="guardando">{{ tr('Registrar') }}</button>
        </form>
        <p v-if="errorRec" class="c-error">{{ errorRec }}</p>
        <p v-if="!porEjercicio.length" class="pg-nada">{{ tr('Sin registros todavía. Anota la carga y repeticiones de su mejor serie para ver cómo progresa.') }}</p>
        <ul v-else class="pg-ejs c-escalonado">
          <li v-for="(e, i) in porEjercicio" :key="e.nombre" :style="{ '--i': i }">
            <button type="button" class="pg-ej-fila" :aria-expanded="abiertoEj === e.nombre" @click="abiertoEj = abiertoEj === e.nombre ? null : e.nombre">
              <span class="pg-ej-txt">
                <strong>{{ e.nombre }}</strong>
                <small>{{ tr('Mejor:') }} <b>{{ textoRec(e.top) }}</b> · {{ plural(e.total, 'registro') }}</small>
                <span v-if="e.nuevo" class="c-tag ok pg-nuevo">{{ tr('Nuevo récord') }}</span>
              </span>
              <span class="pg-ej-graf"><CoachMiniGrafica v-if="e.serie.length > 1" :valores="e.serie" :etiqueta="`${e.nombre} en ${e.unidad}`" :alto="34" tono="ok" /></span>
            </button>
            <ul v-if="abiertoEj === e.nombre" class="pg-hist">
              <li v-for="r in e.lista" :key="r.id">
                <span>{{ fechaCorta(r.fecha) }}</span><b>{{ textoRec(r) }}</b>
                <small v-if="!r.propio && r.autor">{{ r.autor }}</small>
                <button v-if="r.propio" type="button" class="c-btn sm icon danger" :aria-label="tr('Eliminar registro del {0}', fechaCorta(r.fecha))" @click="aEliminar = r"><CoachIcono :d="ICON.borrar" :tam="16" /></button>
              </li>
            </ul>
          </li>
        </ul>
      </template>
    </section>

    <!-- Registrar medición -->
    <form class="c-card pg-card" @submit.prevent="guardarMedida">
      <div class="pg-head">
        <CoachIcono :d="ICON.regla" :tam="18" caja />
        <div class="grow"><h3>{{ tr('Registrar medición') }}</h3><small>{{ tr('Captura solo lo que midas') }}</small></div>
      </div>
      <div class="pg-medir">
        <label class="c-label">{{ tr('Fecha') }}
          <input v-model="medida.fecha" class="c-input" type="date" :max="hoyIso" aria-describedby="pg-fecha-ayuda" />
        </label>
        <label v-for="[k, l] in camposMedida" :key="k" class="c-label">{{ l }}
          <input v-model="medida[k]" class="c-input" type="number" step="0.1" min="0" inputmode="decimal" />
        </label>
      </div>
      <small id="pg-fecha-ayuda" class="pg-ayuda">{{ tr('Sin fecha se guarda con la de hoy.') }}</small>
      <p v-if="error" class="c-error">{{ error }}</p>
      <div><button type="submit" class="c-btn primary" :disabled="guardando">{{ guardando ? tr('Guardando…') : tr('Guardar medición') }}</button></div>
    </form>

    <!-- Historial -->
    <section v-if="medidas.length" class="c-card pg-card">
      <h3>{{ tr('Historial de medidas') }}</h3>
      <div class="pg-scroll">
        <table class="pg-tabla">
          <thead><tr><th scope="col">{{ tr('Fecha') }}</th><th v-for="m in METRICAS" :key="m.k" scope="col">{{ m.l }}</th></tr></thead>
          <tbody>
            <tr v-for="m in medidas" :key="m.id">
              <th scope="row">{{ fechaCorta(m.fecha) }}</th>
              <td v-for="x in METRICAS" :key="x.k">{{ m[x.k] ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <FfDialogo v-if="aEliminar" :titulo="tr('Eliminar registro')" ancho="sm" :ocupado="guardando" @cerrar="aEliminar = null">
      <p style="margin: 0;">{{ tr('¿Eliminar') }} {{ aEliminar.ejercicio }} · {{ textoRec(aEliminar) }} {{ tr('del') }} {{ fechaCorta(aEliminar.fecha) }}?</p>
      <template #pie>
        <FfButton variante="secundario" :disabled="guardando" @click="aEliminar = null">{{ tr('Cancelar') }}</FfButton>
        <FfButton variante="peligro" :cargando="guardando" :texto-cargando="tr('Eliminando…')" @click="eliminar">{{ tr('Eliminar') }}</FfButton>
      </template>
    </FfDialogo>
  </div>
</template>

<style scoped>
.pg { display: grid; gap: var(--c-sp-4); }
.pg-card { display: grid; gap: var(--c-sp-3); min-width: 0; }
.pg-card h3 { margin: 0; }
.pg-head { display: flex; align-items: center; gap: var(--c-sp-3); }
.pg-head small { color: var(--c-texto-2); }
.pg :deep(.c-ico-caja) { width: 38px; height: 38px; border-radius: 12px; }
.pg-delta { font: 700 var(--c-fs-lg)/1 var(--c-font-titulo); color: var(--c-titulo); white-space: nowrap; }
.pg-nada, .pg-ayuda { margin: 0; color: var(--c-texto-2); }

.pg-graf { position: relative; min-width: 0; width: 100%; overflow: hidden; padding-top: 34px; margin-top: -34px; }
.pg-graf svg { display: block; overflow: visible; }
.pg-ejes line { stroke: var(--c-borde); stroke-width: 1; stroke-dasharray: 3 4; }
.pg-ejes text { fill: var(--c-texto-2); font-size: 12px; text-anchor: end; }
.pg-area { fill: color-mix(in srgb, var(--c-acento) 14%, transparent); stroke: none; }
.pg-linea { fill: none; stroke: var(--c-acento); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
.pg-pt circle { fill: var(--c-s1); stroke: var(--c-acento); stroke-width: 2.5; transition: transform var(--c-dur-1) var(--c-ease); transform-box: fill-box; transform-origin: center; }
.pg-pt circle.hit { fill: transparent; stroke: none; cursor: default; }
.pg-pt.ult circle:not(.hit), .pg-pt.on circle:not(.hit) { fill: var(--c-acento); }
.pg-pt.on circle:not(.hit) { transform: scale(1.3); }
.pg-tip { position: absolute; transform: translate(-50%, calc(-100% - 12px)); display: grid; gap: 2px; padding: 6px 10px; border-radius: var(--c-r-sm); background: var(--c-s3); border: 1px solid var(--c-borde); font-size: var(--c-fs-xs); color: var(--c-texto-2); white-space: nowrap; pointer-events: none; text-align: center; }
.pg-tip b { color: var(--c-titulo); font-size: var(--c-fs-sm); }
.pg-fechas { display: flex; justify-content: space-between; font-size: var(--c-fs-xs); color: var(--c-texto-2); }

.pg-sel { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-3); }
.pg-sel .c-input, .pg-medir .c-input, .pg-rec-form .c-input { width: 100%; box-sizing: border-box; }
.pg-scroll { overflow-x: auto; }
.pg-tabla { width: 100%; border-collapse: collapse; font-size: var(--c-fs-sm); }
.pg-tabla th, .pg-tabla td { padding: 9px 10px; text-align: right; border-bottom: 1px solid var(--c-borde); white-space: nowrap; }
.pg-tabla th:first-child { text-align: left; }
.pg-tabla thead th { font-size: var(--c-fs-xs); text-transform: none; letter-spacing: 0; color: var(--c-texto-2); font-weight: 700; }
.pg-tabla tbody th { font-weight: 600; }
.pg-tabla td.dif { font-weight: 700; color: var(--c-titulo); }

.pg-rec-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto; gap: var(--c-sp-3); align-items: end; }
.pg-ej { grid-column: 1 / -1; }
.pg-medir { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: var(--c-sp-3); }
.pg-ejs { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--c-sp-2); }
.pg-ej-fila { width: 100%; display: flex; align-items: center; gap: var(--c-sp-3); padding: var(--c-sp-3) var(--c-sp-4); border-radius: var(--c-r-md); border: 1px solid var(--c-borde); background: var(--c-s2); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color var(--c-dur-1) var(--c-ease), transform var(--c-dur-1) var(--c-ease); }
.pg-ej-fila:hover { border-color: var(--c-borde-fuerte); }
.pg-ej-fila:active { transform: scale(.995); }
.pg-ej-fila:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.pg-ej-txt { flex: 1; min-width: 0; display: grid; gap: 2px; }
.pg-ej-txt strong { overflow-wrap: anywhere; }
.pg-ej-txt small { color: var(--c-texto-2); }
.pg-nuevo { justify-self: start; margin-top: 4px; }
.pg-ej-txt small b { color: var(--c-texto); }
.pg-ej-graf { width: 120px; flex: none; }
.pg-hist { list-style: none; margin: var(--c-sp-2) 0 0; padding: 0 var(--c-sp-4); display: grid; gap: 4px; }
.pg-hist li { display: flex; align-items: center; gap: var(--c-sp-3); min-height: 36px; border-bottom: 1px dashed var(--c-borde); }
.pg-hist span { width: 64px; color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.pg-hist b { flex: 1; }
.pg-hist small { color: var(--c-texto-2); }

@media (max-width: 760px) {
  .pg-rec-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pg-rec-form .c-btn { grid-column: 1 / -1; }
  .pg-ej-graf { width: 64px; }
}
@media (max-width: 420px) {
  .pg-medir { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
