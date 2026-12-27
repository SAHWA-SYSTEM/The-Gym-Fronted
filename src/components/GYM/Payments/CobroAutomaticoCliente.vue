<script setup lang="ts">
import { monedaActual, regionActual } from '@/utils/region';
/**
 * Cobro automático del cliente seleccionado, en su ficha de cobro (PagoClienteCard).
 * GET /api/gym/clientes/{id}/cobro-automatico: todo el personal de la sede.
 * POST …/cancelar: solo gerencia (dueño, Admin, Gerente; AutorizarRolGym). Solo el socio autoriza una tarjeta,
 * desde su app; aquí nunca se ve ni se captura información de tarjeta, solo el resumen enmascarado.
 */
import { computed, ref, watch } from 'vue';
import { apiFetch } from '@/utils/apiCliente';
import { getActiveGymRole, getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { tx, uiLang } from '@/composables/useUiLang';

const props = defineProps<{ inscripcionId: number }>();
const emit = defineEmits<{ cambio: [mensaje: string]; error: [mensaje: string] }>();

interface Cargo { monto: number; estado: 'Pendiente' | 'Pagado' | 'Fallido' | string; id_pago: number | null; fecha: string }
interface Estado {
  disponible: boolean;
  estado: 'sin_mandato' | 'activo' | 'pausado' | 'cancelado' | 'pendiente' | string;
  tarjeta: string | null;
  autorizado_en: string | null;
  ultimo_periodo: string | null;
  intentos: number;
  ultimo_error: string | null;
  cargos: Cargo[];
}

const info = ref<Estado | null>(null);
const verCargos = ref(false);
const confirmando = ref(false);
const enviando = ref(false);
const puedeCancelar = computed(() => ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER'].includes(getActiveGymRole()));

async function cargar() {
  info.value = null;
  verCargos.value = false;
  confirmando.value = false;
  if (!props.inscripcionId) return;
  try {
    const r = await apiFetch<Partial<Estado>>(`/api/gym/clientes/${props.inscripcionId}/cobro-automatico`, { token: getGymToken() });
    // Respuesta incompleta (backend anterior): se trata como "sin mandato".
    info.value = typeof r?.estado === 'string'
      ? { disponible: !!r.disponible, estado: r.estado, tarjeta: r.tarjeta ?? null, autorizado_en: r.autorizado_en ?? null, ultimo_periodo: r.ultimo_periodo ?? null, intentos: Number(r.intentos || 0), ultimo_error: r.ultimo_error ?? null, cargos: Array.isArray(r.cargos) ? r.cargos : [] }
      : null;
  } catch {
    info.value = null; // sin permiso, sin migración o backend anterior: la ficha sigue igual
  }
}
watch(() => props.inscripcionId, cargar, { immediate: true });

// Sin mandato solo se muestra si el gimnasio ofrece el cobro automático (para que recepción pueda sugerirlo).
const visible = computed(() => !!info.value && (info.value.estado !== 'sin_mandato' || info.value.disponible));
const tono = computed(() => ({ activo: 'ok', pausado: 'warn', pendiente: 'warn' } as Record<string, string>)[info.value?.estado || ''] || 'off');
const titulo = computed(() => {
  switch (info.value?.estado) {
    case 'activo': return tx('Cobro automático activo', 'Automatic billing on');
    case 'pausado': return tx('Cobro automático en pausa', 'Automatic billing paused');
    case 'pendiente': return tx('Autorización en curso', 'Authorization in progress');
    case 'cancelado': return tx('Cobro automático cancelado', 'Automatic billing cancelled');
    default: return tx('Sin cobro automático', 'No automatic billing');
  }
});
const detalle = computed(() => {
  const i = info.value;
  if (!i) return '';
  if (i.estado === 'activo') return [i.tarjeta, i.autorizado_en ? `${tx('desde', 'since')} ${fecha(i.autorizado_en)}` : ''].filter(Boolean).join(' · ');
  if (i.estado === 'pausado') return tx(`Se detuvo tras ${i.intentos} intento(s) fallido(s). El socio debe autorizar otra tarjeta en su app.`, `Stopped after ${i.intentos} failed attempt(s). The member must authorize another card in their app.`);
  if (i.estado === 'pendiente') return tx('El socio está autorizando su tarjeta en la app.', 'The member is authorizing their card in the app.');
  if (i.estado === 'cancelado') return tx('El socio puede volver a activarlo desde su app.', 'The member can turn it back on from their app.');
  return tx('El socio puede activarlo desde su app, en Mi membresía.', 'The member can turn it on from their app, under My membership.');
});
const puedeCancelarMandato = computed(() => puedeCancelar.value && ['activo', 'pausado', 'pendiente'].includes(info.value?.estado || ''));

const fecha = (v: string) => {
  const d = new Date(`${String(v).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' });
};
const dinero = (n: number) => Number(n || 0).toLocaleString(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' });
const etiquetaCargo = (e: string) => ({ Pagado: tx('Pagado', 'Paid'), Fallido: tx('Rechazado', 'Declined'), Pendiente: tx('En proceso', 'Processing') } as Record<string, string>)[e] || e;

async function cancelar() {
  if (enviando.value) return;
  enviando.value = true;
  try {
    const r = await apiFetch<{ message?: string }>(`/api/gym/clientes/${props.inscripcionId}/cobro-automatico/cancelar`, { method: 'POST', token: getGymToken(), body: {} });
    emit('cambio', r?.message || tx('Cobro automático cancelado.', 'Automatic billing cancelled.'));
    await cargar();
  } catch (e) {
    emit('error', textoSeguro(e, tx('No se pudo cancelar el cobro automático.', 'Automatic billing could not be cancelled.')));
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <section v-if="visible && info" class="cobro-auto" :class="`is-${tono}`" :aria-label="tx('Cobro automático', 'Automatic billing')">
    <div class="cobro-auto__cab">
      <span class="cobro-auto__punto" aria-hidden="true"></span>
      <strong>{{ titulo }}</strong>
    </div>
    <p v-if="detalle" class="cobro-auto__nota">{{ detalle }}</p>
    <p v-if="info.ultimo_error && info.estado !== 'cancelado'" class="cobro-auto__error">{{ tx('Último rechazo', 'Last decline') }}: {{ info.ultimo_error }}</p>

    <div class="cobro-auto__acciones">
      <button v-if="info.cargos.length" type="button" class="cobro-auto__btn" :aria-expanded="verCargos" @click="verCargos = !verCargos">
        {{ verCargos ? tx('Ocultar cargos', 'Hide charges') : tx(`Ver cargos (${info.cargos.length})`, `View charges (${info.cargos.length})`) }}
      </button>
      <button v-if="puedeCancelarMandato && !confirmando" type="button" class="cobro-auto__btn cobro-auto__btn--peligro" @click="confirmando = true">
        {{ tx('Cancelar cobro automático', 'Cancel automatic billing') }}
      </button>
    </div>

    <ul v-if="verCargos" class="cobro-auto__cargos">
      <li v-for="(c, i) in info.cargos" :key="i">
        <span class="mono">{{ fecha(c.fecha) }}</span>
        <span>{{ dinero(c.monto) }}</span>
        <span class="cobro-auto__estado" :class="`c-${String(c.estado).toLowerCase()}`">{{ etiquetaCargo(c.estado) }}</span>
      </li>
    </ul>

    <div v-if="confirmando" class="cobro-auto__confirmar" role="alertdialog" :aria-label="tx('Confirmar cancelación', 'Confirm cancellation')">
      <p>{{ tx('Se dejará de cobrar automáticamente y se olvidará la tarjeta. Los pagos ya hechos no cambian.', 'Automatic charges stop and the card is forgotten. Past payments are not affected.') }}</p>
      <div class="cobro-auto__acciones">
        <button type="button" class="cobro-auto__btn" :disabled="enviando" @click="confirmando = false">{{ tx('Volver', 'Back') }}</button>
        <button type="button" class="cobro-auto__btn cobro-auto__btn--peligro" :disabled="enviando" @click="cancelar">
          {{ enviando ? tx('Cancelando…', 'Cancelling…') : tx('Sí, cancelar', 'Yes, cancel') }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.cobro-auto {
  --ca-tono: var(--ui-muted, currentColor);
  display: grid; gap: 6px; width: 100%; margin-top: 10px; padding: 10px 12px; text-align: left;
  border: 1px solid color-mix(in srgb, var(--ca-tono) 35%, transparent); border-radius: 12px;
  background: color-mix(in srgb, var(--ca-tono) 6%, transparent);
}
.cobro-auto.is-ok { --ca-tono: var(--ff-success); }
.cobro-auto.is-warn { --ca-tono: var(--ff-warning); }
.cobro-auto__cab { display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: var(--ui-title, currentColor); }
.cobro-auto__punto { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--ca-tono); }
.cobro-auto__nota { margin: 0; font-size: 0.74rem; line-height: 1.4; color: var(--ui-text, currentColor); overflow-wrap: anywhere; }
.cobro-auto__error { margin: 0; font-size: 0.72rem; line-height: 1.4; color: var(--ff-danger); overflow-wrap: anywhere; }
.cobro-auto__acciones { display: flex; flex-wrap: wrap; gap: 6px; }
.cobro-auto__btn {
  padding: 5px 11px; border: 1px solid var(--ui-border-strong, currentColor); border-radius: 999px; background: transparent;
  color: var(--ui-title, currentColor); font: inherit; font-size: 0.72rem; font-weight: 650; cursor: pointer;
}
.cobro-auto__btn:hover:not(:disabled) { border-color: var(--color-botones, currentColor); color: var(--color-botones, currentColor); }
.cobro-auto__btn:disabled { opacity: 0.6; cursor: default; }
.cobro-auto__btn--peligro { color: var(--ff-danger); border-color: color-mix(in srgb, var(--ff-danger) 40%, transparent); }
.cobro-auto__btn--peligro:hover:not(:disabled) { color: var(--ff-danger); border-color: var(--ff-danger); }
.cobro-auto__cargos { display: grid; gap: 4px; margin: 2px 0 0; padding: 0; list-style: none; }
.cobro-auto__cargos li { display: grid; grid-template-columns: 1fr auto auto; gap: 8px; align-items: center; font-size: 0.72rem; color: var(--ui-text, currentColor); }
.cobro-auto__estado { padding: 1px 8px; border-radius: 999px; font-weight: 700; background: color-mix(in srgb, currentColor 12%, transparent); }
.cobro-auto__estado.c-pagado { color: var(--ff-success); }
.cobro-auto__estado.c-fallido { color: var(--ff-danger); }
.cobro-auto__estado.c-pendiente { color: var(--ff-warning); }
.cobro-auto__confirmar { display: grid; gap: 8px; padding-top: 6px; border-top: 1px solid color-mix(in srgb, var(--ca-tono) 25%, transparent); }
.cobro-auto__confirmar p { margin: 0; font-size: 0.74rem; line-height: 1.4; color: var(--ui-text, currentColor); }
.mono { font-variant-numeric: tabular-nums; }
</style>
