<script setup lang="ts">
import { tr } from './coachTextos'
// Vista de solo lectura de una rutina / plan: días con ejercicios y, si es un plan asignado,
// la adherencia del socio y sus sesiones registradas.
import { computed, ref } from 'vue'
import { NIVELES, diaCorto, diaLargo, fechaCorta, plural, type Plan } from './coachApi'

const props = defineProps<{ plan: Plan; compacto?: boolean }>()
const sel = ref(0)
const bloque = computed(() => props.plan.bloques[sel.value] || props.plan.bloques[0] || null)
const vecesBloque = (i: number) => props.plan.registros.filter((r) => r.bloque === i).length
</script>

<template>
  <div class="pv">
    <div v-if="!plan.es_plantilla" class="pv-stats">
      <div class="pv-stat">
        <span>{{ tr('Constancia 28 días') }}</span>
        <strong>{{ plan.adherencia ?? 0 }}%</strong>
        <div class="c-meter"><i :style="{ width: `${plan.adherencia ?? 0}%` }"></i></div>
      </div>
      <div class="pv-stat"><span>{{ tr('Esta semana') }}</span><strong>{{ plan.sesiones_semana }}<small>/{{ plan.dias_por_semana }}</small></strong></div>
      <div class="pv-stat"><span>{{ tr('Última sesión') }}</span><strong class="sm">{{ fechaCorta(plan.ultima_sesion) }}</strong></div>
    </div>

    <div class="pv-tags">
      <span v-if="plan.nivel" class="c-tag hl">{{ NIVELES[plan.nivel] || plan.nivel }}</span>
      <span class="c-tag">{{ plural(plan.dias_por_semana, 'día') }}</span>
      <span class="c-tag">{{ plural(plan.ejercicios, 'ejercicio') }}</span>
      <span v-if="plan.duracion_semanas" class="c-tag">{{ plural(plan.duracion_semanas, 'semana') }}</span>
    </div>
    <p v-if="plan.objetivo" class="pv-goal"><strong>{{ tr('Objetivo:') }}</strong> {{ plan.objetivo }}</p>
    <p v-if="plan.descripcion && !compacto" class="pv-desc">{{ plan.descripcion }}</p>

    <div class="c-tabs pv-days" role="tablist">
      <button v-for="(b, i) in plan.bloques" :key="i" type="button" role="tab" :class="{ on: sel === i }" :aria-selected="sel === i" @click="sel = i">
        <span v-if="b.dia" class="pv-dia">{{ diaCorto(b.dia) }}</span>{{ b.nombre }}
        <span v-if="!plan.es_plantilla && vecesBloque(i)" class="c-tag ok">{{ vecesBloque(i) }}✓</span>
      </button>
    </div>

    <ol v-if="bloque" class="pv-ex c-list-anim">
      <li v-for="(e, k) in bloque.ejercicios" :key="`${sel}-${k}`">
        <span class="pv-n">{{ k + 1 }}</span>
        <div class="grow">
          <strong>{{ e.nombre }}</strong>
          <div class="pv-meta">
            <span v-if="e.series">{{ e.series }} {{ tr('series') }}</span>
            <span v-if="e.repeticiones">{{ e.repeticiones }} reps</span>
            <span v-if="e.carga">{{ e.carga }}</span>
            <span v-if="e.descanso">{{ tr('Descanso') }} {{ e.descanso }}</span>
          </div>
          <small v-if="e.notas">{{ e.notas }}</small>
        </div>
      </li>
    </ol>
    <p v-if="bloque?.dia && !compacto" class="pv-hint">{{ tr('Sugerido para el') }} {{ diaLargo(bloque.dia).toLowerCase() }}.</p>

    <div v-if="!plan.es_plantilla && plan.registros.length && !compacto" class="pv-log">
      <strong>{{ tr('Sesiones registradas por el socio') }}</strong>
      <div v-for="r in plan.registros.slice(0, 10)" :key="r.id" class="c-row">
        <span class="c-tag ok">{{ fechaCorta(r.fecha) }}</span>
        <div class="grow">
          <strong>{{ plan.bloques[r.bloque]?.nombre || tr('Sesión') }}</strong>
          <small v-if="r.comentario">“{{ r.comentario }}”</small>
        </div>
        <span v-if="r.esfuerzo" class="c-tag" :class="r.esfuerzo >= 8 ? 'warn' : ''">{{ tr('Esfuerzo') }} {{ r.esfuerzo }}/10</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pv { display: grid; gap: var(--c-sp-4); }
.pv-stats { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: var(--c-sp-5); }
.pv-stat { display: grid; align-content: start; gap: 6px; }
.pv-stat span { color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.pv-stat strong { color: var(--c-titulo); font: 700 1.9rem/1 var(--c-font-titulo); font-variant-numeric: tabular-nums; }
.pv-stat strong.sm { font-size: 1.3rem; line-height: 1.4; }
.pv-stat small { color: var(--c-texto-3); font-size: 1rem; }
.pv-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.pv-goal, .pv-desc, .pv-hint { margin: 0; color: var(--c-texto-2); font-size: var(--c-fs-md); line-height: 1.55; }
.pv-goal strong { color: var(--c-titulo); }
.pv-desc { white-space: pre-wrap; }
.pv-hint { color: var(--c-texto-3); font-size: var(--c-fs-sm); }
.pv-days { margin: 0; }
.pv-dia { margin-right: 6px; color: var(--c-texto-3); font-weight: 500; }
.pv-ex { margin: 0; padding: 0; list-style: none; }
.pv-ex li { display: flex; gap: var(--c-sp-4); padding: 14px 0; border-bottom: 1px solid var(--c-borde); }
.pv-ex li:last-child { border-bottom: 0; }
.pv-n { min-width: 22px; color: var(--c-acento); font: 700 1.25rem/1.15 var(--c-font-titulo); }
.pv-ex .grow { flex: 1; min-width: 0; display: grid; gap: 4px; }
.pv-ex strong { color: var(--c-titulo); font-size: var(--c-fs-md); line-height: 1.3; overflow-wrap: anywhere; }
.pv-ex small { color: var(--c-texto-3); font-size: var(--c-fs-sm); line-height: 1.45; }
.pv-meta { display: flex; flex-wrap: wrap; gap: 2px 14px; color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.pv-log > strong { color: var(--c-titulo); }
@media (max-width: 560px) { .pv-stats { grid-template-columns: 1fr 1fr; gap: var(--c-sp-4); } .pv-stat:first-child { grid-column: 1 / -1; } }
</style>
