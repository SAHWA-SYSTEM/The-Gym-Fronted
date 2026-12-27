<script setup lang="ts" generic="T extends string | number">
/** Lista desplegable propia (en lugar del <select> del navegador): botón con el valor y lista con teclado. */
import { tx } from '@/composables/useUiLang';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';

const props = withDefaults(defineProps<{ modelValue: T; opciones: ReadonlyArray<{ valor: T; texto: string; detalle?: string }>; etiqueta: string; /** Muestra la etiqueta dentro del botón: «Ordenar: Nombre». */ conEtiqueta?: boolean; /** Campo para filtrar listas largas. */ buscador?: boolean }>(), { conEtiqueta: false, buscador: false });
const emit = defineEmits<{ 'update:modelValue': [v: T] }>();
const id = useId();
const raiz = ref<HTMLElement | null>(null), boton = ref<HTMLButtonElement | null>(null);
const abierto = ref(false), arriba = ref(false), alto = ref(320), marcada = ref(0);
const filtro = ref(''), campo = ref<HTMLInputElement | null>(null);
const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const visibles = computed(() => (filtro.value.trim() ? props.opciones.filter((o) => llano(o.texto).includes(llano(filtro.value.trim()))) : props.opciones));
const actual = computed(() => props.opciones.find((o) => o.valor === props.modelValue));

const verMarcada = () => raiz.value?.querySelectorAll('[role="option"]')[marcada.value]?.scrollIntoView({ block: 'nearest' });
async function abrir() {
  const c = boton.value!.getBoundingClientRect(), barra = document.querySelector('.sh-bottom')?.getBoundingClientRect().height ?? 0, abajo = innerHeight - c.bottom - barra - 16;
  arriba.value = abajo < 220 && c.top > abajo;
  alto.value = Math.max(150, Math.min(340, arriba.value ? c.top - 80 : abajo));
  filtro.value = '';
  marcada.value = Math.max(0, props.opciones.findIndex((o) => o.valor === props.modelValue));
  abierto.value = true; await nextTick(); verMarcada(); campo.value?.focus({ preventScroll: true });
}
const elegir = (v: T) => { abierto.value = false; if (v !== props.modelValue) emit('update:modelValue', v); boton.value?.focus({ preventScroll: true }); };
function tecla(e: KeyboardEvent) {
  if (!abierto.value) { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); void abrir(); } return; }
  const n = visibles.value.length, escribe = e.target === campo.value;
  if (escribe && ['Home', 'End', ' '].includes(e.key)) return;
  const j = { ArrowDown: marcada.value + 1, ArrowUp: marcada.value - 1, Home: 0, End: n - 1 }[e.key];
  if (j !== undefined) { e.preventDefault(); if (!n) return; marcada.value = (j + n) % n; void nextTick(verMarcada); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const o = visibles.value[marcada.value]; if (o) elegir(o.valor); }
  else if (e.key === 'Escape') { e.stopPropagation(); abierto.value = false; boton.value?.focus({ preventScroll: true }); }
  else if (e.key === 'Tab') abierto.value = false;
}
const afuera = (e: Event) => { if (!raiz.value?.contains(e.target as Node)) abierto.value = false; };
onMounted(() => document.addEventListener('pointerdown', afuera));
onBeforeUnmount(() => document.removeEventListener('pointerdown', afuera));
</script>

<template>
  <div ref="raiz" class="ff-sel" :class="{ abierto, arriba }">
    <button ref="boton" type="button" role="combobox" class="ff-sel__boton" :aria-label="`${etiqueta}: ${actual?.texto ?? ''}`" aria-haspopup="listbox" :aria-expanded="abierto" :aria-controls="id" :aria-activedescendant="abierto ? `${id}-${marcada}` : undefined" @click="abierto ? (abierto = false) : abrir()" @keydown="tecla">
      <span><small v-if="conEtiqueta">{{ etiqueta }}</small>{{ actual?.texto ?? etiqueta }}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <ul v-if="abierto" :id="id" role="listbox" :aria-label="etiqueta" :style="{ maxHeight: `${alto}px` }" @keydown="tecla">
      <li v-if="buscador" role="presentation" class="ff-sel__buscar"><input ref="campo" v-model="filtro" type="search" autocomplete="off" :placeholder="tx('Buscar', 'Search')" :aria-label="tx('Buscar', 'Search')" :aria-controls="id" @input="marcada = 0"></li>
      <li v-if="!visibles.length" role="presentation" class="ff-sel__nada">{{ tx('Sin resultados', 'No results') }}</li>
      <li v-for="(o, i) in visibles" :id="`${id}-${i}`" :key="o.valor" role="option" :aria-selected="o.valor === modelValue" :class="{ marcada: i === marcada }" @click="elegir(o.valor)" @pointermove="marcada = i">
        <span>{{ o.texto }}<small v-if="o.detalle">{{ o.detalle }}</small></span><svg v-if="o.valor === modelValue" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.500 19 7.500" /></svg>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.ff-sel { position: relative; min-width: 0; }
.ff-sel.abierto { z-index: 30; }
.ff-sel__boton { width: 100%; min-height: 48px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 14px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-input, var(--ui-surface)); color: var(--ui-title); font: inherit; font-size: 0.95rem; font-weight: 600; text-align: left; cursor: pointer; }
.ff-sel__boton span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ff-sel__boton small { margin-right: 7px; color: var(--ui-muted); font-size: 0.88rem; font-weight: 500; }
.ff-sel svg { width: 18px; height: 18px; flex: none; fill: none; stroke: var(--ui-accent); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.ff-sel__boton svg { transition: transform var(--ui-dur) var(--ui-ease); }
.abierto .ff-sel__boton svg { transform: rotate(180deg); }
.ff-sel ul { position: absolute; top: calc(100% + 6px); left: 0; right: 0; min-width: 190px; margin: 0; padding: 6px; overflow-y: auto; overscroll-behavior: contain; list-style: none; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-surface); box-shadow: 0 14px 34px color-mix(in srgb, var(--ui-bg) 70%, transparent); }
.ff-sel.arriba ul { top: auto; bottom: calc(100% + 6px); }
.ff-sel li { min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: calc(var(--ui-radius) - 4px); color: var(--ui-text); font-size: 0.95rem; line-height: 1.3; cursor: pointer; }
.ff-sel li small { display: block; color: var(--ui-muted); font-size: 0.82rem; }
.ff-sel li.marcada { background: color-mix(in srgb, var(--ui-text) 10%, transparent); }
.ff-sel li[aria-selected='true'] { color: var(--ui-title); font-weight: 600; }
.ff-sel__buscar.ff-sel__buscar { position: sticky; top: 0; z-index: 1; padding: 0; background: inherit; }
.ff-sel__buscar input { width: 100%; min-height: 44px; padding: 0 12px; border: 1px solid var(--ui-border-strong); border-radius: 10px; color: var(--ui-title); background: var(--ui-input); font: inherit; outline: none; }
.ff-sel__buscar input:focus { border-color: var(--ui-primary); }
.ff-sel__nada.ff-sel__nada { color: var(--ui-text); cursor: default; }
</style>
