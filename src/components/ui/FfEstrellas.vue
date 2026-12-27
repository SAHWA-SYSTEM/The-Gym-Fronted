<script setup lang="ts">
/** Calificación de 1 a 5: para elegir (radios, funciona con teclado) o solo para mostrar con `lectura`. */
import { useId } from 'vue';
import { tx } from '@/composables/useUiLang';

withDefaults(defineProps<{ modelValue: number; etiqueta?: string; lectura?: boolean; tamano?: number }>(), { etiqueta: '', lectura: false, tamano: 34 });
const emit = defineEmits<{ 'update:modelValue': [v: number] }>();
const grupo = `est-${useId()}`;
const D = 'M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.1 6.47L12 17.45 6.2 20.5l1.1-6.47L2.6 9.45l6.5-.95z';
const nombre = (n: number) => (n === 1 ? tx('1 estrella', '1 star') : tx(`${n} estrellas`, `${n} stars`));
</script>

<template>
  <span v-if="lectura" class="est" role="img" :aria-label="nombre(modelValue)" :style="{ '--est': `${tamano}px` }">
    <svg v-for="n in 5" :key="n" viewBox="0 0 24 24" aria-hidden="true">
      <path :d="D" />
      <path v-if="modelValue > n - 1" class="lleno" :d="D" :style="{ clipPath: `inset(-2px ${Math.max(0, n - modelValue) * 100}% -2px -2px)` }" />
    </svg>
  </span>
  <fieldset v-else class="est elegir" :style="{ '--est': `${tamano}px` }">
    <legend>{{ etiqueta || tx('Tu calificación', 'Your rating') }}</legend>
    <label v-for="n in 5" :key="n" :class="{ on: n <= modelValue }">
      <input type="radio" :name="grupo" :value="n" :checked="n === modelValue" :aria-label="nombre(n)" @change="emit('update:modelValue', n)" />
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="D" /></svg>
    </label>
  </fieldset>
</template>

<style scoped>
.est { display: inline-flex; gap: 3px; margin: 0; padding: 0; border: 0; }
.est svg { display: block; width: var(--est); height: var(--est); fill: color-mix(in srgb, var(--ui-text) 12%, transparent); stroke: color-mix(in srgb, var(--ui-text) 34%, transparent); stroke-width: 1.4; stroke-linejoin: round; }
.est .on svg, .est .lleno { fill: var(--ui-warning); stroke: var(--ui-warning); }
.elegir { flex-wrap: wrap; gap: 4px; }
.elegir legend { padding: 0; margin-bottom: 6px; color: var(--ui-text); font-size: 0.9rem; font-weight: 600; }
.elegir label { position: relative; display: grid; place-items: center; min-width: 44px; min-height: 44px; border-radius: var(--ui-radius); cursor: pointer; }
.elegir input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.elegir label:has(input:focus-visible) { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
</style>
