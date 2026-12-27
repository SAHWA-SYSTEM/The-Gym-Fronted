<script setup lang="ts">
import { regionActual } from '@/utils/region';
/** Serie en el tiempo: `linea` para medidas (peso, fuerza) y `barras` para conteos (visitas por semana). */
import { computed, ref } from 'vue';
import { tx } from '@/composables/useUiLang';

export interface PuntoGrafica { etiqueta: string; valor: number }
const props = withDefaults(defineProps<{ datos: PuntoGrafica[]; tipo?: 'linea' | 'barras'; unidad?: string; descripcion: string }>(), { tipo: 'linea', unidad: '' });

const AN = 600, AL = 190, ARRIBA = 16, ABAJO = 10, X0 = 10;
const sel = ref<number | null>(null);
const activo = computed(() => sel.value ?? props.datos.length - 1);
const num = (n: number) => n.toLocaleString(regionActual(), { maximumFractionDigits: 1 });
const rango = computed(() => {
  const v = props.datos.map((d) => d.valor), max = Math.max(...v), min = Math.min(...v);
  if (props.tipo === 'barras') return { min: 0, max: Math.max(1, max) };
  const aire = Math.max(1, (max - min) * 0.18); return { min: min - aire, max: max + aire };
});
const puntos = computed(() => props.datos.map((d, i) => {
  const n = props.datos.length, paso = (AN - X0 * 2) / (props.tipo === 'barras' ? n : Math.max(1, n - 1));
  return { ...d, x: props.tipo === 'barras' ? X0 + paso * (i + 0.5) : n === 1 ? AN / 2 : X0 + paso * i, y: ARRIBA + (AL - ARRIBA - ABAJO) * (1 - (d.valor - rango.value.min) / (rango.value.max - rango.value.min || 1)) };
}));
const linea = computed(() => puntos.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '));
const area = computed(() => (puntos.value.length > 1 ? `${linea.value} L${puntos.value.at(-1)!.x} ${AL} L${puntos.value[0]!.x} ${AL} Z` : ''));
const ancho = computed(() => Math.min(46, ((AN - X0 * 2) / props.datos.length) * 0.62));
const elegir = (e: PointerEvent) => {
  const c = (e.currentTarget as SVGElement).getBoundingClientRect(), x = ((e.clientX - c.left) / c.width) * AN;
  sel.value = puntos.value.reduce((m, p, i) => (Math.abs(p.x - x) < Math.abs(puntos.value[m]!.x - x) ? i : m), 0);
};
const mover = (d: number) => { sel.value = Math.max(0, Math.min(props.datos.length - 1, activo.value + d)); };
</script>

<template>
  <figure class="gp">
    <p class="gp-dato" aria-live="polite"><strong>{{ num(datos[activo]!.valor) }}{{ unidad }}</strong><span>{{ datos[activo]!.etiqueta }}</span></p>
    <svg :viewBox="`0 0 ${AN} ${AL}`" preserveAspectRatio="none" role="img" tabindex="0" :aria-label="descripcion" @pointermove="elegir" @pointerdown="elegir" @pointerleave="sel = null" @keydown.left.prevent="mover(-1)" @keydown.right.prevent="mover(1)">
      <line v-for="k in 3" :key="k" x1="0" :x2="AN" :y1="ARRIBA + ((AL - ARRIBA - ABAJO) * k) / 3" :y2="ARRIBA + ((AL - ARRIBA - ABAJO) * k) / 3" class="gp-guia" />
      <template v-if="tipo === 'barras'">
        <rect v-for="(p, i) in puntos" :key="i" :x="p.x - ancho / 2" :y="Math.min(p.y, AL - ABAJO - 3)" :width="ancho" :height="Math.max(3, AL - ABAJO - p.y)" rx="6" :style="{ '--i': i }" :class="{ activo: i === activo, cero: !p.valor }" />
      </template>
      <template v-else>
        <path :d="area" class="gp-area" /><path :d="linea" class="gp-linea" />
      </template>
    </svg>
    <!-- Los puntos van fuera del SVG para que no se deformen al estirarlo. -->
    <template v-if="tipo === 'linea'"><i v-for="(p, i) in puntos" v-show="puntos.length < 14 || i === activo" :key="i" class="gp-punto" :class="{ activo: i === activo }" :style="{ left: `${(p.x / AN) * 100}%`, '--y': p.y / AL }"></i></template>
    <figcaption><span>{{ datos[0]!.etiqueta }}</span><span v-if="datos.length > 1">{{ datos.at(-1)!.etiqueta }}</span></figcaption>
  </figure>
</template>

<style scoped>
.gp { --alto: 170px; position: relative; min-width: 0; margin: 0; }
.gp-dato { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 10px; height: 40px; margin: 0; color: var(--ui-muted); font-size: 0.88rem; }
.gp-dato strong { color: var(--ui-title); font: 600 1.9rem/1.1 var(--ff-font-heading); font-variant-numeric: tabular-nums; }
.gp svg { display: block; width: 100%; height: var(--alto); overflow: visible; border-radius: var(--ui-radius); touch-action: pan-y; }
.gp svg:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 4px; }
.gp-guia { stroke: color-mix(in srgb, var(--ui-text) 11%, transparent); stroke-width: 1; vector-effect: non-scaling-stroke; }
.gp-area { fill: color-mix(in srgb, var(--ui-accent) 16%, transparent); }
.gp-linea { fill: none; stroke: var(--ui-accent); stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.gp-linea { animation: gp-traza 1.3s 0.15s var(--ui-ease) backwards; }
.gp-area { animation: gp-aparece 0.8s 0.7s backwards; }
.gp rect { transform-box: fill-box; transform-origin: bottom; animation: gp-crece 0.6s var(--ui-ease) backwards; animation-delay: calc(var(--i) * 45ms); }
@keyframes gp-traza { from { clip-path: inset(-20% 100% -20% 0); } to { clip-path: inset(-20% -2% -20% -2%); } }
@keyframes gp-aparece { from { opacity: 0; } }
@keyframes gp-crece { from { transform: scaleY(0); } }
@media (prefers-reduced-motion: reduce) { .gp-linea, .gp-area, .gp rect { animation: none; } }
.gp rect { fill: color-mix(in srgb, var(--ui-accent) 45%, transparent); transition: fill var(--ui-dur) var(--ui-ease); }
.gp rect.activo { fill: var(--ui-accent); }
.gp rect.cero { fill: color-mix(in srgb, var(--ui-text) 14%, transparent); }
.gp-punto { position: absolute; top: calc(40px + var(--alto) * var(--y)); width: 9px; height: 9px; border-radius: 50%; background: var(--ui-accent); transform: translate(-50%, -50%); pointer-events: none; }
.gp-punto.activo { width: 15px; height: 15px; border: 3px solid var(--ui-surface); outline: 2px solid var(--ui-accent); }
.gp figcaption { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; color: var(--ui-muted); font-size: 0.8rem; }
</style>
