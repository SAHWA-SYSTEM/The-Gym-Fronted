<script setup>
import { COBRO_AUTOMATICO } from '@/config/funciones';
/** Debajo del cobro: últimos pagos del socio y opciones de su membresía (congelar, cobro automático). */
import { computed } from 'vue';
import CongelarMembresia from './CongelarMembresia.vue';
import CobroAutomaticoCliente from './CobroAutomaticoCliente.vue';
import { usePagoTexto } from './usePagoTexto.js';

const props = defineProps({
  lang: { type: String, default: 'es' },
  inscripcion: { type: Object, required: true },
  estado: { type: String, default: '' }
});
const emit = defineEmits(['cambio', 'error']);
const { txt, formatoMoneda, fechaCorta } = usePagoTexto(() => props.lang);
const historial = computed(() => (Array.isArray(props.inscripcion.pagos) ? props.inscripcion.pagos : []).filter(p => p.Estatus !== 'Cancelado').slice(0, 4));
const metodo = m => ({
  Stripe: txt('Tarjeta en línea', 'Online card'), Efectivo: txt('Efectivo', 'Cash'), Transferencia: txt('Transferencia', 'Transfer'), Tarjeta: txt('Tarjeta', 'Card')
})[String(m || '').trim()] || m || '—';
</script>

<template>
  <section class="px" :aria-label="txt('Historial y opciones de la membresía', 'Membership history and options')">
    <div class="px__pagos">
      <h2>{{ txt('Últimos pagos', 'Latest payments') }}</h2>
      <ol v-if="historial.length">
        <li v-for="p in historial" :key="p.ID_Pago">
          <span>{{ fechaCorta(p.Fecha_Pagada) }}</span><em>{{ metodo(p.Tipo_Pago) }}</em><strong>{{ formatoMoneda(p.Cantidad_Pagada) }}</strong>
        </li>
      </ol>
      <p v-else>{{ txt('Todavía no tiene pagos registrados.', 'No payments recorded yet.') }}</p>
    </div>
    <div class="px__opciones">
      <h2>{{ txt('Membresía', 'Membership') }}</h2>
      <CobroAutomaticoCliente v-if="COBRO_AUTOMATICO" :inscripcion-id="Number(inscripcion.ID_Inscripto)" @cambio="m => emit('cambio', m)" @error="m => emit('error', m)" />
      <CongelarMembresia :inscripcion-id="Number(inscripcion.ID_Inscripto)" :estado="estado" @cambio="m => emit('cambio', m)" @error="m => emit('error', m)" />
      <p class="px__nada">{{ txt('Sin opciones disponibles para este socio.', 'No options available for this member.') }}</p>
    </div>
  </section>
</template>

<style scoped>
.px { min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 24px 36px; padding: 20px 22px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); }
.px > div { min-width: 0; }
.px h2 { margin: 0 0 10px; color: var(--ui-title); font-size: 1rem; font-weight: 500; }
.px p { margin: 0; color: var(--ui-muted); font-size: 0.86rem; }
.px ol { margin: 0; padding: 0; list-style: none; }
.px li { display: grid; grid-template-columns: 1fr 1fr auto; align-items: baseline; gap: 12px; padding: 10px 0; border-top: 1px solid var(--ui-border); font-size: 0.84rem; }
.px li:first-child { border-top: 0; }
.px li span { color: var(--ui-text); }
.px li em { min-width: 0; color: var(--ui-muted); font-style: normal; overflow-wrap: anywhere; }
.px li strong { color: var(--ui-title); font-variant-numeric: tabular-nums; }
/* El aviso solo aparece si ninguna de las dos opciones se dibujó. */
.px__opciones > :deep(section) ~ .px__nada, .px__opciones > :deep(div) ~ .px__nada { display: none; }
.px__opciones :deep(.congelar) { align-items: flex-start; }
.px__opciones :deep(.congelar__nota) { text-align: left; }
.px__opciones :deep(.congelar__btn), .px__opciones :deep(.cobro-auto__btn) { min-height: 40px; padding: 0 16px; font-size: 0.8rem; }
</style>
