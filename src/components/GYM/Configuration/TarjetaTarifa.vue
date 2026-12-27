<script setup lang="ts">
/** Una tarifa o promoción como la ve el equipo al cobrar: nombre, precio y qué incluye. También es la muestra del formulario. */
defineProps<{ nombre: string; precio: string; tipo: string; por?: string; codigo?: string; nota?: string; detalles: string[]; destacada?: boolean }>();
</script>

<template>
  <article class="tarifa" :class="{ destacada }">
    <header>
      <span>{{ tipo }}</span>
      <b v-if="codigo">{{ codigo }}</b>
    </header>
    <h3>{{ nombre }}</h3>
    <p class="tarifa-precio"><strong>{{ precio }}</strong><span v-if="por">{{ por }}</span></p>
    <p v-if="nota" class="tarifa-nota">{{ nota }}</p>
    <ul v-if="detalles.length">
      <li v-for="d in detalles" :key="d"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>{{ d }}</li>
    </ul>
    <footer v-if="$slots.default"><slot /></footer>
  </article>
</template>

<style scoped>
.tarifa { position: relative; display: flex; flex-direction: column; min-width: 0; height: 100%; padding: 20px; overflow: hidden; font-family: var(--ff-font-body); border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.tarifa.destacada { border-color: color-mix(in srgb, var(--ui-accent) 42%, transparent); background: color-mix(in srgb, var(--ui-accent) 8%, var(--ui-surface)); }
header { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 28px; color: var(--ui-label); font-size: .88rem; }
header b { padding: 3px 11px; color: var(--ui-title); font-size: .84rem; font-weight: 700; border-radius: 99px; background: color-mix(in srgb, var(--ui-text) 12%, transparent); }
h3 { margin: 6px 0 0; color: var(--ui-title); font: 600 1.15rem/1.3 var(--ff-font-body); letter-spacing: 0; text-transform: none; overflow-wrap: anywhere; }
.tarifa-precio { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 9px; margin: 16px 0 0; color: var(--ui-label); font-size: .95rem; }
.tarifa-precio strong { color: var(--ui-title); font: 600 2.5rem/1 var(--ff-font-heading); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.tarifa-nota { margin: 8px 0 0; color: var(--ui-accent); font-size: .92rem; font-weight: 600; line-height: 1.4; }
ul { display: grid; gap: 9px; margin: 18px 0 0; padding: 16px 0 0; list-style: none; border-top: 1px solid color-mix(in srgb, var(--ui-text) 10%, transparent); }
li { display: flex; gap: 10px; color: var(--ui-text); font-size: .92rem; line-height: 1.4; }
svg { flex: none; width: 18px; height: 18px; margin-top: 1px; fill: none; stroke: var(--ui-success); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
footer { display: flex; gap: 8px; margin-top: auto; padding-top: 20px; }
@media (max-width: 640px) {
  .tarifa { padding: 17px 16px; }
  .tarifa-precio { margin-top: 12px; }
  .tarifa-precio strong { font-size: 2.2rem; }
  ul { margin-top: 14px; padding-top: 13px; gap: 7px; }
  footer { padding-top: 16px; }
}
</style>
