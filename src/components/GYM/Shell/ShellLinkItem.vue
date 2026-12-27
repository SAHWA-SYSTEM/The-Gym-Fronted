<script setup lang="ts">
// Enlace con icono, título y descripción: se usa en los menús de escritorio
// y en las hojas móviles.
import type { ShellLink } from './shellNav';
import { useShell } from './shellContext';

defineProps<{ link: ShellLink }>();
const emit = defineEmits<{ navigate: [] }>();
const { label } = useShell();
</script>

<template>
  <router-link :to="link.to" class="sh-link" active-class="is-current" @click="emit('navigate')">
    <span class="sh-ico" :data-tone="link.tone" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path :d="link.icon" /></svg>
    </span>
    <span class="sh-copy">
      <strong>{{ label(link.key, link.es, link.en) }}</strong>
      <small>{{ label('', link.dEs, link.dEn) }}</small>
    </span>
  </router-link>
</template>

<style scoped>
.sh-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 10px;
  border-radius: 12px;
  color: var(--sh-text);
  text-decoration: none;
  transition: background-color 0.16s ease;
}
.sh-link:hover { background: var(--sh-hover); }
.sh-link:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 1px; }
.sh-link.is-current { background: var(--sh-active); }
.sh-link.is-current strong { color: var(--sh-title); }

.sh-copy { display: grid; gap: 2px; min-width: 0; }
.sh-copy strong {
  overflow: hidden;
  color: var(--sh-title);
  font-size: 0.9rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* La descripción envuelve en palabras completas (hasta 2 líneas) en lugar de cortarse con "…". */
.sh-copy small {
  display: -webkit-box;
  overflow: hidden;
  color: var(--sh-muted);
  font-size: 0.76rem;
  line-height: 1.35;
  white-space: normal;
  overflow-wrap: normal;
  text-wrap: pretty;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
</style>
