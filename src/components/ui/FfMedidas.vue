<script setup lang="ts">
/**
 * Medidas del cuerpo de un socio: el peso manda, el IMC se lee en su escala y el resto va en una lista corta.
 * Recibe los textos ya formateados ("80.0 kg", "—"); no calcula medidas nuevas.
 */
import { computed } from 'vue';
import { tx } from '@/composables/useUiLang';

const props = defineProps<{
  pesoInicial?: string;
  pesoActual?: string;
  imc?: string;
  /** Anclas del recorrido de ayuda. */
  ids?: { inicial: string; actual: string; imc: string };
  otras: Array<{ id?: string; etiqueta: string; valor?: string }>;
}>();

const SIN_DATO = '—';
const numero = (texto?: string) => {
  const n = Number.parseFloat(String(texto ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};
const cambio = computed(() => {
  const a = numero(props.pesoInicial);
  const b = numero(props.pesoActual);
  if (a === null || b === null) return null;
  const d = Math.round((b - a) * 10) / 10;
  return d === 0 ? tx('Igual que al empezar', 'Same as at the start') : `${d > 0 ? '+' : '−'}${Math.abs(d)} kg ${tx('desde que empezó', 'since the start')}`;
});

// Escala de 15 a 40: cortes de referencia de la OMS para adultos.
const MIN = 15;
const MAX = 40;
const TRAMOS = [
  { hasta: 18.5, clase: 'bajo', es: 'Bajo', en: 'Low' },
  { hasta: 25, clase: 'normal', es: 'Normal', en: 'Normal' },
  { hasta: 30, clase: 'alto', es: 'Alto', en: 'High' },
  { hasta: MAX, clase: 'muy-alto', es: 'Muy alto', en: 'Very high' },
];
const valorImc = computed(() => numero(props.imc));
const tramo = computed(() => {
  const v = valorImc.value;
  return v === null ? null : TRAMOS.find((x) => v < x.hasta) ?? TRAMOS[TRAMOS.length - 1]!;
});
const posicion = computed(() => (valorImc.value === null ? 0 : Math.min(98, Math.max(2, ((valorImc.value - MIN) / (MAX - MIN)) * 100))));
const ancho = (i: number) => TRAMOS[i]!.hasta - (i ? TRAMOS[i - 1]!.hasta : MIN);
const vacio = (v?: string) => !v || v === SIN_DATO;
</script>

<template>
  <div class="ff-medidas">
    <div class="ff-medidas-peso">
      <div :id="ids?.actual">
        <span>{{ tx('Peso actual', 'Current weight') }}</span>
        <strong>{{ pesoActual || SIN_DATO }}</strong>
      </div>
      <p :id="ids?.inicial">
        <template v-if="cambio"><b>{{ cambio }}</b></template>
        <span>{{ tx('Empezó con', 'Started at') }} {{ pesoInicial || SIN_DATO }}</span>
      </p>
    </div>

    <div :id="ids?.imc" class="ff-medidas-imc">
      <p>
        <span>{{ tx('Índice de masa corporal', 'Body mass index') }}</span>
        <strong>{{ imc || SIN_DATO }}<em v-if="tramo" :class="`es-${tramo.clase}`">{{ tx(tramo.es, tramo.en) }}</em></strong>
      </p>
      <div v-if="tramo" class="ff-medidas-escala" aria-hidden="true">
        <i v-for="(x, i) in TRAMOS" :key="x.clase" :class="`es-${x.clase}`" :style="{ flexGrow: ancho(i) }"></i>
        <b :style="{ left: `${posicion}%` }"></b>
      </div>
    </div>

    <dl>
      <div v-for="m in otras" :id="m.id" :key="m.etiqueta" :class="{ 'sin-dato': vacio(m.valor) }">
        <dt>{{ m.etiqueta }}</dt>
        <dd>{{ vacio(m.valor) ? tx('Sin registrar', 'Not recorded') : m.valor }}</dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.ff-medidas { min-width: 0; }
.ff-medidas-peso { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 10px 24px; }
.ff-medidas-peso span { color: var(--ui-label); font-size: .88rem; }
.ff-medidas-peso strong { display: block; margin-top: 4px; color: var(--ui-title); font: 600 2.9rem/1 var(--ff-font-heading); font-variant-numeric: tabular-nums; }
.ff-medidas-peso p { display: grid; gap: 3px; margin: 0; text-align: right; }
.ff-medidas-peso b { color: var(--ui-title); font-size: .95rem; font-weight: 600; }
.ff-medidas-imc { margin-top: 22px; padding: 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 5%, transparent); }
.ff-medidas-imc p { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 16px; margin: 0; color: var(--ui-label); font-size: .88rem; }
.ff-medidas-imc strong { display: inline-flex; align-items: baseline; gap: 10px; color: var(--ui-title); font: 600 1.35rem/1.1 var(--ff-font-heading); }
.ff-medidas-imc em { color: var(--tono); font: 600 .88rem var(--ff-font-body); }
.ff-medidas-escala { position: relative; display: flex; gap: 3px; margin: 16px 0 4px; }
.ff-medidas-escala i { flex: 1 1 0; height: 8px; border-radius: 99px; background: color-mix(in srgb, var(--tono) 62%, transparent); }
.ff-medidas-escala b { position: absolute; top: 50%; width: 18px; height: 18px; border: 4px solid var(--ui-title); border-radius: 50%; background: var(--ui-surface); transform: translate(-50%, -50%); }
.es-bajo { --tono: var(--ui-accent); }
.es-normal { --tono: var(--ui-success); }
.es-alto { --tono: var(--ui-warning); }
.es-muy-alto { --tono: var(--ui-danger); }
dl { margin: 12px 0 0; }
dl div { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding: 12px 0; border-top: 1px solid color-mix(in srgb, var(--ui-text) 9%, transparent); }
dl div:first-child { border-top: 0; }
dl div:last-child { padding-bottom: 0; }
dt { color: var(--ui-label); font-size: .92rem; }
dd { margin: 0; color: var(--ui-title); font-size: 1rem; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sin-dato dd { color: var(--ui-muted); font-size: .88rem; font-weight: 500; }
@media (max-width: 480px) {
  .ff-medidas-peso strong { font-size: 2.5rem; }
  .ff-medidas-peso p { text-align: left; }
}
</style>
