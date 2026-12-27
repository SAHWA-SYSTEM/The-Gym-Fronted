<script setup lang="ts" generic="T">
// Pendientes por atender, del más urgente al menos; cada fila lleva a su sección.
// Si el título empieza con un número («6 clientes con adeudo»), ese número va en grande.
import DashCountUp from './DashCountUp.vue';
import { DASH_ICONS, type DashAlert } from './dashTypes';

defineProps<{ alerts: DashAlert<T>[]; emptyText: string }>();
const emit = defineEmits<{ select: [alert: DashAlert<T>] }>();

const partes = (titulo: string) => {
  const m = /^(\d+)\s+(.+)$/.exec(titulo);
  return m ? { numero: m[1]!, texto: m[2]!.charAt(0).toUpperCase() + m[2]!.slice(1) } : { numero: '', texto: titulo };
};
</script>

<template>
  <div class="alerts">
    <p v-if="!alerts.length" class="empty">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>{{ emptyText }}
    </p>
    <button v-for="(alert, i) in alerts" :key="`${i}-${alert.title}`" type="button" class="row" :class="`lv-${alert.level}`" @click="emit('select', alert)">
      <b v-if="partes(alert.title).numero"><DashCountUp :value="partes(alert.title).numero" /></b>
      <span v-else class="ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="DASH_ICONS.alert" /></svg></span>
      <span class="info"><strong>{{ partes(alert.title).texto }}</strong><small v-if="alert.subtitle">{{ alert.subtitle }}</small></span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
    </button>
  </div>
</template>

<style scoped>
.alerts { display: grid; gap: 10px; }
.empty { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 96px; margin: 0; padding: 16px; border: 1px dashed var(--db-line-2); border-radius: var(--db-radius-sm); color: var(--db-text); font-size: 0.9rem; }
.empty svg { flex: none; width: 22px; height: 22px; fill: none; stroke: var(--db-success); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.row { --tone: var(--db-info); display: grid; grid-template-columns: 58px minmax(0, 1fr) auto; align-items: center; gap: 14px; width: 100%; min-height: 68px; padding: 10px 14px 10px 12px; border: 1px solid transparent; border-radius: var(--db-radius-sm); background: color-mix(in srgb, var(--tone) 10%, var(--db-card)); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color var(--ui-dur) var(--db-ease); }
.row:hover { border-color: color-mix(in srgb, var(--tone) 60%, transparent); }
.row:focus-visible { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.lv-danger { --tone: var(--db-danger); }
.lv-warning { --tone: var(--db-warning); }
.row b { color: var(--tone); font-family: var(--ff-font-heading); font-size: 2.1rem; font-weight: 600; line-height: 1; text-align: center; font-variant-numeric: tabular-nums; }
.ico { display: grid; place-items: center; color: var(--tone); }
.ico svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.info { min-width: 0; display: grid; gap: 2px; }
.info strong { color: var(--db-title); font-size: 0.95rem; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; }
.info small { color: var(--db-text); font-size: 0.82rem; line-height: 1.35; overflow-wrap: break-word; }
.row:hover .chev { transform: translateX(4px); stroke: var(--tone); }
.chev { transition: transform 0.3s var(--db-ease); flex: none; width: 20px; height: 20px; fill: none; stroke: var(--db-muted); stroke-width: 2; }
</style>
