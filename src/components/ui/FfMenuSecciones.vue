<script setup lang="ts">
/**
 * Menú de una pantalla larga (perfil, configuración): un botón que dice en qué sección vas y abre la lista completa.
 * No oculta contenido: solo lleva a cada sección (useSeccionesPagina). Con `lista`, en computadora se ve como lista fija.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { tx } from '@/composables/useUiLang';

export interface SeccionMenu { id: string; titulo: string; detalle?: string; icono: string[] }
const props = defineProps<{ secciones: SeccionMenu[]; activa: string; etiqueta?: string; lista?: boolean }>();
const emit = defineEmits<{ ir: [id: string] }>();

const panel = useId();
const raiz = ref<HTMLElement | null>(null);
const boton = ref<HTMLButtonElement | null>(null);
const abierto = ref(false);
const alto = ref(420);
const actual = computed(() => props.secciones.find((s) => s.id === props.activa) ?? props.secciones[0]);
const opciones = () => [...(raiz.value?.querySelectorAll<HTMLButtonElement>('.ff-secciones-item') ?? [])];

async function abrir() {
  // La lista cabe entre el botón y la barra inferior; si no alcanza, se desplaza por dentro.
  const fondo = boton.value?.getBoundingClientRect().bottom ?? 0;
  const barra = document.querySelector('.sh-bottom')?.getBoundingClientRect().height ?? 0;
  alto.value = Math.max(200, window.innerHeight - fondo - barra - 24);
  abierto.value = true;
  await nextTick();
  opciones()[Math.max(0, props.secciones.findIndex((s) => s.id === props.activa))]?.focus({ preventScroll: true });
}
function cerrar(volver = false) {
  if (!abierto.value) return;
  abierto.value = false;
  if (volver) boton.value?.focus({ preventScroll: true });
}
function elegir(id: string) {
  cerrar(true);
  emit('ir', id);
}
function teclado(e: KeyboardEvent) {
  if (e.key === 'Escape' && abierto.value) { e.stopPropagation(); cerrar(true); return; }
  const lista = opciones();
  const i = lista.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  const j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: lista.length - 1 }[e.key];
  if (j === undefined) return;
  e.preventDefault();
  lista[(j + lista.length) % lista.length]?.focus();
}
const afuera = (e: Event) => { if (!raiz.value?.contains(e.target as Node)) cerrar(); };
onMounted(() => document.addEventListener('pointerdown', afuera));
onBeforeUnmount(() => document.removeEventListener('pointerdown', afuera));
</script>

<template>
  <nav ref="raiz" class="ff-secciones" :class="{ abierto, 'con-lista': lista }" :aria-label="etiqueta || tx('Secciones', 'Sections')" @keydown="teclado">
    <button ref="boton" type="button" class="ff-secciones-boton" :aria-expanded="abierto" :aria-controls="panel" @click="abierto ? cerrar() : abrir()">
      <svg v-if="actual" viewBox="0 0 24 24" aria-hidden="true"><path v-for="d in actual.icono" :key="d" :d="d" /></svg>
      <span><small>{{ tx('Ir a', 'Go to') }}</small><strong>{{ actual?.titulo }}</strong></span>
      <svg class="flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <div :id="panel" class="ff-secciones-lista" :style="{ '--alto': `${alto}px` }">
      <button
        v-for="s in secciones"
        :key="s.id"
        type="button"
        class="ff-secciones-item"
        :class="{ active: s.id === activa }"
        :aria-current="s.id === activa ? 'true' : undefined"
        @click="elegir(s.id)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path v-for="d in s.icono" :key="d" :d="d" /></svg>
        <span><strong>{{ s.titulo }}</strong><small v-if="s.detalle">{{ s.detalle }}</small></span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.ff-secciones { position: relative; z-index: 6; min-width: 0; font-family: var(--ff-font-body); }
.ff-secciones svg { flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

.ff-secciones-boton {
  display: flex; align-items: center; gap: 13px; width: 100%; min-height: 58px; padding: 8px 16px; text-align: left; color: var(--ui-accent);
  border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius-lg); background: var(--ui-surface); cursor: pointer; transition: border-color .16s ease;
}
.ff-secciones-boton span { flex: 1; min-width: 0; }
.ff-secciones-boton small { display: block; color: var(--ui-label); font-size: .8rem; line-height: 1.3; }
.ff-secciones-boton strong { display: block; overflow: hidden; color: var(--ui-title); font-size: 1rem; font-weight: 600; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
.ff-secciones-boton .flecha { stroke-width: 2.2; transition: transform .18s ease; }
.abierto .flecha { transform: rotate(180deg); }
.ff-secciones-boton:hover, .abierto .ff-secciones-boton { border-color: color-mix(in srgb, var(--ui-accent) 60%, transparent); }

.ff-secciones-lista { display: none; }
.abierto .ff-secciones-lista {
  position: absolute; top: calc(100% + 8px); left: 0; right: 0; display: grid; gap: 2px; max-height: min(var(--alto), 460px); padding: 8px; overflow-y: auto; overscroll-behavior: contain;
  border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius-lg); background: var(--ui-surface);
  box-shadow: 0 22px 44px -16px color-mix(in srgb, var(--ui-bg) 60%, #000); animation: ff-secciones-abre .16s ease-out;
}
@keyframes ff-secciones-abre { from { opacity: 0; transform: translateY(-6px); } }
.ff-secciones-item {
  display: flex; align-items: center; gap: 13px; width: 100%; min-height: 50px; padding: 8px 12px; text-align: left; color: var(--ui-label);
  border: 0; border-radius: var(--ui-radius); background: transparent; cursor: pointer; transition: background-color .16s ease, color .16s ease;
}
.ff-secciones-item span { min-width: 0; }
.ff-secciones-item strong { display: block; color: var(--ui-text); font-size: .94rem; font-weight: 600; line-height: 1.3; }
.ff-secciones-item small { display: block; margin-top: 1px; color: var(--ui-label); font-size: .8rem; line-height: 1.3; }
.ff-secciones-item:hover { background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.ff-secciones-item.active { color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 13%, transparent); }
.ff-secciones-item.active strong { color: var(--ui-title); }
.ff-secciones :is(.ff-secciones-boton, .ff-secciones-item):focus-visible { outline: 2px solid var(--ui-accent); outline-offset: -2px; box-shadow: none; }

@media (min-width: 901px) {
  .con-lista .ff-secciones-boton { display: none; }
  .con-lista .ff-secciones-lista { position: static; display: grid; gap: 2px; max-height: none; padding: 0; border: 0; background: none; box-shadow: none; animation: none; }
}
@media (max-width: 900px) {
  .ff-secciones { position: sticky; top: calc(var(--sh-top-h, 0px) + env(safe-area-inset-top) + 8px); }
  .ff-secciones-boton { min-height: 54px; box-shadow: 0 10px 24px -14px color-mix(in srgb, var(--ui-bg) 80%, transparent); }
}
/* Poco alto o celular: solo los nombres, para ver la lista entera de una vez */
@media (min-width: 901px) and (max-height: 760px) {
  .abierto:not(.con-lista) .ff-secciones-item small { display: none; }
  .abierto:not(.con-lista) .ff-secciones-item { min-height: 46px; padding-block: 5px; }
}
@media (max-width: 900px) {
  .abierto .ff-secciones-item small { display: none; }
  .abierto .ff-secciones-item { min-height: 46px; padding-block: 5px; }
}
@media (prefers-reduced-motion: reduce) {
  .abierto .ff-secciones-lista { animation: none; }
}
</style>
