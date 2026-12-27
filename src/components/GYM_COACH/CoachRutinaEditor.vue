<script setup lang="ts">
import { tr } from './coachTextos'
// Editor amplio de rutinas por pasos: 1) datos, 2) días y ejercicios, 3) revisar.
// A la derecha, vista previa en vivo de cómo la verá el socio en su app (CoachPlanVista).
// Quien lo usa guarda: recibe el evento `guardar` y responde con `listo()` o un error.
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import CoachPlanEditor from './CoachPlanEditor.vue'
import CoachPlanVista from './CoachPlanVista.vue'
import CoachIcono from './CoachIcono.vue'
import { NIVELES, limpiarBorrador, plural, type Plan, type PlanBorrador } from './coachApi'
import { gruposDe } from './gruposMusculares'

const props = defineProps<{ editando: boolean; guardando: boolean; error: string; guardado: boolean }>()
const borrador = defineModel<PlanBorrador>({ required: true })
const emit = defineEmits<{ cerrar: []; guardar: [] }>()

const PASOS = [
  { n: 1, t: tr('Datos'), d: tr('Nombre, objetivo y nivel') },
  { n: 2, t: tr('Días y ejercicios'), d: tr('Qué hace cada día') },
  { n: 3, t: tr('Revisar'), d: tr('Cómo la verá el socio') },
] as const
const paso = ref(1)
const errorPaso = ref('')
const verPrevia = ref(false) // en pantallas angostas la vista previa se abre aparte

const limpio = computed(() => limpiarBorrador(borrador.value))
const totalEj = computed(() => limpio.value.bloques.reduce((s, b) => s + b.ejercicios.length, 0))
const grupos = computed(() => gruposDe(limpio.value.bloques))
// Objeto con la forma de un Plan para reutilizar la misma vista que ve el socio.
const previa = computed<Plan>(() => ({
  id: 0, nombre: borrador.value.nombre.trim() || tr('Rutina sin nombre'), objetivo: borrador.value.objetivo.trim() || null,
  nivel: borrador.value.nivel || null, descripcion: borrador.value.descripcion.trim() || null, duracion_semanas: borrador.value.duracion_semanas,
  fecha_inicio: null, fecha_fin: null, estado: 'activo', es_plantilla: true, plantilla_id: null,
  bloques: borrador.value.bloques.map((b, i) => ({ ...b, nombre: b.nombre.trim() || tr('Día {0}', i + 1), ejercicios: b.ejercicios.filter((e) => e.nombre.trim()) })),
  dias_por_semana: borrador.value.bloques.length, ejercicios: totalEj.value, actualizado: '', registros: [], sesiones_semana: 0, adherencia: null, ultima_sesion: null,
}))

const validar = (n: number) => {
  if (n >= 1 && borrador.value.nombre.trim().length < 3) return { paso: 1, msg: tr('Ponle un nombre de al menos 3 letras.') }
  if (n >= 2 && limpio.value.bloques.some((b) => !b.ejercicios.length)) return { paso: 2, msg: tr('Cada día necesita al menos un ejercicio con nombre.') }
  return null
}
const cuerpo = ref<HTMLElement | null>(null)
const irA = async (n: number) => {
  if (n > paso.value) {
    const e = validar(n - 1)
    if (e) { errorPaso.value = e.msg; paso.value = e.paso; return }
  }
  errorPaso.value = ''
  paso.value = n
  await nextTick()
  cuerpo.value?.scrollTo({ top: 0 })
}
const guardar = () => {
  const e = validar(3)
  if (e) { errorPaso.value = e.msg; paso.value = e.paso; return }
  errorPaso.value = ''
  emit('guardar')
}
const cerrar = () => { if (!props.guardando) emit('cerrar') }
const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (verPrevia.value) verPrevia.value = false; else cerrar() } }
onMounted(() => window.addEventListener('keydown', alTeclear))
onUnmounted(() => window.removeEventListener('keydown', alTeclear))
</script>

