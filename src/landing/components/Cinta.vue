<script setup lang="ts">
// Cinta que corre sin parar con lo que cubre el sistema. Es adorno: lo mismo está explicado abajo.
import { computed } from 'vue'
import { tx } from '@/composables/useUiLang'
const COLORES = ['coral', 'sol', 'menta', 'azul', 'rosa', 'lima']
const palabras = computed(() => [tx('Pagos', 'Payments'), tx('Asistencia', 'Attendance'), tx('Clases', 'Classes'), tx('Punto de venta', 'Point of sale'), tx('Rutinas', 'Routines'), tx('Sucursales', 'Locations')])
</script>

<template>
  <div class="cinta" aria-hidden="true">
    <div class="cinta__tira"><span v-for="n in 4" :key="n"><b v-for="(p, i) in palabras" :key="p" :style="{ '--c': `var(--ld-${COLORES[i]})` }">{{ p }}</b></span></div>
  </div>
</template>

<style scoped>
.cinta { position: relative; margin-top: clamp(76px, 8vw, 120px); padding: clamp(14px, 1.8vw, 24px) 0; overflow: hidden; background: var(--ff-primary); transform: rotate(-1.4deg) scaleX(1.03); }
.cinta__tira { display: flex; width: max-content; animation: cinta 46s linear infinite; }
.cinta span { display: flex; }
.cinta b { display: flex; align-items: center; color: var(--ld-tinta); font: 400 clamp(1.7rem, 3.4vw, 3.1rem) / 1.15 var(--ff-font-display); text-transform: uppercase; white-space: nowrap; }
.cinta b::after { content: ''; width: 0.46em; height: 0.46em; margin: 0 0.6em; border-radius: 50%; background: var(--c); }
@keyframes cinta { to { transform: translate3d(-50%, 0, 0); } }
</style>
