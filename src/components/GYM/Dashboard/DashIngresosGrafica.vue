<script setup lang="ts">
import { simboloMoneda } from '@/utils/region';
// Ingresos en columnas: cada una es un día, una semana o un mes y la última es la actual. Al tocar una se elige.
import { computed, ref } from 'vue';
import { formatMoney, type PuntoIngreso } from '@/composables/gym/dashboard/dashboardApi';
import { useAlVerse } from '@/composables/useAlVerse';
import { tx } from '@/composables/useUiLang';

const props = defineProps<{ puntos: PuntoIngreso[] }>();
const elegido = defineModel<number>({ required: true });
const caja = ref<HTMLElement | null>(null);
const visto = useAlVerse(caja);
const maximo = computed(() => Math.max(...props.puntos.map((p) => p.valor), 0));
const alto = (p: PuntoIngreso) => (visto.value && maximo.value > 0 && p.valor > 0 ? Math.max(6, (p.valor / maximo.value) * 100) : 0);
/** «$1.1k»: cabe encima de la columna; la cifra exacta se lee arriba al elegirla. */
function breve(n: number): string {
  if (n < 1000) return `${simboloMoneda()}${Math.round(n)}`;
  const [v, u] = n < 999_500 ? [n / 1000, 'k'] : [n / 1e6, 'M'];
  return `${simboloMoneda()}${v < 99.95 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)}${u}`;
}
</script>

<template>
  <div ref="caja" class="ig" :class="{ visto }" role="group" :aria-label="tx('Ingresos anteriores', 'Previous income')" @pointerleave="$event.pointerType === 'mouse' && (elegido = puntos.length - 1)">
    <!-- Clave por posición: al cambiar de periodo las columnas se estiran a su nuevo tamaño en vez de aparecer de golpe. -->
    <button v-for="(p, i) in puntos" :key="i" type="button" :style="{ '--i': i, '--h': `${alto(p)}%` }" :aria-pressed="i === elegido" :aria-label="`${formatMoney(p.valor)} ${p.nombre}`" @click="elegido = i" @pointerenter="$event.pointerType === 'mouse' && (elegido = i)">
      <span class="ig__carril" aria-hidden="true">
        <b v-if="p.valor > 0">{{ breve(p.valor) }}</b>
        <i :class="{ nada: !(p.valor > 0) }"></i>
      </span>
      <span class="ig__dia">{{ p.corto }}</span>
    </button>
  </div>
</template>

<style scoped>
.ig { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: clamp(3px, 0.6vw, 8px); height: clamp(196px, 17vw, 224px); }
.ig button { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0; padding: 0; border: 0; border-radius: var(--db-radius-sm); background: transparent; color: var(--db-muted); font: 500 0.8rem/1.3 var(--ff-font-body); cursor: pointer; -webkit-tap-highlight-color: transparent; }
.ig button:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }
/* El carril guarda arriba el lugar de la cifra; el fondo tenue muestra hasta dónde llega la columna. */
.ig__carril { position: relative; flex: 1; width: min(100%, 50px); margin-top: 22px; border-radius: 12px; background: color-mix(in srgb, var(--db-text) 6%, transparent); transition: background-color var(--ui-dur) var(--db-ease); }
.ig__carril i { position: absolute; inset: auto 0 0; height: var(--h); overflow: hidden; border-radius: 12px; background: linear-gradient(color-mix(in srgb, var(--db-accent) 78%, var(--db-card)), color-mix(in srgb, var(--db-accent) 26%, var(--db-card))); transition: height 0.75s cubic-bezier(0.3, 1.35, 0.55, 1) calc(var(--i) * 55ms), background-color var(--ui-dur) var(--db-ease), box-shadow 0.3s var(--db-ease); }
.ig__carril i::before { content: ''; position: absolute; inset: 0; background: linear-gradient(var(--db-accent), var(--db-btn)); opacity: 0; transition: opacity 0.3s var(--db-ease); }
/* Sin ingresos: un punto en la base, para que no parezca que falta el dato. */
.ig__carril i.nada { inset: auto auto 8px calc(50% - 3px); width: 6px; height: 6px; background: color-mix(in srgb, var(--db-text) 38%, transparent); }
.ig__carril b { position: absolute; left: 50%; bottom: calc(var(--h) + 5px); color: var(--db-text); font: 600 0.76rem/1 var(--ff-font-body); font-variant-numeric: tabular-nums; white-space: nowrap; opacity: 0; transform: translateX(-50%); transition: bottom 0.75s cubic-bezier(0.3, 1.35, 0.55, 1) calc(var(--i) * 55ms), opacity 0.4s var(--db-ease) calc(0.2s + var(--i) * 55ms), color var(--ui-dur) var(--db-ease); }
.visto .ig__carril b { opacity: 1; }
.ig__dia { padding: 3px 8px; border-radius: 99px; white-space: nowrap; transition: background-color var(--ui-dur) var(--db-ease), color var(--ui-dur) var(--db-ease); }

[aria-pressed='true'] .ig__carril { background: color-mix(in srgb, var(--db-accent) 15%, transparent); }
[aria-pressed='true'] .ig__carril i:not(.nada) { box-shadow: 0 8px 26px -8px var(--db-accent); }
[aria-pressed='true'] .ig__carril i:not(.nada)::before { opacity: 1; }
[aria-pressed='true'] .ig__carril i.nada { background: var(--db-accent); }
[aria-pressed='true'] .ig__carril b { color: var(--db-title); font-weight: 700; }
[aria-pressed='true'] .ig__dia { background: color-mix(in srgb, var(--db-accent) 18%, transparent); color: var(--db-title); font-weight: 600; }
/* Un brillo recorre la columna al elegirla; pasa una sola vez. */
[aria-pressed='true'] .ig__carril i:not(.nada)::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent, rgba(255, 255, 255, 0.42), transparent); transform: translateY(100%); animation: ig-brillo 0.9s 0.35s var(--db-ease); }
@keyframes ig-brillo { to { transform: translateY(-100%); } }
@media (max-width: 560px) {
  .ig button { font-size: 0.74rem; }
  .ig__carril { border-radius: 10px; }
  .ig__carril i { border-radius: 10px; }
  .ig__carril b { font-size: 0.7rem; }
  .ig__dia { padding: 3px 5px; }
  /* 8 semanas no caben con fecha: se rotula una sí y una no, contando desde la actual */
  .ig:has(button:nth-of-type(8)) button:nth-of-type(odd):not([aria-pressed='true']) .ig__dia { visibility: hidden; }
  .ig:has(button:nth-of-type(8)) button:has(+ button[aria-pressed='true']) .ig__dia, .ig:has(button:nth-of-type(8)) button[aria-pressed='true'] + button .ig__dia { visibility: hidden; }
}
@media (prefers-reduced-motion: reduce) {
  .ig__carril i, .ig__carril b { transition: none; }
  [aria-pressed='true'] .ig__carril i:not(.nada)::after { animation: none; }
}
</style>