<template>
  <div class="c-modal-wrap coach re-wrap" @click.self="cerrar">
    <form class="c-modal re" role="dialog" aria-modal="true" :aria-label="editando ? tr('Editar rutina') : tr('Nueva rutina')" @submit.prevent="paso < 3 ? irA(paso + 1) : guardar()">
      <header class="re-head">
        <div class="re-tit">
          <span class="c-eyebrow">{{ editando ? tr('Editar rutina') : tr('Nueva rutina') }}</span>
          <h2>{{ borrador.nombre.trim() || tr('Rutina sin nombre') }}</h2>
        </div>
        <ol class="re-pasos" :aria-label="tr('Pasos')">
          <li v-for="p in PASOS" :key="p.n">
            <button type="button" :class="{ on: paso === p.n, hecho: paso > p.n }" :aria-current="paso === p.n ? 'step' : undefined" @click="irA(p.n)">
              <span class="re-n"><CoachIcono v-if="paso > p.n" d="M20 6 9 17l-5-5" :tam="14" /><template v-else>{{ p.n }}</template></span>
              <span class="re-pt"><b>{{ p.t }}</b><small>{{ p.d }}</small></span>
            </button>
          </li>
        </ol>
        <button type="button" class="c-x" :aria-label="tr('Cerrar')" :disabled="guardando" @click="cerrar">×</button>
      </header>

      <div class="re-cuerpo">
        <div ref="cuerpo" class="re-editor">
          <div v-if="errorPaso || error" class="c-error" role="alert">{{ errorPaso || error }}</div>
          <Transition name="re-paso" mode="out-in">
            <section v-if="paso === 1" key="1" class="re-sec">
              <h3>{{ tr('Datos de la rutina') }}</h3>
              <p class="re-ayuda">{{ editando ? tr('Los planes que ya asignaste no cambian al editar la plantilla.') : tr('Se guarda en tu biblioteca para asignarla cuando quieras.') }}</p>
              <CoachPlanEditor v-model="borrador" seccion="general" />
            </section>
            <section v-else-if="paso === 2" key="2" class="re-sec">
              <h3>{{ tr('Días y ejercicios') }}</h3>
              <p class="re-ayuda">{{ tr('Hasta 7 días. Abre cada día para capturar sus ejercicios.') }}</p>
              <CoachPlanEditor v-model="borrador" seccion="dias" />
            </section>
            <section v-else key="3" class="re-sec">
              <h3>{{ tr('Revisar') }}</h3>
              <div class="re-resumen">
                <div><b>{{ borrador.bloques.length }}</b><span>{{ borrador.bloques.length === 1 ? tr('día') : tr('días') }} {{ tr('por semana') }}</span></div>
                <div><b>{{ totalEj }}</b><span>{{ totalEj === 1 ? tr('ejercicio') : tr('ejercicios') }}</span></div>
                <div><b>{{ borrador.duracion_semanas || '—' }}</b><span>{{ tr('semanas') }}</span></div>
                <div><b class="sm">{{ borrador.nivel ? NIVELES[borrador.nivel] : '—' }}</b><span>{{ tr('nivel') }}</span></div>
              </div>
              <div class="re-grupos">
                <span class="re-lbl">{{ tr('Grupos musculares') }}</span>
                <div v-if="grupos.length" class="re-chips"><span v-for="g in grupos" :key="g" class="c-tag">{{ g }}</span></div>
                <small v-else>{{ tr('No se reconocieron grupos por el nombre de los ejercicios.') }}</small>
              </div>
              <ul class="re-dias">
                <li v-for="(b, i) in limpio.bloques" :key="i"><b>{{ b.nombre || tr('Día {0}', i + 1) }}</b><span>{{ plural(b.ejercicios.length, 'ejercicio') }}</span></li>
              </ul>
              <button type="button" class="c-btn sm re-ver-previa" @click="verPrevia = true">{{ tr('Ver cómo la verá el socio') }}</button>
            </section>
          </Transition>
        </div>

        <aside class="re-previa" :class="{ abierta: verPrevia }" :aria-label="tr('Vista previa para el socio')">
          <div class="re-previa-head">
            <span class="re-lbl">{{ tr('Así la verá el socio') }}</span>
            <button type="button" class="c-btn sm ghost re-previa-x" @click="verPrevia = false">{{ tr('Cerrar') }}</button>
          </div>
          <div class="re-tel">
            <div class="re-tel-top"><b>{{ previa.nombre }}</b><small v-if="grupos.length">{{ grupos.join(' · ') }}</small></div>
            <CoachPlanVista :key="previa.bloques.length" :plan="previa" compacto />
          </div>
        </aside>
      </div>

      <footer class="re-pie">
        <button v-if="paso > 1" type="button" class="c-btn" :disabled="guardando" @click="irA(paso - 1)">{{ tr('Atrás') }}</button>
        <button v-else type="button" class="c-btn" :disabled="guardando" @click="cerrar">{{ tr('Cancelar') }}</button>
        <span class="re-pie-txt">{{ tr('Paso') }} {{ paso }} {{ tr('de 3') }}</span>
        <button v-if="paso < 3" type="submit" class="c-btn primary">{{ tr('Siguiente') }}</button>
        <button v-else type="submit" class="c-btn primary re-guardar" :disabled="guardando || guardado">
          <span v-if="guardado" class="c-ok-anim" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg></span>
          <span v-else-if="guardando" class="c-spinner"></span>
          {{ guardado ? tr('Guardada') : guardando ? tr('Guardando…') : tr('Guardar rutina') }}
        </button>
      </footer>
    </form>
  </div>
