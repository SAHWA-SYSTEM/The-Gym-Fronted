<script setup lang="ts" generic="T extends string">
/** Elegir una opción viendo todas a la vez (sustituye a la lista desplegable cuando son pocas). Ranura `muestra`: vista previa. */
import { ref } from 'vue';

export interface OpcionVisual<V extends string = string> { valor: V; texto: string; detalle?: string; desactivada?: boolean }
const props = defineProps<{ modelValue: T; etiqueta: string; opciones: ReadonlyArray<OpcionVisual<T>>; columnas?: number }>();
const emit = defineEmits<{ 'update:modelValue': [valor: T]; cambio: [valor: T] }>();
defineSlots<{ muestra?(p: { opcion: OpcionVisual<T> }): unknown }>();
const raiz = ref<HTMLElement | null>(null);

function elegir(valor: T) {
  if (valor === props.modelValue) return;
  emit('update:modelValue', valor);
  emit('cambio', valor);
}
function teclado(e: KeyboardEvent, i: number) {
  const paso = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0;
  if (!paso) return;
  e.preventDefault();
  const n = props.opciones.length;
  let j = i;
  do { j = (j + paso + n) % n; } while (props.opciones[j]!.desactivada && j !== i);
  elegir(props.opciones[j]!.valor);
  raiz.value?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[j]?.focus();
}
</script>

<template>
  <div ref="raiz" class="ff-opciones" :data-n="columnas || opciones.length" role="radiogroup" :aria-label="etiqueta" :style="{ '--columnas': columnas || opciones.length }">
    <button
      v-for="(o, i) in opciones"
      :key="o.valor"
      type="button"
      role="radio"
      class="ff-opcion"
      :class="{ elegida: o.valor === modelValue, 'con-detalle': o.detalle }"
      :aria-checked="o.valor === modelValue"
      :tabindex="o.valor === modelValue || (i === 0 && !opciones.some((x) => x.valor === modelValue)) ? 0 : -1"
      :disabled="o.desactivada"
      @click="elegir(o.valor)"
      @keydown="teclado($event, i)"
    >
      <span v-if="$slots.muestra" class="ff-opcion-muestra" aria-hidden="true"><slot name="muestra" :opcion="o" /></span>
      <strong>{{ o.texto }}</strong>
      <small v-if="o.detalle">{{ o.detalle }}</small>
    </button>
  </div>
</template>

<style scoped>
.ff-opciones { display: grid; grid-template-columns: repeat(var(--columnas), minmax(0, 1fr)); gap: 10px; width: 100%; }
.ff-opcion {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-width: 0; min-height: 48px; padding: 11px 12px;
  color: var(--ui-text); font-family: var(--ff-font-body); text-align: center; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius);
  background: transparent; cursor: pointer; transition: border-color .16s ease, background-color .16s ease;
}
.ff-opcion.con-detalle { align-items: flex-start; justify-content: flex-start; padding: 13px 14px; text-align: left; }
.ff-opcion strong { font-size: .92rem; font-weight: 600; line-height: 1.3; }
.ff-opcion small { color: var(--ui-label); font-size: .82rem; font-weight: 400; line-height: 1.4; }
.ff-opcion-muestra { display: grid; place-items: center; width: 100%; height: 48px; color: var(--ui-title); }
.ff-opcion:hover:not(:disabled) { border-color: color-mix(in srgb, var(--ui-accent) 60%, transparent); }
.ff-opcion.elegida { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 12%, transparent); box-shadow: inset 0 0 0 1px var(--ui-accent); }
.ff-opcion.elegida strong { color: var(--ui-title); }
.ff-opcion:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ff-opcion:disabled { opacity: .45; cursor: not-allowed; }
@media (max-width: 640px) {
  .ff-opciones { gap: 8px; }
  .ff-opciones[data-n="4"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ff-opciones:has(.con-detalle) { grid-template-columns: minmax(0, 1fr); }
}
</style>
