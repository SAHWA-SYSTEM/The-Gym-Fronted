<script setup lang="ts">
import { tr } from './coachTextos'
// Calculadora del entrenador con los datos del socio ya puestos: cargas de trabajo (1RM), composición y pulso.
import { computed, reactive, ref } from 'vue'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import { cargaPara, imc, unaRep, zonasPulso } from './calculosSocio'

const props = defineProps<{ nombre: string; peso: number | null; altura: number | null; edad: number | null; records: Array<{ ejercicio: string; peso: number | null; reps: number }> }>()
const emit = defineEmits<{ cerrar: [] }>()

type Vista = 'cargas' | 'imc' | 'pulso'
const VISTAS: Array<{ k: Vista; l: string }> = [{ k: 'cargas', l: tr('Cargas') }, { k: 'imc', l: tr('Peso e IMC') }, { k: 'pulso', l: tr('Zonas de pulso') }]
const vista = ref<Vista>('cargas')
const conCarga = computed(() => {
  const m = new Map<string, { ejercicio: string; peso: number; reps: number }>()
  for (const r of props.records) {
    if (!r.peso) continue
    const previo = m.get(r.ejercicio)
    if (!previo || unaRep(r.peso, r.reps) > unaRep(previo.peso, previo.reps)) m.set(r.ejercicio, { ...r, peso: r.peso })
  }
  return [...m.values()].slice(0, 8)
})
const c = reactive({ peso: conCarga.value[0]?.peso ?? null as number | null, reps: conCarga.value[0]?.reps ?? null as number | null })
const elegido = ref(conCarga.value[0]?.ejercicio || '')
const tomar = (r: { ejercicio: string; peso: number; reps: number }) => { elegido.value = r.ejercicio; c.peso = r.peso; c.reps = r.reps }
const rm = computed(() => unaRep(Number(c.peso) || 0, Number(c.reps) || 0))
const TRABAJO = [
  { uso: tr('Fuerza'), reps: 3 }, { uso: tr('Fuerza'), reps: 5 }, { uso: tr('Músculo'), reps: 8 }, { uso: tr('Músculo'), reps: 10 }, { uso: tr('Músculo'), reps: 12 }, { uso: tr('Resistencia'), reps: 15 },
]
const d = reactive({ peso: props.peso, altura: props.altura, edad: props.edad })
const indice = computed(() => imc(Number(d.peso) || null, Number(d.altura) || null))
const RANGOS = { bajo: { l: tr('Por debajo del rango'), t: 'warn' }, normal: { l: tr('En rango'), t: 'ok' }, sobrepeso: { l: tr('Por encima del rango'), t: 'warn' }, obesidad: { l: tr('Muy por encima del rango'), t: 'off' } }
const pulso = computed(() => zonasPulso(Number(d.edad) || null))
const ZONAS = [tr('Calentar y recuperar'), tr('Quemar grasa, ritmo cómodo'), tr('Mejorar condición'), tr('Esfuerzo fuerte'), tr('Máximo, intervalos cortos')]
</script>