</template>

<style scoped>
.re-wrap { padding: clamp(0px, 2vw, 24px); }
.re { display: flex; flex-direction: column; width: min(1240px, 100%); max-width: none; height: min(900px, 100%); max-height: none; padding: 0; overflow: hidden; }
.re-head { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--c-sp-5); padding: var(--c-sp-4) var(--c-sp-5); border-bottom: 1px solid var(--c-borde); }
.re-tit { min-width: 0; }
.re-tit .c-eyebrow { margin: 0; }
.re-tit h2 { margin: 4px 0 0; color: var(--c-titulo); font: 600 1.4rem/1.2 var(--c-font-titulo); text-transform: none; letter-spacing: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.re-pasos { display: flex; gap: var(--c-sp-1); margin: 0; padding: 0; list-style: none; }
.re-pasos button { display: flex; align-items: center; gap: var(--c-sp-2); padding: var(--c-sp-2) var(--c-sp-3); border: 0; border-radius: var(--c-r-md); background: transparent; color: var(--c-texto-3); font: inherit; text-align: left; cursor: pointer; transition: transform var(--c-dur-1) var(--c-ease-press); }
.re-pasos button:active { transform: scale(.97); }
.re-pasos button:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 1px; }
.re-pasos button.on { background: var(--c-s3); color: var(--c-titulo); }
.re-n { display: grid; place-items: center; width: 26px; height: 26px; flex: none; border: 1px solid var(--c-borde-fuerte); border-radius: 50%; font: 700 .85rem/1 var(--c-font-titulo); }
.re-pasos .on .re-n { border-color: var(--c-acento); background: var(--c-acento); color: var(--c-fondo); }
.re-pasos .hecho .re-n { border-color: var(--c-ok); background: var(--c-ok); color: var(--c-fondo); }
.re-pt { display: grid; }
.re-pt b { font-size: var(--c-fs-sm); }
.re-pt small { color: var(--c-texto-3); font-size: .78rem; }

.re-cuerpo { display: grid; grid-template-columns: minmax(0, 1fr) 380px; flex: 1; min-height: 0; }
.re-editor { min-height: 0; overflow-y: auto; padding: var(--c-sp-5); overscroll-behavior: contain; }
.re-sec h3 { margin: 0; color: var(--c-titulo); font: 600 1.25rem/1.25 var(--c-font-titulo); text-transform: none; letter-spacing: 0; }
.re-ayuda { margin: var(--c-sp-1) 0 var(--c-sp-4); color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.re-resumen { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: var(--c-sp-4) 0; border: 1px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s3); }
.re-resumen > div { display: grid; gap: 2px; padding: var(--c-sp-3) var(--c-sp-4); }
.re-resumen > div + div { border-left: 1px solid var(--c-borde); }
.re-resumen b { color: var(--c-titulo); font: 700 1.7rem/1 var(--c-font-titulo); }
.re-resumen b.sm { font-size: 1.05rem; padding-top: 6px; }
.re-resumen span { color: var(--c-texto-3); font-size: var(--c-fs-xs); }
.re-lbl { color: var(--c-texto-3); font-size: var(--c-fs-sm); font-weight: 600; text-transform: none; letter-spacing: 0; }
.re-grupos { display: grid; gap: var(--c-sp-2); margin-bottom: var(--c-sp-4); }
.re-grupos small { color: var(--c-texto-3); }
.re-chips { display: flex; flex-wrap: wrap; gap: var(--c-sp-1); }
.re-dias { display: grid; gap: var(--c-sp-1); margin: 0 0 var(--c-sp-4); padding: 0; list-style: none; }
.re-dias li { display: flex; justify-content: space-between; gap: var(--c-sp-3); padding: var(--c-sp-3) var(--c-sp-4); border-radius: var(--c-r-sm); background: var(--c-s3); }
.re-dias b { color: var(--c-titulo); }
.re-dias span { color: var(--c-texto-3); font-size: var(--c-fs-sm); white-space: nowrap; }
.re-ver-previa { display: none; }

