<script setup lang="ts">
// Lista de pasos por completar (primeros pasos y configuración de la sede):
// lo que falta, con su botón; lo ya hecho se resume en una línea.
import { computed } from 'vue';
import DashPanel from './DashPanel.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { tx } from '@/composables/useUiLang';

export interface DashPaso { clave: string; titulo: string; detalle: string; hecho: boolean; requerido?: boolean }
const props = defineProps<{ titulo: string; progreso: number; pasos: DashPaso[] }>();
const emit = defineEmits<{ ir: [clave: string]; ocultar: [] }>();
const faltan = computed(() => props.pasos.filter((p) => !p.hecho));
const listos = computed(() => props.pasos.filter((p) => p.hecho));
</script>

<template>
  <DashPanel tag="section" :title="titulo">
    <template #actions><button type="button" class="db-link" @click="emit('ocultar')">{{ tx('Ocultar', 'Hide') }}</button></template>
    <div class="pa__avance">
      <div class="pa__barra" role="progressbar" :aria-valuenow="progreso" aria-valuemin="0" aria-valuemax="100" :aria-label="titulo"><i :style="{ width: `${progreso}%` }"></i></div>
      <span>{{ listos.length }} {{ tx('de', 'of') }} {{ pasos.length }}</span>
    </div>
    <ul class="pa__lista">
      <li v-for="p in faltan" :key="p.clave">
        <div>
          <strong>{{ p.titulo }}<em v-if="p.requerido">{{ tx('Necesario', 'Required') }}</em></strong>
          <small>{{ p.detalle }}</small>
        </div>
        <FfButton variante="secundario" tamano="sm" :aria-label="`${tx('Configurar', 'Set up')}: ${p.titulo}`" @click="emit('ir', p.clave)">{{ tx('Configurar', 'Set up') }}</FfButton>
      </li>
    </ul>
    <p v-if="listos.length" class="pa__listos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>{{ tx('Listo', 'Done') }}: {{ listos.map((p) => p.titulo).join(', ') }}</p>
  </DashPanel>
</template>

<style scoped>
.pa__avance { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; color: var(--db-title); font-size: 0.86rem; font-weight: 600; white-space: nowrap; }
.pa__barra { flex: 1; height: 8px; overflow: hidden; border-radius: 4px; background: color-mix(in srgb, var(--db-text) 12%, transparent); }
.pa__barra i { display: block; height: 100%; border-radius: inherit; background: var(--db-accent); }
.pa__lista { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
.pa__lista li { display: flex; align-items: center; gap: 14px; min-width: 0; padding: 12px 14px; border-radius: var(--db-radius-sm); background: var(--db-hover); }
.pa__lista div { flex: 1; min-width: 0; display: grid; gap: 2px; }
.pa__lista strong { color: var(--db-title); font-size: 0.93rem; font-weight: 600; }
.pa__lista em { display: inline-block; margin-left: 8px; color: var(--db-warning); font-size: 0.78rem; font-style: normal; font-weight: 600; }
.pa__lista small { font-size: 0.82rem; line-height: 1.35; }
.pa__listos { display: flex; align-items: flex-start; gap: 8px; margin: 14px 0 0; font-size: 0.84rem; line-height: 1.45; }
.pa__listos svg { flex: none; width: 18px; height: 18px; margin-top: 1px; fill: none; stroke: var(--db-success); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
</style>
