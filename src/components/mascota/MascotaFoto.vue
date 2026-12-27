<script setup lang="ts">
/** Miniatura fija de una mascota en cierta etapa. Con `oculta` se muestra solo la silueta. */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Atuendo, Genero } from './catalogo';
import { fotoMascota, hayWebGL } from './escena';

const props = defineProps<{ tipo?: string; genero?: Genero; etapa?: number; oculta?: boolean; prenda?: string; escenario?: string; ropa?: Atuendo; comparar?: boolean }>();
const url = ref('');
let turno = 0;
const cargar = async () => {
  const mio = ++turno;
  try {
    const { tipo, genero, etapa, prenda, escenario, ropa, comparar } = props;
    const u = hayWebGL() ? await fotoMascota({ tipo, genero, etapa, prenda, escenario, ropa, comparar }, getComputedStyle(document.documentElement).getPropertyValue('--ui-accent').trim() || '#ffffff', () => mio === turno) : '';
    if (mio === turno) url.value = u;
  } catch { if (mio === turno) url.value = ''; }
};
onMounted(cargar);
onBeforeUnmount(() => { turno++; });
// Al llegar la especie verdadera no debe quedarse a la vista la foto de otra mascota mientras se dibuja la nueva.
watch(() => [props.tipo, props.genero], () => { url.value = ''; });
watch(() => [props.tipo, props.genero, props.etapa, props.prenda, props.escenario, JSON.stringify(props.ropa ?? {})], cargar);
</script>

<template>
  <span class="mfoto" :class="{ oculta }">
    <img v-if="url" :src="url" alt="" draggable="false" />
    <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M12 13c-3 0-5 2.2-5 4.5S9 20 12 20s5-.2 5-2.5S15 13 12 13zM5 9.5v.01M9 6v.01M15 6v.01M19 9.5v.01" /></svg>
  </span>
</template>

<style scoped>
.mfoto { display: grid; place-items: center; width: 100%; aspect-ratio: 12 / 13; }
.mfoto img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.mfoto svg { width: 40%; fill: none; stroke: var(--ui-muted); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; opacity: 0.5; }
.mfoto.oculta img { filter: brightness(0) opacity(0.45); }
</style>
