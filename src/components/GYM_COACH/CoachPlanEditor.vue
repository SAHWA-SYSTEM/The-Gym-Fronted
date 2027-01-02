<script setup lang="ts">
import FfSelector from '@/components/ui/FfSelector.vue'
import { tr } from './coachTextos'
// Editor de una rutina / plan: datos generales y días (bloques) con sus ejercicios.
// Trabaja sobre el borrador recibido por v-model (se modifica en sitio); quien lo usa decide cómo guardarlo.
import { computed, onMounted, ref } from 'vue'
import CoachCatalogo, { type EjercicioElegido } from './CoachCatalogo.vue'
import { biblioteca, cargarBiblioteca, GRUPOS } from './bibliotecaEjercicios'
import { DIAS_SEMANA, NIVELES, bloqueVacio, ejercicioVacio, plural, type PlanBorrador, opcionesDe } from './coachApi'

const plan = defineModel<PlanBorrador>({ required: true })
// Sección a mostrar: el editor por pasos de Rutinas muestra una a la vez; el resto del panel, ambas.
withDefaults(defineProps<{ seccion?: 'todo' | 'general' | 'dias' }>(), { seccion: 'todo' })
const abierto = ref(0)
// Sugerencias de nombres desde la biblioteca del gimnasio (si falla, el campo sigue siendo texto libre).
onMounted(() => { void cargarBiblioteca().catch(() => {}) })

const agregarDia = () => {
  if (plan.value.bloques.length >= 7) return
  plan.value.bloques.push(bloqueVacio(plan.value.bloques.length + 1))
  abierto.value = plan.value.bloques.length - 1
}
const quitarDia = (i: number) => {
  if (plan.value.bloques.length <= 1) return
  plan.value.bloques.splice(i, 1)
  abierto.value = Math.max(0, Math.min(abierto.value, plan.value.bloques.length - 1))
}
const duplicarDia = (i: number) => {
  if (plan.value.bloques.length >= 7) return
  const copia = JSON.parse(JSON.stringify(plan.value.bloques[i]))
  copia.nombre = tr('{0} (copia)', copia.nombre)
  copia.dia = null
  plan.value.bloques.splice(i + 1, 0, copia)
  abierto.value = i + 1
}
const moverDia = (i: number, d: -1 | 1) => {
  const j = i + d
  const b = plan.value.bloques
  if (j < 0 || j >= b.length) return
  const tmp = b[i]!
  b[i] = b[j]!
  b[j] = tmp
  abierto.value = j
}
const agregarEjercicio = (i: number) => {
  const b = plan.value.bloques[i]
  if (b && b.ejercicios.length < 20) b.ejercicios.push(ejercicioVacio())
}
// Catálogo ilustrado: agrega varios de una vez y ocupa primero los renglones vacíos.
const catalogoDe = ref<number | null>(null)
const lugares = computed(() => (catalogoDe.value === null ? 0 : 20 - (plan.value.bloques[catalogoDe.value]?.ejercicios.filter((e) => e.nombre.trim()).length ?? 0)))
const agregarElegidos = (items: EjercicioElegido[]) => {
  const b = catalogoDe.value === null ? null : plan.value.bloques[catalogoDe.value]
  if (b) b.ejercicios = [...b.ejercicios.filter((e) => e.nombre.trim()), ...items.map((x) => ({ ...ejercicioVacio(), nombre: x.nombre.slice(0, 80) }))].slice(0, 20)
  catalogoDe.value = null
}
const quitarEjercicio = (i: number, k: number) => {
  const b = plan.value.bloques[i]
  if (b && b.ejercicios.length > 1) b.ejercicios.splice(k, 1)
}
const moverEjercicio = (i: number, k: number, d: -1 | 1) => {
  const e = plan.value.bloques[i]?.ejercicios
  if (!e) return
  const j = k + d
  if (j < 0 || j >= e.length) return
  const tmp = e[k]!
  e[k] = e[j]!
  e[j] = tmp
}
const diasUsados = (i: number) => new Set(plan.value.bloques.filter((_, j) => j !== i).map((b) => b.dia).filter(Boolean))
</script>

