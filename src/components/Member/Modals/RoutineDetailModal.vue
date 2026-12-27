<script setup>
/** Cómo se hace un ejercicio: animación, series sugeridas y pasos. */
import '../miembro.css';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { urlMedioORespaldo } from '@/utils/medios';
import { tx } from '@/composables/useUiLang';
import { nombreEjercicio } from '../Routines/nombresEjercicio.js';

defineProps({
  routine: { type: Object, required: true },
  isSaved: { type: Boolean, default: false },
  t: { type: Object, required: true },
  description: { type: String, required: true },
  instructionsList: { type: Array, required: true },
  prescribedSets: { type: String, required: true },
  prescribedReps: { type: String, required: true },
  prescribedRest: { type: String, required: true },
  translateLevel: { type: Function, required: true }
});
defineEmits(['close', 'toggle-save']);
const nombre = (x) => nombreEjercicio(x, tx('es', 'en'));
</script>

<template>
  <FfDialogo :titulo="nombre(routine.name)" :subtitulo="[nombre(routine.target), nombre(routine.equipment), translateLevel(routine.level)].filter(Boolean).join(', ')" ancho="lg" @cerrar="$emit('close')">
    <div class="rd">
      <div class="rd-lado">
        <img v-if="routine.gif_url || routine.image" :src="urlMedioORespaldo(routine.gif_url || routine.image)" :alt="routine.name" @error="(e) => { e.target.style.display = 'none'; }" />
        <dl><div><dt>{{ tx('Series', 'Sets') }}</dt><dd>{{ prescribedSets }}</dd></div><div><dt>{{ tx('Repeticiones', 'Reps') }}</dt><dd>{{ prescribedReps.replace(' reps', '') }}</dd></div><div><dt>{{ tx('Descanso', 'Rest') }}</dt><dd>{{ prescribedRest }}</dd></div></dl>
      </div>
      <div class="rd-pasos">
        <h3>{{ tx('Paso a paso', 'Step by step') }}</h3>
        <ol><li v-for="(paso, i) in instructionsList" :key="i"><b>{{ i + 1 }}</b><span>{{ paso }}</span></li></ol>
      </div>
    </div>
    <template #pie>
      <FfButton variante="secundario" @click="$emit('close')">{{ tx('Cerrar', 'Close') }}</FfButton>
      <FfButton v-if="t.addRoutineBtn" @click="$emit('toggle-save', routine)">{{ isSaved ? t.removeRoutineBtn : t.addRoutineBtn }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.rd { display: grid; grid-template-columns: minmax(0, 0.85fr) minmax(0, 1fr); gap: 24px; }
.rd-lado { display: grid; align-content: start; gap: 16px; }
.rd img { width: 100%; aspect-ratio: 1; object-fit: contain; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 92%, var(--ui-bg)); }
.rd dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0; }
.rd dt { color: var(--ui-muted); font-size: 0.86rem; }
.rd dd { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.15rem; font-weight: 600; line-height: 1.25; }
.rd h3 { margin: 0 0 12px; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.2rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.rd ol { display: grid; gap: 14px; margin: 0; padding: 0; list-style: none; }
.rd li { display: flex; gap: 12px; color: var(--ui-text); line-height: 1.55; }
.rd li b { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--ui-accent) 17%, transparent); color: var(--ui-accent); }
@media (max-width: 720px) { .rd { grid-template-columns: minmax(0, 1fr); } .rd img { width: auto; max-width: 100%; height: 300px; justify-self: center; } }
</style>
