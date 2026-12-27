<script setup lang="ts">
/**
 * Estado compartido de una vista o sección: cargando, vacío o error (con "Reintentar").
 * Accesible (role=status / role=alert, aria-busy) y solo con tokens de tema (--ff-*), sin colores fijos.
 *
 *   <EstadoVista v-if="cargando" estado="cargando" />
 *   <EstadoVista v-else-if="error" estado="error" :detalle="error" @reintentar="cargar" />
 *   <EstadoVista v-else-if="!items.length" estado="vacio" :titulo="tx('Sin clientes', 'No clients')" />
 *
 * El slot por defecto agrega acciones o texto extra (p. ej. un botón "Registrar cliente").
 */
import { computed } from 'vue';
import { tx } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{
  estado: 'cargando' | 'vacio' | 'error';
  titulo?: string;
  detalle?: string;
  /** Versión compacta para tarjetas y celdas de tabla. */
  compacto?: boolean;
  /** Oculta el botón "Reintentar" en el estado de error. */
  sinReintento?: boolean;
}>(), { titulo: '', detalle: '', compacto: false, sinReintento: false });

const emit = defineEmits<{ reintentar: [] }>();

const tituloFinal = computed(() => props.titulo || {
  cargando: tx('Cargando…', 'Loading…'),
  vacio: tx('No hay información para mostrar.', 'Nothing to show yet.'),
  error: tx('No se pudo cargar la información.', 'Could not load the information.'),
}[props.estado]);
</script>

<template>
  <div
    class="estado-vista"
    :class="[`estado-vista--${estado}`, { 'estado-vista--compacto': compacto }]"
    :role="estado === 'error' ? 'alert' : 'status'"
    :aria-busy="estado === 'cargando' ? 'true' : undefined"
    aria-live="polite"
  >
    <span v-if="estado === 'cargando'" class="estado-vista__spinner" aria-hidden="true"></span>
    <svg v-else-if="estado === 'vacio'" class="estado-vista__icono" viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
      <path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M3 13h4l2 3h6l2-3h4M5 13l2-7h10l2 7v6H5z" />
    </svg>
    <svg v-else class="estado-vista__icono" viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6" />
      <path d="M12 7.5v5.5M12 16.2v.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
    </svg>

    <p class="estado-vista__titulo">{{ tituloFinal }}</p>
    <p v-if="detalle" class="estado-vista__detalle">{{ detalle }}</p>

    <div v-if="$slots.default || (estado === 'error' && !sinReintento)" class="estado-vista__acciones">
      <slot />
      <button v-if="estado === 'error' && !sinReintento" type="button" class="estado-vista__boton" @click="emit('reintentar')">
        {{ tx('Reintentar', 'Retry') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.estado-vista {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 200px;
  padding: 32px 20px;
  text-align: center;
  color: var(--ff-text-3, currentColor);
  font-size: 0.85rem;
}
.estado-vista--compacto { min-height: 0; padding: 16px 12px; gap: 6px; }
.estado-vista__icono { opacity: 0.55; }
.estado-vista--error .estado-vista__icono { color: var(--ff-danger, currentColor); opacity: 0.9; }
.estado-vista__titulo { margin: 0; font-weight: 600; color: var(--ff-text-2, currentColor); }
.estado-vista__detalle { margin: 0; max-width: 46ch; line-height: 1.45; }
.estado-vista__acciones { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 6px; }
.estado-vista__boton {
  min-height: 36px;
  padding: 0 16px;
  border: 1px solid var(--ff-border, currentColor);
  border-radius: 10px;
  background: transparent;
  color: var(--ff-text, currentColor);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.estado-vista__boton:hover { border-color: var(--color-botones, currentColor); color: var(--color-botones, currentColor); }
.estado-vista__boton:focus-visible { outline: 2px solid var(--color-botones, currentColor); outline-offset: 2px; }
.estado-vista__spinner {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 3px solid var(--ff-border, currentColor);
  border-top-color: var(--color-botones, currentColor);
  animation: estado-vista-giro 0.8s linear infinite;
}
@keyframes estado-vista-giro { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .estado-vista__spinner { animation-duration: 2.4s; } }
</style>
