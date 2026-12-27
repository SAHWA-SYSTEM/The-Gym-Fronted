<script setup lang="ts">
import { regionActual } from '@/utils/region';
// Asistencias por día (14 días reales). Cada día tiene su carril para que se lea aunque haya pocas entradas;
// al pasar el cursor, tocar o usar las flechas, el renglón de arriba dice el día y la cifra.
import { computed, ref } from 'vue'
import { tx, uiLang } from '@/composables/useUiLang'

const props = defineProps<{ puntos: Array<{ fecha: string; total: number }> }>()

const elegido = ref<number | null>(null)
const ultimo = computed(() => props.puntos.length - 1)
const actual = computed(() => Math.min(elegido.value ?? ultimo.value, ultimo.value))
// Con muy pocas entradas la escala no baja de 4: una sola visita no llena toda la altura.
const tope = computed(() => Math.max(4, ...props.puntos.map((p) => p.total)))
const total = computed(() => props.puntos.reduce((a, p) => a + p.total, 0))
const idioma = computed(() => regionActual())
const fecha = (iso: string) => new Date(`${iso}T12:00:00`)
const letra = (iso: string) => fecha(iso).toLocaleDateString(idioma.value, { weekday: 'narrow' }).toUpperCase()
const largo = (iso: string) => { const t = fecha(iso).toLocaleDateString(idioma.value, { weekday: 'long', day: 'numeric', month: 'short' }); return t.charAt(0).toUpperCase() + t.slice(1) }
const entradas = (n: number) => `${n} ${n === 1 ? tx('entrada', 'check-in') : tx('entradas', 'check-ins')}`
const promedio = computed(() => (total.value / Math.max(1, props.puntos.length)).toLocaleString(idioma.value, { maximumFractionDigits: 1 }))
const mejor = computed(() => props.puntos.reduce((m, p) => (p.total > m.total ? p : m), props.puntos[0]!))
const mejorDia = computed(() => fecha(mejor.value.fecha).toLocaleDateString(idioma.value, { weekday: 'short', day: 'numeric' }))
const resumen = computed(() => `${tx('Asistencias por día, últimos 14 días', 'Check-ins per day, last 14 days')}: ${props.puntos.map((p) => `${largo(p.fecha)} ${p.total}`).join('; ')}`)

function teclado(e: KeyboardEvent) {
  const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!paso) return
  e.preventDefault()
  elegido.value = Math.min(ultimo.value, Math.max(0, actual.value + paso))
}
</script>

<template>
  <div class="gd">
    <p class="gd-lee" aria-live="polite"><span>{{ actual === ultimo ? tx('Hoy', 'Today') : largo(puntos[actual]!.fecha) }}</span><b>{{ entradas(puntos[actual]!.total) }}</b></p>
    <div class="gd-dias" tabindex="0" role="img" :aria-label="resumen" @pointerleave="elegido = null" @blur="elegido = null" @keydown="teclado">
      <div v-for="(p, i) in puntos" :key="p.fecha" class="gd-dia" :class="{ hoy: i === ultimo, elegido: i === actual }" @pointerenter="elegido = i" @pointerdown="elegido = i">
        <span class="gd-carril"><i v-if="p.total" :style="{ height: `${(p.total / tope) * 100}%`, '--i': i }"></i></span>
        <small>{{ letra(p.fecha) }}</small>
      </div>
    </div>
    <dl class="gd-pie">
      <div><dt>{{ tx('Últimos 14 días', 'Last 14 days') }}</dt><dd>{{ total }}</dd></div>
      <div><dt>{{ tx('Promedio al día', 'Daily average') }}</dt><dd>{{ promedio }}</dd></div>
      <div><dt>{{ tx('Mejor día', 'Best day') }}</dt><dd>{{ mejor.total }} <em>{{ mejorDia }}</em></dd></div>
    </dl>
  </div>
</template>

<style scoped>
.gd { display: grid; gap: 12px; }
.gd-lee { display: flex; justify-content: space-between; gap: 12px; margin: 0; color: var(--c-texto-2); font-size: var(--c-fs-sm); }
.gd-lee b { color: var(--c-titulo); font-weight: 600; }
.gd-dias { display: grid; grid-template-columns: repeat(14, minmax(0, 1fr)); border-radius: var(--c-r-sm); outline: none; touch-action: pan-y; }
.gd-dias:focus-visible { outline: 2px solid var(--c-acento); outline-offset: 4px; }
.gd-dia { display: grid; justify-items: center; gap: 7px; }
.gd-carril { position: relative; width: min(24px, 72%); height: 124px; overflow: hidden; border-radius: 7px; background: color-mix(in srgb, var(--c-titulo) 6%, transparent); transition: background-color .16s ease; }
.gd-carril i { position: absolute; inset: auto 0 0; min-height: 6px; border-radius: 7px; background: color-mix(in srgb, var(--c-acento) 55%, var(--c-s2)); transform-origin: bottom; transition: background-color .16s ease; animation: gd-sube .5s var(--c-ease) both; animation-delay: calc(var(--i) * 22ms); }
.gd-dia.hoy .gd-carril i, .gd-dia.elegido .gd-carril i { background: var(--c-acento); }
.gd-dia.elegido .gd-carril { background: color-mix(in srgb, var(--c-titulo) 13%, transparent); }
.gd-dia small { color: var(--c-texto-3); font-size: var(--c-fs-xs); line-height: 1; }
.gd-dia.hoy small, .gd-dia.elegido small { color: var(--c-titulo); font-weight: 700; }
.gd-pie { display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; gap: 12px; margin: 4px 0 0; padding-top: 14px; border-top: 1px solid var(--c-borde); }
.gd-pie dt { color: var(--c-texto-3); font-size: var(--c-fs-xs); }
.gd-pie dd { margin: 3px 0 0; color: var(--c-titulo); font: 600 1.15rem/1.1 var(--c-font-titulo); }
.gd-pie em { color: var(--c-texto-2); font: 500 var(--c-fs-xs)/1 var(--c-font-texto); }
@keyframes gd-sube { from { transform: scaleY(0); } }
@media (max-width: 640px) { .gd-carril { height: 92px; } }
@media (prefers-reduced-motion: reduce) { .gd-carril i { animation: none; } }
</style>
