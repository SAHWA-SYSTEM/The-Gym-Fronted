<script setup lang="ts">
// Minigráfica de barras (SVG propio, sin librerías) para series diarias reales.
// La última barra (hoy) va resaltada. Sin datos: no dibuja nada inventado.
import { computed } from 'vue'

const props = withDefaults(defineProps<{ valores: number[]; etiqueta: string; alto?: number; tono?: 'acento' | 'ok' | 'accion' }>(), { alto: 56, tono: 'acento' })

const max = computed(() => Math.max(1, ...props.valores))
const ancho = computed(() => props.valores.length * 10)
const barras = computed(() => props.valores.map((v, i) => {
  const h = v > 0 ? Math.max(3, (v / max.value) * (props.alto - 4)) : 2
  return { x: i * 10 + 1.5, y: props.alto - h, h, hoy: i === props.valores.length - 1, vacia: v === 0 }
}))
const resumen = computed(() => `${props.etiqueta}: ${props.valores.join(', ')}`)
</script>

<template>
  <svg class="c-mini c-ill" :class="`t-${tono}`" :viewBox="`0 0 ${ancho} ${alto}`" preserveAspectRatio="none" :style="{ height: `${alto}px` }" role="img" :aria-label="resumen">
    <rect v-for="(b, i) in barras" :key="i" :x="b.x" :y="b.y" width="7" :height="b.h" rx="2"
      :class="{ hoy: b.hoy, vacia: b.vacia }" :style="{ '--i': i }" />
  </svg>
</template>

<style scoped>
.c-mini { display: block; width: 100%; overflow: visible; }
rect { stroke: none; fill: color-mix(in srgb, var(--tono) 34%, transparent); transform-box: fill-box; transform-origin: bottom; animation: c-barra var(--c-dur-3) var(--c-ease) both; animation-delay: calc(var(--i) * 18ms); }
rect.vacia { fill: var(--c-borde); }
rect.hoy { fill: var(--tono); }
.t-acento { --tono: var(--c-acento); }
.t-ok { --tono: var(--c-ok); }
.t-accion { --tono: var(--c-accion); }
@keyframes c-barra { from { transform: scaleY(0); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { rect { animation: none; } }
</style>
