<script setup lang="ts">
/**
 * Confirmación para cancelar una venta usando FfDialogo + FfField + FfButton (cero diálogos nativos).
 * El motivo es obligatorio (mín. 3 caracteres) y se guarda en Motivo_Cancelacion.
 */
import { computed, ref } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import { tx } from '@/composables/useUiLang';
import { dinero } from './posUtils';

const props = withDefaults(defineProps<{
  folio: number;
  total: number | string;
  articulos?: string;
  cancelando?: boolean;
}>(), { articulos: '', cancelando: false });

const emit = defineEmits<{ cerrar: []; confirmar: [motivo: string] }>();

const MOTIVOS = computed(() => [
  tx('Cobro duplicado', 'Duplicate charge'),
  tx('Error de captura', 'Entry error'),
  tx('Devolución del cliente', 'Customer return'),
  tx('Producto dañado', 'Damaged product'),
]);

const motivo = ref('');
const tocado = ref(false);
const valido = computed(() => motivo.value.trim().length >= 3);

function confirmar() {
  tocado.value = true;
  if (!valido.value || props.cancelando) return;
  emit('confirmar', motivo.value.trim());
}
</script>

<template>
  <FfDialogo :titulo="tx('Cancelar venta', 'Cancel sale')" :subtitulo="`${tx('Folio', 'Folio')} #${folio} · ${dinero(total)}`" ancho="sm" :ocupado="cancelando" @cerrar="emit('cerrar')">
    <div class="cv">
      <p class="cv__aviso">{{ tx('Se marcará como cancelada y las piezas regresan al inventario. Esta acción no se puede deshacer.', 'It will be marked cancelled and units return to stock. This cannot be undone.') }}</p>
      <p v-if="articulos" class="cv__art">{{ articulos }}</p>
      <div class="cv__chips">
        <button v-for="m in MOTIVOS" :key="m" type="button" class="cv__chip" :class="{ on: motivo === m }" @click="motivo = m">{{ m }}</button>
      </div>
      <FfField
        v-model="motivo"
        as="textarea"
        :rows="3"
        :maxlength="250"
        required
        :label="tx('Motivo de la cancelación', 'Cancellation reason')"
        :placeholder="tx('Explica brevemente el motivo…', 'Briefly explain the reason…')"
        :error="tocado && !valido ? tx('Escribe al menos 3 caracteres.', 'Write at least 3 characters.') : ''"
        :hint="`${motivo.length}/250`"
      />
    </div>
    <template #pie>
      <FfButton variante="secundario" :disabled="cancelando" @click="emit('cerrar')">{{ tx('Volver', 'Back') }}</FfButton>
      <FfButton variante="peligro" :disabled="!valido" :cargando="cancelando" :texto-cargando="tx('Cancelando…', 'Cancelling…')" @click="confirmar">{{ tx('Cancelar venta', 'Cancel sale') }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.cv { display: grid; gap: 12px; min-width: 0; }
.cv__aviso {
  margin: 0; padding: 10px 12px; border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--ui-danger) 35%, transparent);
  background: color-mix(in srgb, var(--ui-danger) 9%, transparent);
  color: var(--ui-text); font-size: .82rem; line-height: 1.45;
}
.cv__art { margin: 0; color: var(--ui-muted); font-size: .8rem; overflow-wrap: anywhere; }
.cv__chips { display: flex; flex-wrap: wrap; gap: 6px; }
.cv__chip {
  min-height: 32px; padding: 0 12px; border: 1px solid var(--ui-border-strong); border-radius: 999px;
  background: transparent; color: var(--ui-text); font: inherit; font-size: .76rem; font-weight: 600; cursor: pointer;
}
.cv__chip.on { border-color: var(--ui-primary); background: color-mix(in srgb, var(--ui-primary) 12%, transparent); color: var(--ui-primary); }
</style>
