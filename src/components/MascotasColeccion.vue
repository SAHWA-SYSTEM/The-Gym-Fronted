<script setup lang="ts">
/** Compañeros del socio: el primero es SU mascota (la del servidor); cada 400 días de racha llega uno nuevo. */
import { computed, ref } from 'vue';
import { tx } from '@/composables/useUiLang';
import { etapaVisible, nombreEspecie, nombreEtapa, ordenCompaneros, ropaGanada, type Apariencia, type Genero } from '@/components/mascota/catalogo';
import MascotaFoto from '@/components/mascota/MascotaFoto.vue';

const props = withDefaults(defineProps<{ diasTotales?: number; tipo?: string; genero?: Genero; nombre?: string; cuenta?: string | number; apariencia?: Apariencia | null }>(), { diasTotales: 0, tipo: 'perro', genero: '', nombre: '', cuenta: '', apariencia: null });

const CICLO = 400;
const especie = (t: string) => tx(...nombreEspecie(t, props.genero));
const siguientes = computed(() => ordenCompaneros(props.tipo, String(props.cuenta || 'socio')));
const ganados = computed(() => Math.floor(Math.max(0, props.diasTotales) / CICLO));
const lista = computed(() => [
  { tipo: props.tipo, nombre: props.nombre || especie(props.tipo), dias: props.diasTotales, etapa: etapaVisible(props.diasTotales, props.apariencia), ropa: ropaGanada(props.apariencia?.ropa, props.diasTotales) },
  ...Array.from({ length: Math.min(ganados.value, siguientes.value.length) }, (_, i) => {
    const dias = Math.min(CICLO, props.diasTotales - (i + 1) * CICLO);
    return { tipo: siguientes.value[i]!, nombre: especie(siguientes.value[i]!), dias, etapa: etapaVisible(dias), ropa: undefined };
  }),
]);
const elegido = ref(0);
const vista = computed(() => lista.value[elegido.value] ?? lista.value[0]!);
const porLlegar = computed(() => (ganados.value < siguientes.value.length ? { tipo: siguientes.value[ganados.value]!, faltan: CICLO - (props.diasTotales % CICLO) } : null));
</script>

<template>
  <div class="cc">
    <h3>{{ tx('Compañeros conseguidos', 'Companions earned') }}</h3>
    <div class="cc-vista">
      <MascotaFoto class="cc-foto" :tipo="vista.tipo" :genero="genero" :etapa="vista.etapa" :ropa="vista.ropa" />
      <div class="cc-datos">
        <strong>{{ vista.nombre }}</strong>
        <span>{{ especie(vista.tipo) }}, {{ tx(...nombreEtapa(vista.etapa, genero)).toLowerCase() }}</span>
        <span>{{ vista.dias }} {{ vista.dias === 1 ? tx('día contigo', 'day with you') : tx('días contigo', 'days with you') }}</span>
      </div>
    </div>
    <ul>
      <li v-for="(m, i) in lista" :key="m.tipo">
        <button type="button" :class="{ puesta: i === elegido }" :aria-pressed="i === elegido" @click="elegido = i"><MascotaFoto :tipo="m.tipo" :genero="genero" :etapa="m.etapa" :ropa="m.ropa" /><b>{{ m.nombre }}</b></button>
      </li>
      <li v-if="porLlegar" class="cc-falta"><MascotaFoto :tipo="porLlegar.tipo" :genero="genero" :etapa="3" oculta /><b>{{ tx('Próximo', 'Next') }}</b></li>
    </ul>
    <p v-if="porLlegar">{{ tx(`Tu próximo compañero llega en ${porLlegar.faltan} días de racha.`, `Your next companion arrives in ${porLlegar.faltan} streak days.`) }}</p>
  </div>
</template>

<style scoped>
.cc { min-width: 0; display: grid; gap: 14px; color: var(--ui-text); }
.cc h3 { margin: 0; color: var(--ui-title); font-size: 1.05rem; font-weight: 600; }
.cc-vista { display: grid; grid-template-columns: 132px minmax(0, 1fr); align-items: center; gap: 16px; padding: 10px 16px 10px 10px; border-radius: var(--ui-radius-lg); background: color-mix(in srgb, var(--ui-accent) 14%, transparent); }
.cc-datos { min-width: 0; display: grid; gap: 3px; }
.cc-datos strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; line-height: 1.2; overflow-wrap: anywhere; }
.cc-datos span, .cc p { color: var(--ui-muted); font-size: 0.88rem; }
.cc p { margin: 0; }
.cc ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.cc li button, .cc-falta { width: 100%; display: grid; justify-items: center; gap: 2px; padding: 6px 4px 10px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: var(--ui-title); font: inherit; text-align: center; }
.cc li button { cursor: pointer; }
.cc li button.puesta { box-shadow: inset 0 0 0 2px var(--ui-accent); }
.cc li button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.cc li b { max-width: 100%; font-size: 0.8rem; font-weight: 600; overflow-wrap: anywhere; }
.cc-falta b { color: var(--ui-muted); }
.cc li .mfoto { width: 72px; }
</style>
