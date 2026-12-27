<script setup lang="ts">
// Ícono pequeño «?» en el encabezado: aparece solo cuando el usuario ocultó el botón
// flotante de ayuda y permite volver a mostrarlo con un clic.
import { helpFabHidden, showHelpFab } from '@/composables/useFloatingHelp';
import { useUiLang } from '@/composables/useUiLang';

const { tx } = useUiLang();
</script>

<template>
  <button
    v-if="helpFabHidden"
    type="button"
    class="help-restore"
    :title="tx('Mostrar botón de ayuda', 'Show help button')"
    :aria-label="tx('Mostrar botón de ayuda', 'Show help button')"
    @click="showHelpFab"
  >?</button>
</template>

<style scoped>
.help-restore {
  width: 28px;
  height: 28px;
  flex: none;
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--ui-border, rgba(255, 255, 255, 0.16));
  border-radius: 50%;
  background: transparent;
  color: var(--ui-muted, #a8a3b8);
  font: 700 0.85rem/1 var(--ff-font-body, system-ui, sans-serif);
  cursor: pointer;
  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}
.help-restore:hover,
.help-restore:focus-visible {
  color: #fff;
  border-color: var(--color-botones, #ffffff);
  background: color-mix(in srgb, var(--color-botones, #ffffff) 22%, transparent);
  outline: none;
}
</style>
