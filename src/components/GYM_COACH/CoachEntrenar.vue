<script setup lang="ts">
import { zonaActual } from '@/utils/region';
import { tr } from './coachTextos'
// Sesión guiada: el entrenador dirige al socio con su plan activo, marca series, cronometra el descanso y al final
// registra la sesión en el mismo historial que usa el socio. Las cargas anotadas pueden guardarse como registro.
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import { textoSeguro } from '@/utils/erroresApi'
import CoachIcono from './CoachIcono.vue'
import CoachVacio from './CoachVacio.vue'
import { DIAS_SEMANA, coachApi, type Plan } from './coachApi'

const props = defineProps<{ clienteId: number; nombre: string; records: Array<{ ejercicio: string; peso: number | null; reps: number }> }>()
const emit = defineEmits<{ cerrar: []; registrada: []; asignar: [] }>()

const plan = ref<Plan | null>(null)
const cargando = ref(true)
const error = ref('')
const sel = ref(0)
const paso = ref<'series' | 'cierre'>('series')
const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() })
const bloque = computed(() => plan.value?.bloques[sel.value] ?? null)
const yaHoy = computed(() => !!plan.value?.registros.some((r) => r.bloque === sel.value && r.fecha === hoyIso))

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const d = await coachApi<{ planes: Plan[] }>(`/clientes/${props.clienteId}/planes`)
    plan.value = d.planes.find((p) => p.estado === 'activo') || null
    if (plan.value) {
      // Primero el día sugerido para hoy; si no hay, el que sigue al último registrado.
      const dia = DIAS_SEMANA[(new Date(`${hoyIso}T12:00:00`).getDay() + 6) % 7]!.k
      const deHoy = plan.value.bloques.findIndex((b) => b.dia === dia)
      const ultimo = plan.value.registros[0]
      sel.value = deHoy >= 0 ? deHoy : ultimo ? (ultimo.bloque + 1) % Math.max(1, plan.value.bloques.length) : 0
    }
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo cargar su plan.')) }
  finally { cargando.value = false }
}

/* Series hechas y carga de hoy por ejercicio */
const hechas = ref<number[]>([])
const cargas = ref<Array<{ peso: string; reps: string }>>([])
watch(bloque, (b) => { hechas.value = b?.ejercicios.map(() => 0) ?? []; cargas.value = b?.ejercicios.map(() => ({ peso: '', reps: '' })) ?? [] }, { immediate: true })
const seriesDe = (n: number | null) => Math.max(1, Math.min(20, n || 1))
const total = computed(() => bloque.value?.ejercicios.reduce((s, e) => s + seriesDe(e.series), 0) ?? 0)
const llevadas = computed(() => hechas.value.reduce((a, b) => a + b, 0))
const mejorDe = (nombre: string) => props.records.filter((r) => r.peso !== null && r.ejercicio.toLowerCase() === nombre.toLowerCase()).sort((a, b) => (b.peso ?? 0) - (a.peso ?? 0))[0]

/* Descanso */
const segundosDe = (t: string | null) => {
  const m = String(t ?? '').match(/(\d+(?:[.,]\d+)?)\s*(m|min)?/i)
  return m ? Math.min(600, Math.round(Number(m[1]!.replace(',', '.')) * (m[2] ? 60 : 1))) : 60
}
const descanso = reactive({ fin: 0, total: 0, queda: 0 })
let reloj: number | undefined
const parar = () => { window.clearInterval(reloj); descanso.queda = 0 }
const descansar = (seg: number) => {
  parar()
  if (seg <= 0) return
  Object.assign(descanso, { total: seg, fin: Date.now() + seg * 1000, queda: seg })
  reloj = window.setInterval(() => {
    descanso.queda = Math.max(0, Math.ceil((descanso.fin - Date.now()) / 1000))
    if (!descanso.queda) { parar(); navigator.vibrate?.([120, 60, 120]) }
  }, 250)
}
const mas15 = () => { descanso.fin += 15000; descanso.total += 15; descanso.queda += 15 }
const reloj2 = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const tocar = (k: number, n: number, descansoTxt: string | null) => {
  const sube = n > (hechas.value[k] ?? 0)
  hechas.value[k] = sube ? n : n - 1
  if (sube && llevadas.value < total.value) descansar(segundosDe(descansoTxt))
  else if (!sube) parar()
}

