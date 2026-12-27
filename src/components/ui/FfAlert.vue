<script setup lang="ts">
/**
 * Aviso / banner base (todos los roles). Anatomía fija: ícono + título corto + dato clave (monto, fecha) +
 * una línea de explicación + una acción. Solo tokens --ui-* del tema.
 *
 *   <FfAlert tono="advertencia" titulo="Pago pendiente" dato="$500.00 · corte 14 dic">
 *     Reservar clases puede estar limitado hasta que pagues en recepción.
 *     <template #acciones><FfButton :to="…" variante="secundario" tamano="sm">Ver membresía</FfButton></template>
 *   </FfAlert>
 *
 * Tonos: info (acento del tema) · exito · advertencia (ámbar: algo que el usuario resuelve, p. ej. pagando)
 * · peligro (rojo: bloqueo o error). role="alert" solo para "peligro"; el resto es role="status".
 */
import { computed } from 'vue';
import { tx } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{
  tono?: 'info' | 'exito' | 'advertencia' | 'peligro';
  titulo?: string;
  /** Dato clave junto al título (monto, fecha, conteo); se muestra en fuente mono. */
  dato?: string;
  /** Muestra la "×" para cerrar (no usar en avisos críticos). */
  cerrable?: boolean;
  /** Variante compacta para tarjetas y formularios. */
  compacto?: boolean;
}>(), { tono: 'info', titulo: '', dato: '', cerrable: false, compacto: false });

const emit = defineEmits<{ cerrar: [] }>();
const rol = computed(() => (props.tono === 'peligro' ? 'alert' : 'status'));
</script>

<template>
  <div class="ff-ui-alert" :class="[`ff-ui-alert--${tono}`, { 'ff-ui-alert--compacto': compacto, 'ff-ui-alert--cerrable': cerrable }]" :role="rol" aria-live="polite">
    <svg class="ff-ui-alert__icono" viewBox="0 0 24 24" aria-hidden="true">
      <template v-if="tono === 'exito'"><circle cx="12" cy="12" r="9.5" /><path d="M8 12.5l2.6 2.6L16 9.6" /></template>
      <template v-else-if="tono === 'info'"><circle cx="12" cy="12" r="9.5" /><path d="M12 11v5.5M12 7.6v.2" /></template>
      <template v-else-if="tono === 'advertencia'"><path d="M12 3.5 2.8 19.5h18.4z" /><path d="M12 10v4.2M12 17v.2" /></template>
      <template v-else><circle cx="12" cy="12" r="9.5" /><path d="M12 7.5v5.5M12 16.2v.3" /></template>
    </svg>
    <div class="ff-ui-alert__cuerpo">
      <p v-if="titulo || dato" class="ff-ui-alert__titulo">
        <strong v-if="titulo">{{ titulo }}</strong>
        <span v-if="dato" class="ff-ui-alert__dato">{{ dato }}</span>
      </p>
      <div v-if="$slots.default" class="ff-ui-alert__texto"><slot /></div>
    </div>
    <div v-if="$slots.acciones" class="ff-ui-alert__acciones"><slot name="acciones" /></div>
    <button v-if="cerrable" type="button" class="ff-ui-alert__cerrar" :aria-label="tx('Cerrar aviso', 'Dismiss notice')" @click="emit('cerrar')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  </div>
</template>

<style scoped>
.ff-ui-alert {
  --_tono: var(--ui-accent);
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid color-mix(in srgb, var(--_tono) 34%, transparent);
  border-left-width: 4px;
  border-radius: var(--ui-radius-lg);
  background: color-mix(in srgb, var(--_tono) 9%, transparent);
  color: var(--ui-text);
  font-family: var(--ff-font-body);
  font-size: 0.85rem;
  line-height: 1.45;
}
.ff-ui-alert--exito { --_tono: var(--ui-success); }
.ff-ui-alert--advertencia { --_tono: var(--ui-warning); }
.ff-ui-alert--peligro { --_tono: var(--ui-danger); }
.ff-ui-alert--compacto { padding: 10px 12px; gap: 10px; border-radius: var(--ui-radius); font-size: 0.8rem; }

.ff-ui-alert__icono { width: 20px; height: 20px; flex: none; margin-top: 1px; fill: none; stroke: var(--_tono); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ff-ui-alert__cuerpo { flex: 1; min-width: 0; display: grid; gap: 3px; }
.ff-ui-alert__titulo { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin: 0; }
.ff-ui-alert__titulo strong { color: var(--_tono); font-size: 0.95em; font-weight: 800; }
.ff-ui-alert__dato { color: var(--ui-title); font-variant-numeric: tabular-nums; font-weight: 700; }
.ff-ui-alert__texto { color: var(--ui-muted); }
.ff-ui-alert__texto :deep(p) { margin: 0; }
.ff-ui-alert__acciones { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; align-self: center; }
.ff-ui-alert__cerrar {
  display: grid; place-items: center; flex: none; width: 28px; height: 28px; margin: -4px -6px 0 0; padding: 0;
  border: 0; border-radius: 8px; background: transparent; color: var(--ui-muted); cursor: pointer;
}
.ff-ui-alert__cerrar:hover { background: color-mix(in srgb, var(--ui-text) 8%, transparent); color: var(--ui-title); }
.ff-ui-alert__cerrar:focus-visible { outline: none; box-shadow: var(--ui-ring); }
.ff-ui-alert__cerrar svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }

/* Celular: el dato baja a su propia línea y la acción ocupa el ancho bajo el texto. */
@media (max-width: 560px) {
  .ff-ui-alert { flex-wrap: wrap; }
  .ff-ui-alert__dato { flex-basis: 100%; }
  .ff-ui-alert__acciones { flex-basis: 100%; padding-left: 32px; }
  .ff-ui-alert__acciones > :deep(*) { flex: 1; }
  .ff-ui-alert--cerrable .ff-ui-alert__cuerpo { padding-right: 26px; }
  .ff-ui-alert__cerrar { position: absolute; top: 10px; right: 10px; margin: 0; }
}
</style>
