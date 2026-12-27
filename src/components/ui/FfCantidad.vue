<script setup lang="ts">
/** Elegir un número pequeño: menos, cantidad y más en un solo control, con valores frecuentes debajo. */
import { computed } from 'vue';
import { tx } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{
  modelValue: number | string; titulo: string; min?: number; max?: number; rapidos?: number[];
  /** Texto de los valores frecuentes; por defecto, el número. */
  texto?: (n: number) => string;
}>(), { min: 1, max: 120, rapidos: () => [], texto: (n: number) => String(n) });
const emit = defineEmits<{ 'update:modelValue': [valor: number | ''] }>();

const numero = computed(() => Number(props.modelValue) || 0);
const mover = (paso: number) => emit('update:modelValue', Math.min(props.max, Math.max(props.min, (numero.value || props.min) + paso)));
function escribir(e: Event) {
  const v = (e.target as HTMLInputElement).value;
  emit('update:modelValue', v === '' ? '' : Number(v));
}
</script>

<template>
  <div class="ff-cantidad" role="group" :aria-label="titulo">
    <div class="ff-cantidad-fila">
      <strong>{{ titulo }}</strong>
      <div class="ff-cantidad-control">
        <button type="button" :disabled="numero <= min" :aria-label="tx('Quitar uno', 'Remove one')" @click="mover(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg></button>
        <input :value="modelValue" type="number" inputmode="numeric" :min="min" :max="max" :aria-label="titulo" required @input="escribir" />
        <button type="button" :disabled="numero >= max" :aria-label="tx('Agregar uno', 'Add one')" @click="mover(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg></button>
      </div>
    </div>
    <div v-if="rapidos.length" class="ff-cantidad-rapidos">
      <button v-for="n in rapidos" :key="n" type="button" :class="{ elegido: numero === n }" :aria-pressed="numero === n" @click="emit('update:modelValue', n)">{{ texto(n) }}</button>
    </div>
  </div>
</template>

<style scoped>
.ff-cantidad { display: grid; gap: 14px; min-width: 0; font-family: var(--ff-font-body); }
.ff-cantidad-fila { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.ff-cantidad-fila > strong { min-width: 0; color: var(--ui-title); font-size: 1.05rem; font-weight: 600; line-height: 1.3; }
.ff-cantidad-control { display: flex; flex: none; overflow: hidden; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); }
.ff-cantidad-control:focus-within { border-color: var(--ui-accent); }
.ff-cantidad-control button { display: grid; place-items: center; width: 46px; height: 46px; padding: 0; color: var(--ui-accent); border: 0; background: color-mix(in srgb, var(--ui-text) 6%, transparent); cursor: pointer; }
.ff-cantidad-control button:hover:not(:disabled) { background: color-mix(in srgb, var(--ui-accent) 16%, transparent); }
.ff-cantidad-control button:disabled { color: var(--ui-muted); opacity: .5; cursor: not-allowed; }
.ff-cantidad-control svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.ff-cantidad-control input:not(#ff):not(#emb) { width: 54px; height: 46px; min-height: 0; padding: 0; color: var(--ui-title); font: 600 1.25rem/1 var(--ff-font-heading); font-variant-numeric: tabular-nums; text-align: center; border: 0; border-radius: 0; outline: 0; background: none; box-shadow: none; appearance: textfield; }
.ff-cantidad-control input::-webkit-inner-spin-button, .ff-cantidad-control input::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
.ff-cantidad-rapidos { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
.ff-cantidad-rapidos button { min-width: 0; min-height: 44px; padding: 6px 4px; color: var(--ui-text); font: 600 .9rem/1.2 var(--ff-font-body); border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: transparent; cursor: pointer; }
.ff-cantidad-rapidos button:hover { border-color: color-mix(in srgb, var(--ui-accent) 60%, transparent); }
.ff-cantidad-rapidos .elegido { color: var(--ui-title); border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 12%, transparent); box-shadow: inset 0 0 0 1px var(--ui-accent); }
.ff-cantidad button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: -2px; }
</style>
