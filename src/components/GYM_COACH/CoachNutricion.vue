<script setup lang="ts">
import FfSelector from '@/components/ui/FfSelector.vue'
import { tr } from './coachTextos'
// Metas de alimentación del socio. Se guardan en el mismo plan que él ve en Nutrición (su menú no cambia)
// y le llegan como indicación. La sugerencia usa sus medidas reales; si falta alguna, se pide.
import { computed, reactive, ref } from 'vue'
import FfDialogo from '@/components/ui/FfDialogo.vue'
import FfButton from '@/components/ui/FfButton.vue'
import { emitirNotificacion } from '@/utils/notificacionesBus'
import { textoSeguro } from '@/utils/erroresApi'
import { coachApi, opcionesDe } from './coachApi'
import { agua, calorias, macros, tmb, type Actividad, type Estilo, type Genero, type Objetivo } from './calculosSocio'

export interface PlanNutricional { objetivo: string; estilo: string; comidas_por_dia: number; calorias_meta: number | null; agua_litros: number | null }
const props = defineProps<{ clienteId: number; nombre: string; plan: PlanNutricional | null; peso: number | null; altura: number | null; edad: number | null; caloriasIniciales?: number | null }>()
const emit = defineEmits<{ cerrar: []; guardado: [] }>()

const OBJETIVOS: Record<Objetivo, string> = { lose: tr('Bajar grasa'), maintain: tr('Mantener'), gain: tr('Ganar músculo') }
const ESTILOS: Record<Estilo, string> = { balanced: tr('Equilibrada'), highProtein: tr('Alta en proteína'), lowCarb: tr('Baja en carbohidratos'), keto: tr('Cetogénica'), mediterranean: tr('Mediterránea') }
const ACTIVIDADES: Record<Actividad, string> = { sedentary: tr('Casi sin ejercicio'), light: tr('1 a 3 días por semana'), moderate: tr('3 a 5 días por semana'), active: tr('6 a 7 días por semana'), veryActive: tr('Doble sesión o trabajo físico') }

const f = reactive({
  objetivo: (props.plan && props.plan.objetivo in OBJETIVOS ? props.plan.objetivo : 'maintain') as Objetivo,
  estilo: (props.plan && props.plan.estilo in ESTILOS ? props.plan.estilo : 'balanced') as Estilo,
  comidas: props.plan?.comidas_por_dia || 4,
  calorias: props.caloriasIniciales || props.plan?.calorias_meta || null as number | null,
  agua: props.plan?.agua_litros ?? agua(props.peso),
  indicaciones: '',
})
const d = reactive({ peso: props.peso, altura: props.altura, edad: props.edad, genero: 'male' as Genero, actividad: 'moderate' as Actividad })
const sugerencia = computed(() => calorias(tmb(Number(d.peso) || null, Number(d.altura) || null, Number(d.edad) || null, d.genero), d.actividad, f.objetivo))
const reparto = computed(() => (Number(f.calorias) >= 800 ? macros(Number(f.calorias), f.estilo) : null))
const usar = () => { if (sugerencia.value) { f.calorias = sugerencia.value.meta; f.agua = agua(Number(d.peso) || null) } }

const guardando = ref(false)
const error = ref('')
const guardar = async () => {
  if (guardando.value) return
  if (!(Number(f.calorias) >= 800 && Number(f.calorias) <= 8000)) { error.value = tr('Escribe las calorías al día, entre 800 y 8000.'); return }
  guardando.value = true
  error.value = ''
  try {
    const r = await coachApi<{ message: string }>(`/clientes/${props.clienteId}/nutricion`, {
      method: 'PUT',
      body: { objetivo: f.objetivo, estilo: f.estilo, comidas_por_dia: Number(f.comidas), calorias_meta: Math.round(Number(f.calorias)), agua_litros: Number(f.agua) || null, indicaciones: f.indicaciones.trim() || null },
    })
    emitirNotificacion(r.message, 'success')
    emit('guardado')
  } catch (e) { error.value = textoSeguro(e, tr('No se pudo guardar la alimentación.')) }
  finally { guardando.value = false }
}
</script>

