<script setup lang="ts">
/**
 * Botón base de SAHWA (todos los roles). Solo tokens --ui-* (system.css), que salen del tema del gimnasio.
 *
 *   <FfButton @click="guardar">Guardar</FfButton>
 *   <FfButton variante="secundario" tamano="sm">Cancelar</FfButton>
 *   <FfButton variante="peligro" :cargando="borrando" texto-cargando="Eliminando…">Eliminar</FfButton>
 *   <FfButton :to="{ name: 'member-membership' }" variante="secundario">Ver membresía</FfButton>
 *
 * Reglas: un solo "primario" por vista o tarjeta; "peligro" solo para acciones destructivas (con confirmación).
 * Clases con prefijo ff-ui- para no chocar con utilidades de Tailwind ni con los selectores genéricos de
 * system.css (.btn-primary, .tab, …).
 */
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { RouterLink } from 'vue-router';

const props = withDefaults(defineProps<{
  variante?: 'primario' | 'secundario' | 'fantasma' | 'peligro' | 'enlace';
  tamano?: 'sm' | 'md' | 'lg';
  /** Ocupa todo el ancho del contenedor. */
  bloque?: boolean;
  cargando?: boolean;
  /** Texto mientras carga; si falta, se conserva el del slot. */
  textoCargando?: string;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  /** Si se da, se dibuja como enlace de Vue Router. */
  to?: RouteLocationRaw;
  /** Motivo por el que está deshabilitado (se muestra como title y se anuncia). */
  motivo?: string;
}>(), { variante: 'primario', tamano: 'md', bloque: false, cargando: false, textoCargando: '', disabled: false, type: 'button', to: undefined, motivo: '' });

const inactivo = computed(() => props.disabled || props.cargando);
const clases = computed(() => [
  'ff-ui-btn',
  `ff-ui-btn--${props.variante}`,
  `ff-ui-btn--${props.tamano}`,
  { 'ff-ui-btn--bloque': props.bloque, 'is-cargando': props.cargando },
]);
</script>

<template>
  <RouterLink v-if="to && !inactivo" :to="to" :class="clases">
    <slot name="icono" />
    <span class="ff-ui-btn__texto"><slot /></span>
    <slot name="icono-fin" />
  </RouterLink>
  <button
    v-else
    :type="type"
    :class="clases"
    :disabled="inactivo"
    :aria-busy="cargando ? 'true' : undefined"
    :title="inactivo && motivo ? motivo : undefined"
  >
    <span v-if="cargando" class="ff-ui-btn__spinner" aria-hidden="true"></span>
    <slot v-else name="icono" />
    <span class="ff-ui-btn__texto">
      <template v-if="cargando && textoCargando">{{ textoCargando }}</template>
      <slot v-else />
    </span>
    <slot v-if="!cargando" name="icono-fin" />
  </button>
</template>

<style scoped>
.ff-ui-btn {
  --_bg: var(--ui-primary);
  --_fg: var(--ui-on-primary);
  --_bd: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 18px;
  border: 1px solid var(--_bd);
  border-radius: var(--ui-radius);
  background: var(--_bg);
  color: var(--_fg);
  font-family: var(--ff-font-body);
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.1;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: filter var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) var(--ui-ease), border-color var(--ui-dur) var(--ui-ease), transform var(--ui-dur) var(--ui-ease);
  -webkit-tap-highlight-color: transparent;
}
.ff-ui-btn :deep(svg) { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ff-ui-btn:hover:not(:disabled) { filter: brightness(1.08); }
.ff-ui-btn:active:not(:disabled) { transform: scale(0.98); }
.ff-ui-btn:focus-visible { outline: none; box-shadow: var(--ui-ring); }
.ff-ui-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.ff-ui-btn.is-cargando:disabled { cursor: progress; }

.ff-ui-btn--secundario { --_bg: transparent; --_fg: var(--ui-title); --_bd: var(--ui-border-strong); }
.ff-ui-btn--secundario:hover:not(:disabled) { filter: none; --_bd: var(--ui-accent); --_bg: color-mix(in srgb, var(--ui-accent) 8%, transparent); }
.ff-ui-btn--fantasma { --_bg: transparent; --_fg: var(--ui-text); }
.ff-ui-btn--fantasma:hover:not(:disabled) { filter: none; --_bg: color-mix(in srgb, var(--ui-text) 8%, transparent); }
.ff-ui-btn--peligro { --_bg: transparent; --_fg: var(--ui-danger); --_bd: color-mix(in srgb, var(--ui-danger) 45%, transparent); }
.ff-ui-btn--peligro:hover:not(:disabled) { filter: none; --_bg: color-mix(in srgb, var(--ui-danger) 12%, transparent); }
.ff-ui-btn--enlace { --_bg: transparent; --_fg: var(--ui-accent); min-height: 0; padding: 2px 4px; text-decoration: underline; text-underline-offset: 3px; }

.ff-ui-btn--sm { min-height: 32px; padding: 0 12px; font-size: 0.78rem; border-radius: 999px; }
.ff-ui-btn--lg { min-height: 48px; padding: 0 24px; font-size: 0.95rem; }
.ff-ui-btn--bloque { display: flex; width: 100%; }

.ff-ui-btn__texto { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ff-ui-btn__spinner {
  width: 16px;
  height: 16px;
  flex: none;
  border: 2px solid color-mix(in srgb, currentColor 35%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: ff-ui-spin 0.7s linear infinite;
}
@keyframes ff-ui-spin { to { transform: rotate(360deg); } }

/* Mínimo táctil en pantallas táctiles */
@media (pointer: coarse) {
  .ff-ui-btn--md, .ff-ui-btn--lg { min-height: var(--ff-tap, 44px); }
}
</style>