.re-previa { min-height: 0; overflow-y: auto; padding: var(--c-sp-5); border-left: 1px solid var(--c-borde); background: var(--c-fondo); }
.re-previa-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--c-sp-3); }
.re-previa-x { display: none; }
.re-tel { padding: var(--c-sp-4); border: 6px solid var(--c-s3); border-radius: 32px; background: var(--c-s1); }
.re-tel-top { display: grid; gap: 2px; margin-bottom: var(--c-sp-3); padding-bottom: var(--c-sp-3); border-bottom: 1px solid var(--c-borde); }
.re-tel-top b { color: var(--c-titulo); font: 600 1.2rem/1.2 var(--c-font-titulo); text-transform: none; letter-spacing: 0; overflow-wrap: anywhere; }
.re-tel-top small { color: var(--c-acento); font-size: var(--c-fs-xs); font-weight: 700; }

.re-pie { display: flex; align-items: center; gap: var(--c-sp-3); padding: var(--c-sp-3) var(--c-sp-5); border-top: 1px solid var(--c-borde); }
.re-pie-txt { flex: 1; color: var(--c-texto-3); font-size: var(--c-fs-sm); text-align: center; }
.re-pie .c-btn { min-height: 44px; min-width: 120px; }
.re-guardar { min-width: 170px !important; }

.re-paso-enter-active, .re-paso-leave-active { transition: opacity var(--c-dur-2) var(--c-ease), transform var(--c-dur-2) var(--c-ease); }
.re-paso-enter-from { opacity: 0; transform: translate3d(16px, 0, 0); }
.re-paso-leave-to { opacity: 0; transform: translate3d(-16px, 0, 0); }

@media (max-width: 1100px) {
  .re-pt small { display: none; }
}
@media (max-width: 900px) {
  .re-wrap { padding: 0; }
  .re { height: 100%; border-radius: 0; }
  .re-head { grid-template-columns: minmax(0, 1fr) auto; gap: var(--c-sp-3); padding: var(--c-sp-3) var(--c-sp-4); }
  .re-pasos { grid-column: 1 / -1; grid-row: 2; }
  .re-pasos li { flex: 1; }
  .re-pasos button { width: 100%; justify-content: center; }
  .re-cuerpo { grid-template-columns: minmax(0, 1fr); position: relative; }
  .re-editor { padding: var(--c-sp-4); }
  .re-ver-previa { display: inline-flex; }
  .re-previa { position: absolute; inset: 0; z-index: 2; border-left: 0; opacity: 0; pointer-events: none; transform: translate3d(0, 16px, 0); transition: opacity var(--c-dur-2), transform var(--c-dur-2) var(--c-ease); }
  .re-previa.abierta { opacity: 1; pointer-events: auto; transform: none; }
  .re-previa-x { display: inline-flex; }
  .re-pie { padding: var(--c-sp-3) var(--c-sp-4); }
  .re-pie .c-btn { min-width: 0; flex: 1; }
  .re-pie-txt { display: none; }
}
@media (max-width: 560px) {
  .re-pt { display: none; }
  .re-resumen { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .re-resumen > div:nth-child(3) { border-left: 0; border-top: 1px solid var(--c-borde); }
  .re-resumen > div:nth-child(4) { border-top: 1px solid var(--c-borde); }
}
@media (prefers-reduced-motion: reduce) {
  .re-paso-enter-active, .re-paso-leave-active, .re-previa { transition: none; }
}
</style>