/* Cierre */
const cierre = reactive({ esfuerzo: null as number | null, comentario: '', guardarCargas: true })
const conCarga = computed(() => (bloque.value?.ejercicios ?? []).flatMap((e, k) => {
  const peso = Number(cargas.value[k]?.peso), reps = Number(cargas.value[k]?.reps)
  return peso > 0 && reps >= 1 ? [{ ejercicio: e.nombre, peso, reps: Math.round(reps) }] : []
}))
const guardando = ref(false)
const registrar = async () => {
  if (!plan.value || guardando.value) return
  guardando.value = true
  error.value = ''
  try {
    await coachApi(`/clientes/${props.clienteId}/sesiones`, { method: 'POST', body: { plan_id: plan.value.id, bloque: sel.value, esfuerzo: cierre.esfuerzo, comentario: cierre.comentario.trim() || null } })
    let fallidas = 0
    if (cierre.guardarCargas) for (const r of conCarga.value) await coachApi(`/clientes/${props.clienteId}/records`, { method: 'POST', body: { ...r, fecha: null } }).catch(() => { fallidas++ })
    emitirNotificacion(fallidas ? tr('Sesión registrada. Algunas cargas no se guardaron; anótalas en Progreso.') : tr('Sesión registrada.'), fallidas ? 'warning' : 'success')
    emit('registrada')
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo registrar la sesión.')) }
  finally { guardando.value = false }
}
const saliendo = ref(false)
const cerrar = () => { if (llevadas.value && !saliendo.value) saliendo.value = true; else emit('cerrar') }
onMounted(cargar)
onUnmounted(parar)
</script>

<template>
  <FfDialogo :titulo="paso === 'series' ? tr('Entrenar juntos') : tr('Terminar sesión')" :subtitulo="plan ? `${nombre} · ${plan.nombre}` : nombre" ancho="lg" :ocupado="guardando" @cerrar="cerrar">
    <div class="coach en">
      <div v-if="cargando" class="c-skel" style="height: 260px"></div>
      <CoachVacio v-else-if="!plan && !error" ilustracion="rutina" :titulo="tr('No tiene un plan activo')" :texto="tr('Asígnale una rutina y podrás dirigir la sesión desde aquí.')" :accion="tr('Asignar rutina')" @accion="emit('asignar')" />
      <template v-else-if="plan && paso === 'series'">
        <div class="c-tabs" role="tablist" :aria-label="tr('Día del plan')">
          <button v-for="(b, i) in plan.bloques" :key="i" type="button" role="tab" :class="{ on: sel === i }" :aria-selected="sel === i" :disabled="llevadas > 0 && sel !== i" @click="sel = i">{{ b.nombre }}</button>
        </div>
        <p v-if="yaHoy" class="en-aviso">{{ tr('Esta sesión ya se registró hoy. Puedes seguirla, pero no se guardará otra vez.') }}</p>

        <ol v-if="bloque" class="en-lista">
          <li v-for="(e, k) in bloque.ejercicios" :key="`${sel}-${k}`" :class="{ lista: hechas[k] === seriesDe(e.series) }">
            <div class="en-txt">
              <strong>{{ e.nombre }}</strong>
              <small>{{ [e.repeticiones ? `${e.repeticiones} reps` : '', e.carga, e.descanso ? `descanso ${e.descanso}` : ''].filter(Boolean).join(' · ') }}</small>
              <small v-if="mejorDe(e.nombre)" class="en-mejor">{{ tr('Su mejor:') }} {{ mejorDe(e.nombre)!.peso }} kg × {{ mejorDe(e.nombre)!.reps }}</small>
              <small v-if="e.notas">{{ e.notas }}</small>
            </div>
            <div class="en-series" role="group" :aria-label="tr('Series de {0}', e.nombre)">
              <button v-for="n in seriesDe(e.series)" :key="n" type="button" :class="{ on: n <= (hechas[k] ?? 0) }" :aria-pressed="n <= (hechas[k] ?? 0)" :aria-label="tr('Serie {0}', n)" @click="tocar(k, n, e.descanso)">{{ n }}</button>
            </div>
            <div v-if="cargas[k]" class="en-carga">
              <label>{{ tr('Carga hoy') }}<input v-model="cargas[k]!.peso" class="c-input" type="number" min="0" step="0.5" inputmode="decimal" placeholder="kg" /></label>
              <label>Reps<input v-model="cargas[k]!.reps" class="c-input" type="number" min="1" inputmode="numeric" /></label>
            </div>
          </li>
        </ol>
      </template>

      <div v-else-if="plan" class="en-cierre">
        <p class="en-res"><strong>{{ llevadas }}</strong> {{ tr('de') }} {{ total }} {{ tr('series') }}</p>
        <fieldset><legend>{{ tr('¿Qué tan pesado le resultó?') }}</legend>
          <div class="en-esf"><button v-for="n in 10" :key="n" type="button" :class="{ on: cierre.esfuerzo === n }" :aria-pressed="cierre.esfuerzo === n" @click="cierre.esfuerzo = cierre.esfuerzo === n ? null : n">{{ n }}</button></div>
          <div class="en-esc"><small>{{ tr('Muy ligero') }}</small><small>{{ tr('Al límite') }}</small></div>
        </fieldset>
        <label class="c-label">{{ tr('Comentario (el socio lo verá)') }}<textarea v-model="cierre.comentario" class="c-textarea" rows="3" maxlength="300" /></label>
        <label v-if="conCarga.length" class="c-switch"><input v-model="cierre.guardarCargas" type="checkbox" /><i></i>{{ tr('Guardar las cargas en su progreso (') }}{{ conCarga.length }})</label>
      </div>
      <p v-if="error" class="c-error" role="alert">{{ error }}</p>

      <div v-if="saliendo" class="en-aviso salir" role="alertdialog" :aria-label="tr('Salir sin registrar')">
        <span>{{ tr('Llevas') }} {{ llevadas }} {{ tr('series marcadas. Si sales ahora no se registran.') }}</span>
        <button type="button" class="c-btn sm" @click="saliendo = false">{{ tr('Seguir') }}</button>
        <button type="button" class="c-btn sm danger" @click="emit('cerrar')">{{ tr('Salir') }}</button>
      </div>
      <div v-if="descanso.queda" class="en-reloj" role="timer">
        <i :style="{ transform: `scaleX(${descanso.queda / descanso.total})` }"></i>
        <span>{{ tr('Descanso') }}</span><strong>{{ reloj2(descanso.queda) }}</strong>
        <button type="button" @click="mas15">+15 s</button>
        <button type="button" :aria-label="tr('Terminar descanso')" @click="parar"><CoachIcono d="M18 6 6 18M6 6l12 12" :tam="18" /></button>
      </div>
    </div>
    <template v-if="plan" #pie>
      <span v-if="paso === 'series'" class="en-pie">{{ llevadas }}/{{ total }} {{ tr('series') }}</span>
      <FfButton v-if="paso === 'cierre'" variante="secundario" :disabled="guardando" @click="paso = 'series'">{{ tr('Volver a las series') }}</FfButton>
      <FfButton v-if="paso === 'series'" :disabled="!llevadas || yaHoy" @click="parar(); paso = 'cierre'">{{ tr('Terminar sesión') }}</FfButton>
      <FfButton v-else :cargando="guardando" @click="registrar">{{ tr('Registrar sesión') }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.en { display: grid; gap: var(--c-sp-4); }
.en .c-tabs { margin: 0; }
.en .c-tabs button:disabled { opacity: .4; cursor: default; }
.en-lista { margin: 0; padding: 0; list-style: none; }
.en-lista li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--c-sp-3) var(--c-sp-5); padding: var(--c-sp-4) 0; border-bottom: 1px solid var(--c-borde); }
.en-lista li:last-child { border-bottom: 0; }
.en-txt { display: grid; gap: 3px; min-width: 0; }
.en-txt strong { color: var(--c-titulo); font-size: 1.05rem; line-height: 1.3; overflow-wrap: anywhere; }
.en-lista .lista .en-txt strong { color: var(--c-ok); }
.en-txt small { color: var(--c-texto-2); font-size: var(--c-fs-sm); line-height: 1.4; }
.en-txt .en-mejor { color: var(--c-acento); }
.en-series { display: flex; flex-wrap: wrap; gap: 8px; }
.en-series button, .en-esf button { display: grid; place-items: center; min-width: 46px; height: 46px; border: 2px solid var(--c-borde-fuerte); border-radius: 50%; background: transparent; color: var(--c-titulo); font: 700 1rem/1 var(--c-font-texto); cursor: pointer; transition: transform var(--c-dur-1); }
.en-series button:active { transform: scale(.92); }
.en-series button.on { border-color: var(--c-ok); background: var(--c-ok); color: var(--c-fondo); }
.en button:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 2px; }
.en-carga { display: grid; grid-template-columns: 84px 68px; gap: 8px; }
.en-carga label { display: grid; gap: 4px; color: var(--c-texto-3); font-size: .76rem; }
.en-carga .c-input { padding-inline: 10px; }
.en-aviso { margin: 0; padding: 12px 14px; border-radius: var(--c-r-md); background: color-mix(in srgb, var(--c-pend) 12%, transparent); color: var(--c-texto); font-size: var(--c-fs-sm); line-height: 1.45; }
.en-aviso.salir { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.en-aviso.salir span { flex: 1 1 220px; }
.en-reloj { position: sticky; bottom: 0; z-index: 2; display: flex; align-items: center; gap: var(--c-sp-3); overflow: hidden; padding: 10px 14px; border-radius: var(--c-r-md); background: var(--c-titulo); color: var(--c-fondo); }
.en-reloj i { position: absolute; inset: auto 0 0; height: 4px; background: var(--c-acento); transform-origin: left; transition: transform .25s linear; }
.en-reloj strong { margin-right: auto; font: 700 1.7rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.en-reloj button { display: grid; place-items: center; min-width: 44px; height: 40px; padding: 0 10px; border: 0; border-radius: var(--c-r-sm); background: color-mix(in srgb, var(--c-fondo) 14%, transparent); color: inherit; font: 600 var(--c-fs-sm)/1 var(--c-font-texto); cursor: pointer; }
.en-pie { margin-right: auto; align-self: center; color: var(--ui-text); font-size: var(--ui-fs-small); font-weight: 600; }
.en-cierre { display: grid; gap: var(--c-sp-5); }
.en-res { margin: 0; color: var(--c-texto-2); font-size: var(--c-fs-md); }
.en-res strong { color: var(--c-ok); font: 700 2.6rem/1 var(--c-font-titulo); }
.en-cierre fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
.en-cierre legend { margin-bottom: 10px; padding: 0; color: var(--c-titulo); font-weight: 600; }
.en-esf { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 6px; }
.en-esf button { min-width: 0; border-width: 1px; border-radius: var(--c-r-sm); }
.en-esf button.on { border-color: var(--c-acento); background: var(--c-acento); color: var(--c-fondo); }
.en-esc { display: flex; justify-content: space-between; margin-top: 6px; color: var(--c-texto-3); font-size: var(--c-fs-sm); }
@media (max-width: 720px) {
  .en-lista li { grid-template-columns: minmax(0, 1fr) auto; }
  .en-txt { grid-column: 1 / -1; }
}
@media (max-width: 420px) { .en-esf { grid-template-columns: repeat(5, minmax(0, 1fr)); } .en-lista li { grid-template-columns: minmax(0, 1fr); } }
</style>
