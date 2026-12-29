<script lang="ts">
/** Iconos de trazo del panel de SAHWA. */
const TRAZOS = {
  pago: 'M3 7h18v11H3zM3 11h18M7 15h3',
  whatsapp: 'M4 20l1.4-4.1A8 8 0 1 1 8.3 18.7zM9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.6-2-1-.9.8c-.9-.4-1.6-1.1-2-2l.8-.9-1-2z',
  editar: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  pausar: 'M8 5v14M16 5v14',
  bloquear: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  activar: 'M7 5l12 7-12 7z',
  eliminar: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  lugar: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  flecha: 'M9 6l6 6-6 6',
  llave: 'M3.500 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M11.500 12h9M16.500 12v3.500M20.500 12v2.500',
  escudo: 'M12 3l7.500 3v5.500c0 4.500-3.200 7.900-7.500 9.500-4.300-1.600-7.500-5-7.500-9.500V6zM9 12l2.200 2.200L15.500 10',
} as const;
export type NombreIcono = keyof typeof TRAZOS;
</script>

<script setup lang="ts">
defineProps<{ nombre: NombreIcono }>();
</script>

<template><svg class="ad-icono" viewBox="0 0 24 24" aria-hidden="true"><path :d="TRAZOS[nombre]" /></svg></template>

<style scoped>
.ad-icono { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
</style>