<template>
  <div class="pe">
    <datalist id="coach-biblioteca"><option v-for="b in biblioteca.lista" :key="b.id" :value="b.nombre">{{ GRUPOS[b.grupo] || b.grupo }}</option></datalist>
    <!-- Datos generales -->
    <div v-if="seccion !== 'dias'" class="pe-general">
      <label class="c-label pe-wide">{{ tr('Nombre de la rutina *') }}
        <input v-model="plan.nombre" class="c-input" maxlength="120" :placeholder="tr('Ej. Hipertrofia · 4 días')" />
      </label>
      <label class="c-label">{{ tr('Objetivo') }}
        <input v-model="plan.objetivo" class="c-input" maxlength="160" :placeholder="tr('Ej. Ganar masa muscular')" />
      </label>
      <div class="c-label">{{ tr('Nivel') }}
        <FfSelector v-model="plan.nivel" :opciones="opcionesDe(NIVELES, tr('Sin especificar'))" :etiqueta="tr('Nivel')" />
      </div>
      <label class="c-label">{{ tr('Duración (semanas)') }}
        <input v-model.number="plan.duracion_semanas" class="c-input" type="number" min="1" max="52" inputmode="numeric" />
      </label>
      <label class="c-label pe-wide">{{ tr('Indicaciones generales') }}
        <textarea v-model="plan.descripcion" class="c-textarea" maxlength="1500" rows="2" :placeholder="tr('Calentamiento, técnica, progresión de cargas…')" />
      </label>
    </div>

    <!-- Días -->
    <template v-if="seccion !== 'general'">
    <div class="pe-days-head">
      <strong>{{ tr('Días de entrenamiento') }} <span class="c-tag">{{ plan.bloques.length }}/7</span></strong>
      <button type="button" class="c-btn sm soft" :disabled="plan.bloques.length >= 7" @click="agregarDia">
        <svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>{{ tr('Agregar día') }}
      </button>
    </div>

    <div class="pe-days">
      <article v-for="(b, i) in plan.bloques" :key="i" class="pe-day" :class="{ open: abierto === i }">
        <header class="pe-day-head" @click="abierto = abierto === i ? -1 : i">
          <span class="pe-day-n">{{ i + 1 }}</span>
          <div class="grow">
            <strong>{{ b.nombre || tr('Día {0}', i + 1) }}</strong>
            <small>{{ b.dia ? DIAS_SEMANA.find((d) => d.k === b.dia)?.l + ' · ' : '' }}{{ plural(b.ejercicios.filter((e) => e.nombre.trim()).length, 'ejercicio') }}</small>
          </div>
          <div class="pe-day-tools" @click.stop>
            <button type="button" class="c-btn icon ghost" :title="tr('Subir')" :aria-label="tr('Subir')" :disabled="i === 0" @click="moverDia(i, -1)"><svg class="i" viewBox="0 0 24 24"><path d="m18 15-6-6-6 6" /></svg></button>
            <button type="button" class="c-btn icon ghost" :title="tr('Bajar')" :aria-label="tr('Bajar')" :disabled="i === plan.bloques.length - 1" @click="moverDia(i, 1)"><svg class="i" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg></button>
            <button type="button" class="c-btn icon ghost" :title="tr('Duplicar')" :aria-label="tr('Duplicar')" :disabled="plan.bloques.length >= 7" @click="duplicarDia(i)"><svg class="i" viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg></button>
            <button type="button" class="c-btn icon ghost danger" :title="tr('Quitar día')" :aria-label="tr('Quitar día')" :disabled="plan.bloques.length <= 1" @click="quitarDia(i)"><svg class="i" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg></button>
          </div>
          <svg class="i pe-caret" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>
        </header>

        <div v-if="abierto === i" class="pe-day-body">
          <div class="pe-day-meta">
            <label class="c-label">{{ tr('Nombre del día') }}
              <input v-model="b.nombre" class="c-input" maxlength="80" :placeholder="tr('Ej. Pierna y glúteo')" />
            </label>
            <div class="c-label">{{ tr('Día sugerido (opcional)') }}
              <div class="c-chips">
                <button type="button" class="c-chip" :class="{ on: !b.dia }" @click="b.dia = null">{{ tr('Libre') }}</button>
                <button v-for="d in DIAS_SEMANA" :key="d.k" type="button" class="c-chip" :class="{ on: b.dia === d.k }"
                  :disabled="diasUsados(i).has(d.k)" @click="b.dia = d.k">{{ d.c }}</button>
              </div>
            </div>
          </div>

          <div class="pe-ex-list">
            <div v-for="(e, k) in b.ejercicios" :key="k" class="pe-ex" data-fito-renglon="ejercicio">
              <span class="pe-ex-n">{{ k + 1 }}</span>
              <div class="pe-ex-fields">
                <input v-model="e.nombre" class="c-input pe-ex-name" maxlength="80" list="coach-biblioteca" autocomplete="off" :placeholder="tr('Ejercicio (p. ej. Sentadilla libre)')" :aria-label="tr('Ejercicio {0}', k + 1)" />
                <label class="pe-mini">{{ tr('Series') }}<input v-model.number="e.series" class="c-input" type="number" min="1" max="20" inputmode="numeric" /></label>
                <label class="pe-mini">Reps<input v-model="e.repeticiones" class="c-input" maxlength="20" placeholder="10-12" /></label>
                <label class="pe-mini">{{ tr('Carga') }}<input v-model="e.carga" class="c-input" maxlength="30" placeholder="60 kg" /></label>
                <label class="pe-mini">{{ tr('Descanso') }}<input v-model="e.descanso" class="c-input" maxlength="20" placeholder="90 s" /></label>
                <input v-model="e.notas" class="c-input pe-ex-notes" maxlength="200" :placeholder="tr('Nota técnica (opcional)')" />
              </div>
              <div class="pe-ex-tools">
                <button type="button" class="c-btn icon ghost" :title="tr('Subir')" :aria-label="tr('Subir')" :disabled="k === 0" @click="moverEjercicio(i, k, -1)"><svg class="i" viewBox="0 0 24 24"><path d="m18 15-6-6-6 6" /></svg></button>
                <button type="button" class="c-btn icon ghost" :title="tr('Bajar')" :aria-label="tr('Bajar')" :disabled="k === b.ejercicios.length - 1" @click="moverEjercicio(i, k, 1)"><svg class="i" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg></button>
                <button type="button" class="c-btn icon ghost danger" :title="tr('Quitar')" :aria-label="tr('Quitar')" :disabled="b.ejercicios.length <= 1" @click="quitarEjercicio(i, k)"><svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
              </div>
            </div>
          </div>
          <div class="pe-mas">
            <button type="button" class="c-btn soft" :disabled="b.ejercicios.filter((e) => e.nombre.trim()).length >= 20" @click="catalogoDe = i">{{ tr('Elegir del catálogo') }}</button>
            <button type="button" class="c-btn" :disabled="b.ejercicios.length >= 20" @click="agregarEjercicio(i)">{{ tr('Escribir otro') }}</button>
          </div>
        </div>
      </article>
    </div>
    </template>
    <CoachCatalogo v-if="catalogoDe !== null" :accion="tr('Agregar al día')" :maximo="lugares" @cerrar="catalogoDe = null" @elegir="agregarElegidos" />
  </div>
