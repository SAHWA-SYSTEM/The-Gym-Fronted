<script setup lang="ts">
/** Una sola fila que se desliza con el dedo, la rueda o las flechas: muestra muchas opciones sin alargar la pantalla. */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { tx } from '@/composables/useUiLang';

const props = defineProps<{ titulo: string; /** Dato breve junto al título, por ejemplo cuántas se han ganado. */ detalle?: string; /** Al cambiar (otro filtro), la fila vuelve al inicio. */ clave?: string }>();
const fila = ref<HTMLElement | null>(null);
const antes = ref(false), despues = ref(false);
const medir = () => { const e = fila.value; if (!e) return; antes.value = e.scrollLeft > 4; despues.value = e.scrollLeft + e.clientWidth < e.scrollWidth - 4; };
const mover = (d: number) => fila.value?.scrollBy({ left: d * fila.value.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
let tam: ResizeObserver | null = null;
onMounted(() => {
  const e = fila.value; if (!e) return;
  // Lo que está en uso queda a la vista desde el principio, sin mover la página.
  const usado = e.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (usado) e.scrollLeft = usado.getBoundingClientRect().left - e.getBoundingClientRect().left - (e.clientWidth - usado.offsetWidth) / 2;
  medir();
  if (typeof ResizeObserver !== 'undefined') { tam = new ResizeObserver(medir); tam.observe(e); }
});
onBeforeUnmount(() => tam?.disconnect());
watch(() => props.clave, async () => { await nextTick(); if (fila.value) fila.value.scrollLeft = 0; medir(); });
</script>

<template>
  <div class="td">
    <div class="td-cab">
      <h3>{{ titulo }}</h3><span v-if="detalle">{{ detalle }}</span>
      <div class="td-lado">
        <slot name="accion" />
        <template v-if="antes || despues">
          <button type="button" class="td-flecha" :disabled="!antes" :aria-label="tx('Ver anteriores', 'See previous')" @click="mover(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
          <button type="button" class="td-flecha" :disabled="!despues" :aria-label="tx('Ver más', 'See more')" @click="mover(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
        </template>
      </div>
    </div>
    <slot name="filtros" />
    <div ref="fila" class="td-fila" :class="{ antes, despues }" @scroll.passive="medir"><slot /></div>
  </div>
</template>

<style scoped>
.td { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin-top: 8px; text-align: left; }
.td-cab { min-height: 44px; display: flex; align-items: center; gap: 10px; }
.td h3 { margin: 0; color: var(--ui-title); font-size: 1.05rem; font-weight: 600; }
.td-cab > span { min-width: 0; color: var(--ui-muted); font-size: 0.86rem; line-height: 1.3; }
.td-lado { display: flex; flex: none; align-items: center; gap: 6px; margin-left: auto; }
.td-flecha { width: 44px; height: 44px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--ui-text) 10%, transparent); color: var(--ui-title); cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease), opacity var(--ui-dur) var(--ui-ease); }
.td-flecha:hover:not(:disabled) { background: color-mix(in srgb, var(--ui-text) 18%, transparent); }
.td-flecha:disabled { opacity: 0.35; cursor: default; }
.td-flecha:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.td-flecha svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.td-fila { --a: 0px; --d: 0px; min-width: 0; display: flex; gap: 8px; padding: 3px; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity; scrollbar-width: none; mask-image: linear-gradient(90deg, transparent, black var(--a), black calc(100% - var(--d)), transparent); }
.td-fila::-webkit-scrollbar { display: none; }
.td-fila.antes { --a: 34px; }
.td-fila.despues { --d: 34px; }
.td-fila > :slotted(*) { flex: none; scroll-snap-align: center; }
</style>
