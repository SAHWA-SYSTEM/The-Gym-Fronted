<script setup lang="ts">
// Tarjeta-botón de herramienta (escáner QR, horarios, sucursales…).
// Si trae «soon», queda deshabilitada con la etiqueta en lugar de la flecha.
withDefaults(defineProps<{
  icon: string;
  title: string;
  text: string;
  accent?: boolean;
  soon?: string;
  large?: boolean;
}>(), { accent: false, soon: '', large: false });
</script>

<template>
  <button type="button" class="action" :class="{ accent, large, soon: !!soon }" :disabled="!!soon" :aria-disabled="!!soon || undefined" :title="soon || undefined">
    <span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="icon" /></svg></span>
    <span class="info"><strong>{{ title }}</strong><small>{{ text }}</small></span>
    <span v-if="soon" class="badge">{{ soon }}</span>
    <svg v-else class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
  </button>
</template>

<style scoped>
.action { display: flex; align-items: center; gap: 14px; width: 100%; min-width: 0; min-height: 68px; padding: 12px 16px; border: 1px solid var(--db-line); border-radius: var(--db-radius-sm); background: var(--db-card); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color var(--ui-dur) var(--db-ease), background-color var(--ui-dur) var(--db-ease); }
.action:not(:disabled):hover { border-color: var(--db-accent); background: color-mix(in srgb, var(--db-accent) 6%, var(--db-card)); }
.action:not(:disabled):active { transform: scale(0.985); }
.action:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.action.soon { cursor: not-allowed; opacity: 0.6; }
.ico { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: var(--db-radius-sm); background: color-mix(in srgb, var(--db-accent) 15%, transparent); color: var(--db-accent); transition: background-color var(--ui-dur) var(--db-ease), color var(--ui-dur) var(--db-ease), transform 0.3s var(--db-ease); }
.action .arrow { transition: transform 0.3s var(--db-ease); }
.action:not(:disabled):hover .arrow { transform: translateX(4px); }
.action:not(.large):not(:disabled):hover .ico { background: var(--db-btn); color: var(--db-btn-ink); }
.ico svg { display: block; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.info { display: grid; flex: 1; gap: 2px; min-width: 0; }
.info strong { color: var(--db-title); font-size: 0.95rem; font-weight: 600; line-height: 1.25; }
.info small { color: var(--db-muted); font-size: 0.82rem; line-height: 1.35; }
.arrow { flex: none; width: 20px; height: 20px; fill: none; stroke: var(--db-muted); stroke-width: 2; }
.badge { flex: none; padding: 4px 9px; border-radius: 999px; background: var(--db-hover); color: var(--db-muted); font-size: 0.74rem; font-weight: 600; white-space: nowrap; }

/* Botón protagonista (recepción): la acción que más se usa en el día */
.large { flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 22px; min-height: 176px; padding: 20px; }
.large { position: relative; overflow: hidden; }
.large .ico { position: relative; width: 76px; height: 76px; overflow: hidden; border-radius: var(--db-radius); }
/* Línea de lectura: anuncia que es un escáner. */
.large .ico::after { --hasta: 64px; content: ''; position: absolute; inset: 0 8px auto; height: 2px; border-radius: 9px; background: currentColor; box-shadow: 0 0 12px 1px currentColor; animation: lee 2.6s ease-in-out infinite alternate; }
@keyframes lee { from { transform: translateY(9px); } to { transform: translateY(var(--hasta)); } }
.large::before { content: ''; position: absolute; right: -70px; top: -70px; width: 260px; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--db-accent) 26%, transparent), transparent); transition: transform 0.6s var(--db-ease); }
.large:hover::before { transform: scale(1.35); }
.large.accent .ico { background: color-mix(in srgb, var(--db-btn-ink) 17%, transparent); }
@media (prefers-reduced-motion: reduce) { .large .ico::after { animation: none; transform: translateY(37px); } .large:hover::before { transform: none; } }
.large .ico svg { width: 46px; height: 46px; stroke-width: 1.5; }
.large .info { flex: none; }
.large .info strong { font-family: var(--ff-font-heading); font-size: 1.5rem; }
.large .info small { font-size: 0.88rem; }
.large .arrow { display: none; }
.large.accent { border-color: transparent; background: var(--db-btn); }
.large.accent :is(.ico, .info strong, .info small) { color: var(--db-btn-ink); }
.large.accent:not(:disabled):hover { background: color-mix(in srgb, var(--db-btn) 88%, var(--db-title)); }
@media (max-width: 640px) { .large .ico { width: 62px; height: 62px; } .large .ico::after { --hasta: 51px; } .large { min-height: 148px; padding: 16px; gap: 14px; } .large .ico svg { width: 38px; height: 38px; } .large .info strong { font-size: 1.2rem; } .large .info small { font-size: 0.8rem; } }
</style>
