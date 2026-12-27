<script setup lang="ts">
/**
 * Congelar / reactivar la membresía del cliente seleccionado (POST /api/gym/clientes/{id}/congelar|descongelar).
 * Al reactivar, el backend recorre el vencimiento los días que estuvo congelada. Por defecto solo gerencia
 * (dueño, Admin, Gerente); si el servidor responde 403 se muestra el motivo.
 */
import { computed, ref, watch } from 'vue';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { tx } from '@/composables/useUiLang';

const props = defineProps<{ inscripcionId: number; estado: string }>();
const emit = defineEmits<{ cambio: [mensaje: string]; error: [mensaje: string] }>();

interface Congelamiento { Fecha_Inicio: string; Fecha_Fin_Programada: string; Dias_Programados: number; Motivo?: string | null }
interface Estado { disponible: boolean; activo: Congelamiento | null; max_dias: number }

const info = ref<Estado | null>(null);
const abierto = ref(false);
const dias = ref(15);
const motivo = ref('');
const enviando = ref(false);

const congelada = computed(() => props.estado === 'Congelado');
const puedeCongelar = computed(() => ['Activo', 'Próximo a vencer'].includes(props.estado));
const maxDias = computed(() => info.value?.max_dias || 90);

async function cargar() {
  info.value = null;
  if (!props.inscripcionId || (!congelada.value && !puedeCongelar.value)) return;
  try {
    info.value = await apiFetch<Estado>(`/api/gym/clientes/${props.inscripcionId}/congelamiento`, { token: getGymToken() });
  } catch {
    info.value = null; // sin permiso o sin migración: no se muestra nada
  }
}
watch(() => [props.inscripcionId, props.estado], cargar, { immediate: true });

async function enviar(accion: 'congelar' | 'descongelar') {
  if (enviando.value) return;
  enviando.value = true;
  try {
    const r = await apiFetch<{ message?: string }>(`/api/gym/clientes/${props.inscripcionId}/${accion}`, {
      method: 'POST',
      token: getGymToken(),
      body: accion === 'congelar' ? { dias: dias.value, motivo: motivo.value.trim() || null } : {},
    });
    abierto.value = false;
    motivo.value = '';
    emit('cambio', r?.message || tx('Listo.', 'Done.'));
  } catch (e) {
    emit('error', textoSeguro(e, tx('No se pudo completar la operación.', 'The operation could not be completed.')));
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <div v-if="info?.disponible" class="congelar">
    <template v-if="congelada && info.activo">
      <p class="congelar__nota">
        {{ tx('Congelada hasta el', 'Frozen until') }} <strong class="mono">{{ info.activo.Fecha_Fin_Programada }}</strong>
        <span v-if="info.activo.Motivo"> · {{ info.activo.Motivo }}</span>
      </p>
      <button type="button" class="congelar__btn" :disabled="enviando" @click="enviar('descongelar')">
        {{ enviando ? tx('Reactivando…', 'Reactivating…') : tx('Reactivar membresía', 'Unfreeze membership') }}
      </button>
    </template>
    <template v-else-if="puedeCongelar">
      <button v-if="!abierto" type="button" class="congelar__btn" @click="abierto = true">
        {{ tx('Congelar membresía', 'Freeze membership') }}
      </button>
      <form v-else class="congelar__form" @submit.prevent="enviar('congelar')">
        <label>
          <span>{{ tx('Días', 'Days') }}</span>
          <input v-model.number="dias" type="number" min="1" :max="maxDias" required inputmode="numeric" />
        </label>
        <label>
          <span>{{ tx('Motivo (opcional)', 'Reason (optional)') }}</span>
          <input v-model="motivo" type="text" maxlength="250" :placeholder="tx('Lesión, viaje…', 'Injury, travel…')" />
        </label>
        <p class="congelar__ayuda">{{ tx('Al reactivarla, su vencimiento se recorre los días que estuvo congelada.', 'When unfrozen, the due date moves forward by the frozen days.') }}</p>
        <div class="congelar__acciones">
          <button type="button" class="congelar__btn congelar__btn--sec" @click="abierto = false">{{ tx('Cancelar', 'Cancel') }}</button>
          <button type="submit" class="congelar__btn" :disabled="enviando || dias < 1 || dias > maxDias">
            {{ enviando ? tx('Congelando…', 'Freezing…') : tx('Congelar', 'Freeze') }}
          </button>
        </div>
      </form>
    </template>
  </div>
</template>

<style scoped>
.congelar { margin-top: 8px; display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; }
.congelar__nota { margin: 0; font-size: 0.76rem; color: var(--ui-text, currentColor); text-align: center; }
.congelar__btn {
  padding: 6px 12px; border: 1px solid var(--ui-border-strong, currentColor); border-radius: 999px; background: transparent;
  color: var(--ui-title, currentColor); font-size: 0.74rem; font-weight: 650; cursor: pointer;
}
.congelar__btn:hover:not(:disabled) { border-color: var(--color-botones, currentColor); color: var(--color-botones, currentColor); }
.congelar__btn:disabled { opacity: 0.6; cursor: default; }
.congelar__btn--sec { color: var(--ui-muted, currentColor); }
.congelar__form { display: grid; gap: 8px; width: 100%; max-width: 280px; text-align: left; }
.congelar__form label { display: grid; gap: 3px; font-size: 0.72rem; color: var(--ui-muted, currentColor); }
.congelar__form input {
  min-height: 34px; padding: 0 10px; border: 1px solid var(--ui-border-strong, currentColor); border-radius: 10px;
  background: var(--ui-input, transparent); color: var(--ui-title, currentColor); font: inherit; font-size: 0.82rem;
}
.congelar__ayuda { margin: 0; font-size: 0.7rem; color: var(--ui-muted, currentColor); }
.congelar__acciones { display: flex; gap: 8px; justify-content: flex-end; }
</style>
