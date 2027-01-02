<script setup lang="ts">
/** Botón flotante sobre la imagen de la cámara para pasar de la frontal a la trasera (o a otra webcam). */
import { tx } from '@/composables/useUiLang';
defineProps<{ cambiando?: boolean }>();
defineEmits<{ cambiar: [] }>();
</script>

<template>
  <button type="button" class="ff-boton-camara" :class="{ gira: cambiando }" :disabled="cambiando" :title="tx('Cambiar de cámara', 'Switch camera')" :aria-label="tx('Cambiar de cámara', 'Switch camera')" @click="$emit('cambiar')">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14-4.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14 4.5l2-2M20 20v-4.5h-4.5" /></svg>
  </button>
</template>

<style scoped>
/* Sobre la imagen de la cámara: siempre claro con fondo oscuro, sin importar el tema. */
.ff-boton-camara { position: absolute; top: 12px; right: 12px; z-index: 2; display: grid; place-items: center; width: 46px; height: 46px; padding: 0; border: 0; border-radius: 50%; background: rgba(0, 0, 0, 0.6); color: #fff; cursor: pointer; }
.ff-boton-camara:hover { background: rgba(0, 0, 0, 0.8); }
.ff-boton-camara:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.ff-boton-camara svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ff-boton-camara.gira svg { animation: ff-gira 0.8s linear infinite; }
@keyframes ff-gira { to { transform: rotate(-360deg); } }
@media (prefers-reduced-motion: reduce) { .ff-boton-camara.gira svg { animation: none; } }
</style>
