<script setup lang="ts">
// Lista de personas (actividad, accesos, vencimientos) con avatar de iniciales.
// La ranura «trailing» reemplaza la hora (p. ej. un botón de cobro).
export interface DashPerson {
  key: string;
  initials: string;
  name: string;
  text: string;
  meta?: string;
  tone?: 'payment' | 'access' | 'warning';
}

defineProps<{ items: DashPerson[]; emptyText: string }>();
</script>

<template>
  <div class="people">
    <p v-if="!items.length" class="empty">{{ emptyText }}</p>
    <div v-for="item in items" :key="item.key" class="row">
      <span class="avatar" :class="`t-${item.tone || 'access'}`" aria-hidden="true">{{ item.initials }}</span>
      <span class="info"><strong>{{ item.name }}</strong><small>{{ item.text }}</small></span>
      <slot name="trailing" :item="item"><time v-if="item.meta">{{ item.meta }}</time></slot>
    </div>
  </div>
</template>

<style scoped>
.people { display: grid; }
.empty { display: grid; place-items: center; min-height: 96px; margin: 0; padding: 16px; border: 1px dashed var(--db-line-2); border-radius: var(--db-radius-sm); color: var(--db-text); font-size: 0.9rem; text-align: center; }
.row { display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 60px; padding: 9px 0; border-bottom: 1px solid var(--db-line); }
.avatar { transition: transform 0.3s var(--db-ease); }
.row:hover .avatar { transform: scale(1.09); }
.row:last-child { border-bottom: 0; }
.avatar { --tone: var(--db-accent); display: grid; flex: none; place-items: center; width: 42px; height: 42px; border-radius: 50%; background: color-mix(in srgb, var(--tone) 17%, transparent); color: var(--tone); font-family: var(--ff-font-heading); font-size: 0.95rem; font-weight: 600; }
.t-payment { --tone: var(--db-success); }
.t-warning { --tone: var(--db-warning); }
.info { display: grid; flex: 1; gap: 1px; min-width: 0; }
.info strong { color: var(--db-title); font-size: 0.93rem; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; }
.info small { color: var(--db-text); font-size: 0.82rem; line-height: 1.35; overflow-wrap: break-word; }
time { flex: none; color: var(--db-muted); font-size: 0.8rem; font-variant-numeric: tabular-nums; }
</style>
