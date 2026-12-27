<script setup lang="ts">
// Confirmación para abrir o cerrar el gimnasio el resto del día.
// Se guarda como fecha especial «Cambio manual desde Dashboard».
import { computed } from 'vue';
import DashOverlay from './DashOverlay.vue';
import type { GymNextState } from '@/composables/gym/dashboard/useGymOpenState';

const props = defineProps<{
  next: GymNextState | null;
  saving: boolean;
  error: string;
  lang: string;
}>();
const emit = defineEmits<{ cancel: []; confirm: [] }>();

const copy = computed(() => {
  const en = props.lang === 'en';
  const record: [string, string] = en
    ? ['Saved as a special date', 'It is stored as "Cambio manual desde Dashboard" in Special dates.']
    : ['Se registra', 'Queda guardado como fecha especial: «Cambio manual desde Dashboard».'];
  const base = en
    ? { cancel: 'Cancel', saving: 'Saving...' }
    : { cancel: 'Cancelar', saving: 'Guardando...' };
  if (props.next === 'cerrado') {
    return en
      ? { ...base, title: 'Close the gym', sub: 'You are about to mark the gym as closed for the rest of the day.', confirm: 'Close gym',
          steps: [['Closed today', 'It will show as closed for the rest of the day.'], ['Members see it', 'Members will see that the gym is closed.'], record] }
      : { ...base, title: 'Cerrar el gimnasio', sub: 'Vas a marcar el gimnasio como cerrado durante el resto del día.', confirm: 'Cerrar gimnasio',
          steps: [['Se cierra hoy', 'Quedará como cerrado durante el resto del día.'], ['Los miembros lo ven', 'Verán que el gimnasio está cerrado.'], record] };
  }
  return en
    ? { ...base, title: 'Open the gym', sub: 'You are about to mark the gym as open for the rest of the day, even outside its usual hours.', confirm: 'Open gym',
        steps: [['Open today', 'It will show as open for the rest of the day, even outside its usual hours.'], ['Members see it', 'Members will see that the gym is open.'], record] }
    : { ...base, title: 'Abrir el gimnasio', sub: 'Vas a marcar el gimnasio como abierto durante el resto del día, incluso fuera de su horario habitual.', confirm: 'Abrir gimnasio',
        steps: [['Se abre hoy', 'Quedará como abierto el resto del día, aunque sea fuera de su horario habitual.'], ['Los miembros lo ven', 'Verán que el gimnasio está abierto.'], record] };
});
</script>

<template>
  <DashOverlay :open="!!next" @close="emit('cancel')">
    <section class="confirm" :class="next === 'cerrado' ? 'is-close' : 'is-open'" role="alertdialog" aria-modal="true" aria-labelledby="gym-status-title" aria-describedby="gym-status-desc">
      <span class="ico" aria-hidden="true">
        <svg v-if="next === 'cerrado'" viewBox="0 0 24 24"><path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14M2 20h20M14 12v.01" /></svg>
        <svg v-else viewBox="0 0 24 24"><path d="M13 4h3a2 2 0 0 1 2 2v14M2 20h3M13 20h9M10 12v.01M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z" /></svg>
      </span>
      <h2 id="gym-status-title">{{ copy.title }}</h2>
      <p id="gym-status-desc" class="sub">{{ copy.sub }}</p>
      <ol>
        <li v-for="(step, i) in copy.steps" :key="i">
          <span class="num">{{ i + 1 }}</span>
          <div><strong>{{ step[0] }}</strong><small>{{ step[1] }}</small></div>
        </li>
      </ol>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="button" class="btn ghost" :disabled="saving" @click="emit('cancel')">{{ copy.cancel }}</button>
        <button type="button" class="btn primary" :disabled="saving" @click="emit('confirm')">{{ saving ? copy.saving : copy.confirm }}</button>
      </div>
    </section>
  </DashOverlay>
</template>

<style scoped>
.confirm {
  --tone: var(--db-success);
  width: min(460px, 100%);
  padding: clamp(20px, 4vw, 30px);
  border: 1px solid var(--db-line-2);
  border-radius: calc(var(--db-radius) * 1.2);
  background: var(--db-card);
  color: var(--db-text);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
}
.confirm.is-close { --tone: var(--db-danger); }
.ico { display: grid; place-items: center; width: 54px; height: 54px; margin-bottom: 14px; border-radius: 16px; background: color-mix(in srgb, var(--tone) 15%, transparent); color: var(--tone); }
.ico svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
h2 { margin: 0; color: var(--db-title); font-size: 1.3rem; font-weight: 700; }
.sub { margin: 8px 0 18px; color: var(--db-muted); font-size: 0.9rem; line-height: 1.5; }
ol { display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 0; list-style: none; }
li { display: flex; gap: 12px; }
.num { display: grid; flex: none; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: color-mix(in srgb, var(--tone) 18%, transparent); color: var(--tone); font-size: 0.78rem; font-weight: 800; }
li strong { display: block; color: var(--db-title); font-size: 0.88rem; }
li small { display: block; margin-top: 2px; color: var(--db-muted); font-size: 0.8rem; line-height: 1.4; }
.err { margin: 16px 0 0; padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, var(--db-danger) 12%, transparent); color: color-mix(in srgb, var(--ui-danger) 35%, #fff); font-size: 0.84rem; }
.actions { display: flex; gap: 10px; margin-top: 22px; }
.btn { flex: 1; min-height: 44px; padding: 10px 16px; border-radius: 12px; font: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer; transition: filter 0.2s, transform 0.15s; }
.btn:active:not(:disabled) { transform: scale(0.98); }
.btn:disabled { cursor: wait; opacity: 0.65; }
.ghost { border: 1px solid var(--db-line-2); background: transparent; color: var(--db-text); }
.ghost:hover:not(:disabled) { background: var(--db-hover); }
.primary { border: 0; background: var(--tone); color: var(--ff-tinta); }
.primary:hover:not(:disabled) { filter: brightness(1.08); }
</style>
