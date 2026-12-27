<script setup lang="ts">
// Icono del panel del entrenador: una sola familia (línea, 24×24, trazo 1.9) centrada en su cuadro.
// `caja` dibuja el cuadro tintado de las tarjetas de estadística; sin `caja` es un icono suelto.
withDefaults(defineProps<{ d: string; caja?: boolean; tam?: number }>(), { caja: false, tam: 20 })
</script>

<template>
  <span v-if="caja" class="c-ico-caja" aria-hidden="true">
    <svg class="c-icono" viewBox="0 0 24 24" :width="tam" :height="tam" :style="{ width: `${tam}px`, height: `${tam}px` }"><path :d="d" /></svg>
  </span>
  <svg v-else class="c-icono" viewBox="0 0 24 24" :width="tam" :height="tam" :style="{ width: `${tam}px`, height: `${tam}px` }" aria-hidden="true"><path :d="d" /></svg>
</template>

<style scoped>
.c-ico-caja { display: grid !important; place-items: center; width: 46px; height: 46px; flex: none; margin: 0; padding: 0; border-radius: 14px; line-height: 0; background: color-mix(in srgb, var(--tint, var(--c-acento)) 14%, transparent); color: var(--tint, var(--c-acento)); transition: transform .3s var(--c-ease, ease); }
.c-icono { display: block; flex: none; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
</style>