<template>
  <FfDialogo :titulo="tr('Alimentación')" :subtitulo="nombre" ancho="lg" :ocupado="guardando" @cerrar="emit('cerrar')">
    <form id="nt-form" class="coach nt" @submit.prevent="guardar">
      <div class="nt-col">
        <fieldset><legend>{{ tr('Objetivo') }}</legend>
          <div class="c-chips" role="group" :aria-label="tr('Objetivo')"><button v-for="(l, k) in OBJETIVOS" :key="k" type="button" class="c-chip" :class="{ on: f.objetivo === k }" :aria-pressed="f.objetivo === k" @click="f.objetivo = k">{{ l }}</button></div>
        </fieldset>
        <div class="c-label">{{ tr('Tipo de alimentación') }}
          <FfSelector v-model="f.estilo" :opciones="opcionesDe(ESTILOS)" :etiqueta="tr('Tipo de alimentación')" />
        </div>
        <div class="nt-tres">
          <label class="c-label">{{ tr('Calorías al día') }}<input v-model.number="f.calorias" class="c-input" type="number" min="800" max="8000" step="10" inputmode="numeric" /></label>
          <label class="c-label">{{ tr('Comidas al día') }}<input v-model.number="f.comidas" class="c-input" type="number" min="2" max="8" inputmode="numeric" /></label>
          <label class="c-label">{{ tr('Agua (litros)') }}<input v-model.number="f.agua" class="c-input" type="number" min="0.5" max="12" step="0.25" inputmode="decimal" /></label>
        </div>
        <label class="c-label">{{ tr('Indicaciones para el socio (opcional)') }}
          <textarea v-model="f.indicaciones" class="c-textarea" rows="3" maxlength="1000" :placeholder="tr('Ej. Reparte la proteína en todas las comidas.')" />
        </label>
        <p v-if="error" class="c-error" role="alert">{{ error }}</p>
      </div>

      <aside class="nt-lado">
        <h3>{{ tr('Calcular con sus datos') }}</h3>
        <div class="nt-datos">
          <label class="c-label">{{ tr('Peso (kg)') }}<input v-model.number="d.peso" class="c-input" type="number" step="0.1" inputmode="decimal" /></label>
          <label class="c-label">{{ tr('Altura (cm)') }}<input v-model.number="d.altura" class="c-input" type="number" inputmode="numeric" /></label>
          <label class="c-label">{{ tr('Edad') }}<input v-model.number="d.edad" class="c-input" type="number" inputmode="numeric" /></label>
          <div class="c-label">{{ tr('Sexo') }}<FfSelector v-model="d.genero" :opciones="[{ valor: 'male', texto: tr('Hombre') }, { valor: 'female', texto: tr('Mujer') }]" :etiqueta="tr('Sexo')" /></div>
          <div class="c-label ancho">{{ tr('Actividad') }}<FfSelector v-model="d.actividad" :opciones="opcionesDe(ACTIVIDADES)" :etiqueta="tr('Actividad')" /></div>
        </div>
        <div v-if="sugerencia" class="nt-sug">
          <strong>{{ sugerencia.meta.toLocaleString() }} <small>{{ tr('kcal al día') }}</small></strong>
          <span>{{ tr('Gasta cerca de') }} {{ sugerencia.gasto.toLocaleString() }} kcal</span>
          <button type="button" class="c-btn sm soft" @click="usar">{{ tr('Usar esta cifra') }}</button>
        </div>
        <p v-else class="nt-nota">{{ tr('Completa peso, altura y edad para ver una cifra sugerida.') }}</p>
        <dl v-if="reparto" class="nt-macros">
          <div><dt>{{ tr('Proteína') }}</dt><dd>{{ reparto.proteina }} g</dd></div>
          <div><dt>{{ tr('Carbohidratos') }}</dt><dd>{{ reparto.carbohidratos }} g</dd></div>
          <div><dt>{{ tr('Grasa') }}</dt><dd>{{ reparto.grasa }} g</dd></div>
        </dl>
        <p class="nt-nota">{{ tr('Es una estimación. Con una condición médica, la dieta la indica un profesional de la salud.') }}</p>
      </aside>
    </form>
    <template #pie>
      <FfButton variante="secundario" :disabled="guardando" @click="emit('cerrar')">{{ tr('Cancelar') }}</FfButton>
      <FfButton type="submit" form="nt-form" :cargando="guardando">{{ tr('Guardar y avisarle') }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.nt { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: var(--c-sp-5); align-items: start; }
.nt-col { display: grid; gap: var(--c-sp-4); min-width: 0; }
.nt fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
.nt legend { margin-bottom: 8px; padding: 0; color: var(--c-texto-2); font-size: var(--c-fs-sm); font-weight: 600; }
.nt-tres { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--c-sp-3); align-items: end; }
.nt-lado { display: grid; gap: var(--c-sp-4); min-width: 0; padding: var(--c-sp-4); border-radius: var(--c-r-md); background: var(--c-s2); }
.nt-lado h3 { margin: 0; color: var(--c-titulo); font: 600 1.05rem/1.25 var(--c-font-titulo); letter-spacing: 0; text-transform: none; }
.nt-datos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-sp-3); }
.ancho { grid-column: 1 / -1; }
.nt-sug { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 2px var(--c-sp-3); }
.nt-sug strong { color: var(--c-titulo); font: 700 1.8rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.nt-sug strong small, .nt-sug span, .nt-nota { color: var(--c-texto-3); font: 400 var(--c-fs-sm)/1.45 var(--c-font-texto); }
.nt-sug span { grid-row: 2; }
.nt-sug .c-btn { grid-row: 1 / 3; grid-column: 2; }
.nt-macros { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--c-sp-2); margin: 0; padding-top: var(--c-sp-3); border-top: 1px solid var(--c-borde); }
.nt-macros dt { color: var(--c-texto-3); font-size: .76rem; }
.nt-macros dd { margin: 2px 0 0; color: var(--c-titulo); font-weight: 700; font-variant-numeric: tabular-nums; }
.nt-nota, .c-error { margin: 0; }
@media (max-width: 760px) { .nt { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 420px) { .nt-tres { grid-template-columns: repeat(2, minmax(0, 1fr)); } .nt-tres > :first-child { grid-column: 1 / -1; } }
</style>
