<script setup lang="ts">
// Cinta que corre sin parar con lo que cubre el sistema. Es adorno: lo mismo está explicado abajo.
import { computed } from 'vue'
import { tx } from '@/composables/useUiLang'
const palabras = computed(() => [tx('Pagos', 'Payments'), tx('Asistencia', 'Attendance'), tx('Clases', 'Classes'), tx('Punto de venta', 'Point of sale'), tx('Rutinas', 'Routines'), tx('Sucursales', 'Locations')])
</script>

<template>
  <div class="cinta" aria-hidden="true">
    <div class="cinta__tira"><span v-for="n in 4" :key="n"><b v-for="p in palabras" :key="p">{{ p }}</b></span></div>
  </div>
</template>

<style scoped>
/* Letras grandes sobre la misma luz del fondo: unas llenas y otras solo con contorno. */
.cinta { margin-top: clamp(84px, 9vw, 140px); overflow: hidden; mask-image: linear-gradient(90deg, transparent, #000 12% 88%, transparent); }
.cinta__tira { display: flex; width: max-content; animation: cinta 60s linear infinite; }
.cinta span { display: flex; }
.cinta b { padding: 0 0.24em; color: #fff; font: 400 clamp(3.4rem, 8.4vw, 8rem) / 1.2 var(--ff-font-display); text-transform: uppercase; white-space: nowrap; }
.cinta b:nth-child(even) { color: transparent; -webkit-text-stroke: 1.5px color-mix(in srgb, #fff 55%, transparent); }
@keyframes cinta { to { transform: translate3d(-50%, 0, 0); } }
</style>
