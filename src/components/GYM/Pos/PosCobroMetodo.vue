<script setup lang="ts">
import { simboloMoneda } from '@/utils/region';
/**
 * Método de pago y efectivo recibido del punto de venta (venta directa y apartados): tres opciones con ícono y,
 * en efectivo, billetes sugeridos y el cambio a entregar. El padre decide si se puede cobrar.
 */
import { computed, useId } from 'vue';
import FfField from '@/components/ui/FfField.vue';
import { tx } from '@/composables/useUiLang';
import { cambio as calcularCambio, dinero, montosRapidos } from './posUtils';

export type MetodoPos = 'efectivo' | 'tarjeta' | 'transferencia';
const props = defineProps<{ total: number }>();
const metodo = defineModel<MetodoPos>('metodo', { required: true });
const recibido = defineModel<number | string>('recibido', { required: true });

const nombre = `pos-metodo-${useId()}`;
const recibidoNum = computed<number | ''>(() => (recibido.value === '' || recibido.value === null ? '' : Number(recibido.value)));
const cambio = computed(() => calcularCambio(props.total, recibidoNum.value));
const falta = computed(() => recibidoNum.value !== '' && cambio.value === null);
const faltante = computed(() => dinero(props.total - Number(recibidoNum.value || 0)));

const OPCIONES: Array<{ id: MetodoPos; es: string; en: string; d: string }> = [
  { id: 'efectivo', es: 'Efectivo', en: 'Cash', d: 'M3 6h18v12H3zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M6 9.5v5M18 9.5v5' },
  { id: 'tarjeta', es: 'Tarjeta', en: 'Card', d: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 10h20M6 15h4' },
  { id: 'transferencia', es: 'Transferencia', en: 'Transfer', d: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4' },
];
</script>

<template>
  <div class="pm">
    <div class="pm__opciones" role="radiogroup" :aria-label="tx('Método de pago', 'Payment method')">
      <label v-for="o in OPCIONES" :key="o.id" :class="{ on: metodo === o.id }">
        <input v-model="metodo" type="radio" :name="nombre" :value="o.id" />
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="o.d" /></svg>
        <span>{{ tx(o.es, o.en) }}</span>
      </label>
    </div>

    <div v-if="metodo === 'efectivo' && total > 0" class="pm__efectivo">
      <FfField
        v-model="recibido"
        type="number"
        inputmode="decimal"
        :prefix="simboloMoneda()"
        :label="tx('Efectivo recibido', 'Cash received')"
        :min="0"
        :step="0.5"
        :placeholder="dinero(total)"
      />
      <div class="pm__billetes">
        <button v-for="m in montosRapidos(total)" :key="m" type="button" :class="{ on: recibidoNum === m }" @click="recibido = m">{{ dinero(m).replace(/\.00$/, '') }}</button>
      </div>
      <p class="pm__cambio" :class="{ falta }" aria-live="polite">
        <span>{{ falta ? tx('Faltan', 'Short by') : tx('Cambio', 'Change') }}</span>
        <strong>{{ falta ? faltante : dinero(cambio ?? 0) }}</strong>
      </p>
    </div>
  </div>
</template>

<style scoped>
.pm { min-width: 0; display: grid; gap: 14px; }
.pm__opciones { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.pm__opciones label { position: relative; min-width: 0; min-height: 68px; display: grid; justify-items: center; align-content: center; gap: 6px; padding: 10px 4px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); color: var(--ui-text); font-size: 0.78rem; font-weight: 600; text-align: center; cursor: pointer; transition: border-color var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) var(--ui-ease); }
.pm__opciones label:hover { border-color: color-mix(in srgb, var(--ui-accent) 60%, var(--ui-border-strong)); }
.pm__opciones label.on { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 13%, transparent); box-shadow: inset 0 0 0 1px var(--ui-accent); color: var(--ui-title); }
.pm__opciones label:focus-within { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.pm__opciones input { position: absolute; opacity: 0; pointer-events: none; }
.pm__opciones svg { width: 22px; height: 22px; fill: none; stroke: var(--ui-accent); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.pm__efectivo { display: grid; gap: 10px; }
.pm__billetes { display: grid; grid-template-columns: repeat(auto-fit, minmax(66px, 1fr)); gap: 6px; }
.pm__billetes button { min-height: 40px; padding: 0 6px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: transparent; color: var(--ui-title); font: inherit; font-size: 0.84rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; }
.pm__billetes button:hover { border-color: var(--ui-accent); }
.pm__billetes button.on { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 13%, transparent); }
.pm__billetes button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.pm__cambio { --t: var(--ui-success); display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0; padding: 9px 14px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--t) 11%, transparent); color: var(--ui-title); font-size: 0.86rem; font-weight: 600; }
.pm__cambio.falta { --t: var(--ui-warning); }
.pm__cambio strong { color: var(--t); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; font-variant-numeric: tabular-nums; }
</style>
