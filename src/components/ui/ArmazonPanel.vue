<script setup lang="ts">
/** Silueta del panel (barra, tarjetas y menú inferior) mientras se descarga la primera pantalla: nunca se ve vacío. */
import { tx } from '@/composables/useUiLang';
</script>

<template>
  <div class="armazon" role="status">
    <span class="sr-only">{{ tx('Cargando…', 'Loading…') }}</span>
    <div class="az-barra" aria-hidden="true"><i class="az-logo"></i><i></i></div>
    <div class="az-cuerpo" aria-hidden="true"><i class="az-alta"></i><i class="az-alta"></i><i></i><i></i></div>
    <div class="az-pie" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.armazon { position: absolute; inset: 0; min-height: 100dvh; overflow: hidden; background: var(--color-interfaz, #12121c); }
.az-barra { display: flex; align-items: center; gap: 14px; height: calc(68px + env(safe-area-inset-top)); padding: env(safe-area-inset-top) 20px 0; border-bottom: 1px solid color-mix(in srgb, var(--color-titulos, #fff7f1) 9%, transparent); background: var(--color-heading-bg, #161726); }
.az-barra i, .az-cuerpo i { border-radius: 14px; background: color-mix(in srgb, var(--color-titulos, #fff7f1) 7%, var(--bg-cards, #1a1b2b)); animation: az-pulso 1.1s ease-in-out infinite alternate; }
.az-barra i { width: min(220px, 42vw); height: 38px; }
.az-barra .az-logo { width: 42px; height: 42px; border-radius: 50%; }
.az-cuerpo { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; max-width: 1400px; margin: 0 auto; padding: 20px; }
.az-cuerpo i { height: 180px; border-radius: 20px; }
.az-cuerpo .az-alta { height: 240px; }
.az-pie { display: none; }
@keyframes az-pulso { from { opacity: 0.55; } to { opacity: 1; } }
@media (max-width: 899px) {
  .az-barra { height: calc(64px + env(safe-area-inset-top)); padding-inline: 12px; }
  .az-cuerpo { grid-template-columns: minmax(0, 1fr); padding: 16px 12px; }
  .az-pie { position: absolute; inset: auto 0 0; display: block; height: calc(66px + env(safe-area-inset-bottom)); border-radius: 22px 22px 0 0; background: var(--color-heading-bg, #161726); }
}
@media (prefers-reduced-motion: reduce) { .az-barra i, .az-cuerpo i { animation: none; } }
</style>