</template>

<style scoped>
.pe { display: grid; gap: var(--c-sp-4); }
.pe-general { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--c-sp-4); }
.pe-wide { grid-column: 1 / -1; }
.pe-days-head { display: flex; align-items: center; justify-content: space-between; gap: var(--c-sp-3); }
.pe-days-head strong { display: inline-flex; align-items: center; gap: 8px; color: var(--c-titulo); }
.pe-days { display: grid; gap: var(--c-sp-3); }
.pe-day { border: 1px solid var(--c-borde); border-radius: var(--c-r-md); background: var(--c-s1); }
.pe-day.open { border-color: var(--c-borde-fuerte); }
.pe-day-head { display: flex; align-items: center; gap: var(--c-sp-3); padding: var(--c-sp-3) var(--c-sp-4); cursor: pointer; }
.pe-day-head .grow { flex: 1; min-width: 0; display: grid; gap: 2px; }
.pe-day-head strong { color: var(--c-titulo); font-size: 1.05rem; line-height: 1.3; overflow-wrap: anywhere; }
.pe-day-head small { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.pe-day-n { display: grid; place-items: center; width: 38px; height: 38px; flex: none; border-radius: 50%; background: var(--c-s3); color: var(--c-acento); font: 700 1.05rem/1 var(--c-font-titulo); }
.pe-day-tools { display: flex; gap: 2px; }
.pe-caret { flex: none; color: var(--c-texto-3); transition: transform .25s; }
.pe-day.open .pe-caret { transform: rotate(180deg); }
.pe-day-body { display: grid; gap: var(--c-sp-4); padding: var(--c-sp-4); border-top: 1px solid var(--c-borde); }
.pe-day-meta { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: var(--c-sp-4); }
.pe-day-meta .c-chip { min-height: 38px; padding: 0 12px; }
.pe-day-meta .c-chip:disabled { opacity: .35; cursor: not-allowed; }
.pe-ex { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto; gap: var(--c-sp-3); align-items: start; padding: var(--c-sp-4) 0; border-top: 1px solid var(--c-borde); }
.pe-ex:first-child { padding-top: 0; border-top: 0; }
.pe-ex-n { padding-top: 12px; color: var(--c-acento); font: 700 1.1rem/1.2 var(--c-font-titulo); }
.pe-ex-fields { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--c-sp-3); min-width: 0; }
.pe-ex-name, .pe-ex-notes { grid-column: 1 / -1; }
.pe-ex-name { font-weight: 600; }
.pe-mini { display: grid; gap: 6px; color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.pe-ex-tools { display: flex; flex-direction: column; gap: 2px; }
.pe-mas { display: flex; flex-wrap: wrap; gap: var(--c-sp-2); }
@media (max-width: 720px) {
  .pe-general, .pe-day-meta { grid-template-columns: minmax(0, 1fr); }
  .pe-ex { grid-template-columns: 20px minmax(0, 1fr); }
  .pe-ex-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pe-ex-tools { grid-column: 2; flex-direction: row; justify-content: flex-end; }
  .pe-day-tools { display: none; }
  .pe-day.open .pe-day-tools { display: flex; order: 5; flex-basis: 100%; justify-content: flex-end; }
  .pe-day.open .pe-day-head { flex-wrap: wrap; }
  .pe-mas .c-btn { flex: 1 1 150px; }
}
</style>
