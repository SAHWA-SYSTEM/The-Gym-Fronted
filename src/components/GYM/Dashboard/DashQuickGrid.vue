<script setup lang="ts">
// Mosaico de acciones rápidas (navegan o abren un modal, según la acción).
import type { DashQuickAction } from './dashTypes';

defineProps<{ actions: DashQuickAction[] }>();
const emit = defineEmits<{ run: [action: DashQuickAction] }>();
</script>

<template>
  <div class="quick" :style="{ '--n': actions.length }">
    <button v-for="action in actions" :key="action.label" type="button" class="tile" @click="emit('run', action)">
      <span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="action.icon" /></svg></span>
      <span class="copy"><strong>{{ action.label }}</strong><small>{{ action.description }}</small></span>
      <svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
    </button>
  </div>
</template>

<style scoped>
/* Todas en una fila si caben; si no, filas parejas */
.quick { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 12px; }
.tile { display: grid; justify-items: start; align-content: start; gap: 12px; min-width: 0; padding: 16px; border: 1px solid var(--db-line); border-radius: var(--db-radius-sm); background: var(--db-card); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color var(--ui-dur) var(--db-ease), background-color var(--ui-dur) var(--db-ease); position: relative; transition: border-color var(--ui-dur) var(--db-ease), background-color var(--ui-dur) var(--db-ease), transform 0.3s var(--db-ease), box-shadow 0.3s var(--db-ease); }
.tile:hover { border-color: var(--db-accent); background: color-mix(in srgb, var(--db-accent) 6%, var(--db-card)); }
.tile:active { transform: scale(0.98); }
.tile:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.ico { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: var(--db-radius-sm); background: color-mix(in srgb, var(--db-accent) 15%, transparent); color: var(--db-accent); transition: background-color var(--ui-dur) var(--db-ease), color var(--ui-dur) var(--db-ease), transform 0.3s var(--db-ease); }
.go { position: absolute; top: 20px; right: 14px; width: 18px; height: 18px; fill: none; stroke: var(--db-muted); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform 0.3s var(--db-ease), stroke var(--ui-dur) var(--db-ease); }
@media (hover: hover) and (pointer: fine) {
  .tile:hover { transform: translateY(-4px); box-shadow: 0 14px 28px -18px color-mix(in srgb, var(--ui-bg) 40%, #000); }
  .tile:hover .ico { background: var(--db-btn); color: var(--db-btn-ink); transform: scale(1.08) rotate(-4deg); }
  .tile:hover .go { stroke: var(--db-accent); transform: translate(3px, -3px); }
}
@media (prefers-reduced-motion: reduce) { .tile:hover, .tile:hover :is(.ico, .go) { transform: none; } }
.ico svg { display: block; width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.copy { display: grid; gap: 2px; min-width: 0; }
.copy strong { color: var(--db-title); font-size: 0.93rem; font-weight: 600; line-height: 1.25; }
.copy small { color: var(--db-muted); font-size: 0.8rem; line-height: 1.35; }
@media (max-width: 1100px) { .quick { grid-template-columns: repeat(min(var(--n), 3), minmax(0, 1fr)); } .quick[style*='--n: 4'] { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (max-width: 640px) { .quick, .quick[style*='--n: 4'] { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .tile { padding: 14px; } }
</style>
