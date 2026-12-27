<script setup lang="ts">
// Marco de dispositivo para las imágenes de los paneles.
import { captura, type Captura } from '../capturas'
withDefaults(defineProps<{ de: Captura; alt: string; movil?: boolean; prioridad?: boolean }>(), { movil: false, prioridad: false })
</script>

<template>
  <figure class="marco" :class="{ movil }">
    <img :src="captura(de)" :alt="alt" :width="movil ? 390 : de === 'dueno' ? 1440 : 1280" :height="movil ? 844 : de === 'dueno' ? 900 : 860" :loading="prioridad ? 'eager' : 'lazy'" :fetchpriority="prioridad ? 'high' : 'auto'" decoding="async">
  </figure>
</template>

<style scoped>
.marco { margin: 0; padding: 8px; border-radius: 22px; background: var(--ff-surface-2); box-shadow: inset 0 0 0 1px var(--ff-border), inset 0 1px 0 var(--ff-border-strong), 0 40px 80px -30px #000; }
.marco img { display: block; width: 100%; height: auto; border-radius: 15px; }
.marco.movil { padding: 7px; border-radius: 42px; }
.marco.movil img { border-radius: 35px; }
</style>