<template>
  <FfDialogo :titulo="tr('Calculadora')" :subtitulo="nombre" ancho="md" @cerrar="emit('cerrar')">
    <div class="coach cc">
      <div class="c-tabs" role="tablist" :aria-label="tr('Tipo de cálculo')">
        <button v-for="v in VISTAS" :key="v.k" type="button" role="tab" :class="{ on: vista === v.k }" :aria-selected="vista === v.k" @click="vista = v.k">{{ v.l }}</button>
      </div>

      <template v-if="vista === 'cargas'">
        <div v-if="conCarga.length" class="c-chips" role="group" :aria-label="tr('Sus récords')">
          <button v-for="r in conCarga" :key="r.ejercicio" type="button" class="c-chip" :class="{ on: elegido === r.ejercicio }" @click="tomar(r)">{{ r.ejercicio }}</button>
        </div>
        <div class="cc-dos">
          <label class="c-label">{{ tr('Carga levantada (kg)') }}<input v-model.number="c.peso" class="c-input" type="number" min="0" step="0.5" inputmode="decimal" @input="elegido = ''" /></label>
          <label class="c-label">{{ tr('Repeticiones') }}<input v-model.number="c.reps" class="c-input" type="number" min="1" max="20" inputmode="numeric" @input="elegido = ''" /></label>
        </div>
        <template v-if="rm">
          <p class="cc-grande"><strong>{{ Math.round(rm) }}</strong> kg<span>{{ tr('máximo estimado a una repetición') }}</span></p>
          <ul class="cc-lista">
            <li v-for="t in TRABAJO" :key="t.reps"><span>{{ t.reps }} {{ tr('repeticiones') }}</span><small>{{ t.uso }}</small><b>{{ cargaPara(rm, t.reps) }} kg</b></li>
          </ul>
          <p class="cc-nota">{{ tr('Las cargas van a pasos de 2.5 kg. Con más de 12 repeticiones la estimación pierde precisión.') }}</p>
        </template>
        <p v-else class="cc-nota">{{ tr('Escribe una serie que haya hecho para calcular con cuánto trabajar.') }}</p>
      </template>

      <template v-else-if="vista === 'imc'">
        <div class="cc-dos">
          <label class="c-label">{{ tr('Peso (kg)') }}<input v-model.number="d.peso" class="c-input" type="number" step="0.1" inputmode="decimal" /></label>
          <label class="c-label">{{ tr('Altura (cm)') }}<input v-model.number="d.altura" class="c-input" type="number" inputmode="numeric" /></label>
        </div>
        <template v-if="indice">
          <p class="cc-grande"><strong>{{ indice.valor }}</strong> {{ tr('IMC') }}<span class="c-tag" :class="RANGOS[indice.rango].t">{{ RANGOS[indice.rango].l }}</span></p>
          <p class="cc-nota">{{ tr('Para su altura, el rango saludable va de') }} {{ indice.sano[0] }} a {{ indice.sano[1] }} {{ tr('kg. El IMC no distingue músculo de grasa: compáralo con sus medidas.') }}</p>
        </template>
        <p v-else class="cc-nota">{{ tr('Faltan el peso o la altura. Regístralos en Progreso para tenerlos siempre aquí.') }}</p>
      </template>

      <template v-else>
        <label class="c-label cc-edad">{{ tr('Edad') }}<input v-model.number="d.edad" class="c-input" type="number" min="10" max="100" inputmode="numeric" /></label>
        <template v-if="pulso">
          <p class="cc-grande"><strong>{{ pulso.max }}</strong> {{ tr('lpm') }}<span>{{ tr('pulso máximo estimado') }}</span></p>
          <ul class="cc-lista">
            <li v-for="(z, i) in pulso.zonas" :key="z.pct"><span>{{ ZONAS[i] }}</span><small>{{ z.pct }}</small><b>{{ z.a }}–{{ z.b }} {{ tr('lpm') }}</b></li>
          </ul>
        </template>
        <p v-else class="cc-nota">{{ tr('Escribe la edad para ver sus zonas.') }}</p>
      </template>
    </div>
    <template #pie><FfButton variante="secundario" @click="emit('cerrar')">{{ tr('Cerrar') }}</FfButton></template>
  </FfDialogo>
</template>

<style scoped>
.cc { display: grid; gap: var(--c-sp-4); }
.cc .c-tabs { margin: 0; }
.cc-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-3); }
.cc-edad { max-width: 180px; }
.cc-grande { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; margin: 0; color: var(--c-texto-2); }
.cc-grande strong { color: var(--c-titulo); font: 700 2.8rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.cc-grande span { margin-left: 6px; font-size: var(--c-fs-sm); }
.cc-lista { margin: 0; padding: 0; list-style: none; }
.cc-lista li { display: grid; grid-template-columns: minmax(0, 1fr) auto 96px; align-items: center; gap: var(--c-sp-3); min-height: 46px; border-top: 1px solid var(--c-borde); color: var(--c-texto); font-size: var(--c-fs-md); }
.cc-lista small { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.cc-lista b { color: var(--c-titulo); text-align: right; font-variant-numeric: tabular-nums; }
.cc-nota { margin: 0; color: var(--c-texto-3); font-size: var(--c-fs-sm); line-height: 1.5; }
</style>
