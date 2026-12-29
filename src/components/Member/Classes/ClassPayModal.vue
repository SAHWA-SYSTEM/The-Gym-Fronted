<script setup>
/** Cobro de una clase o evento no incluido en el plan (modal de ClassesBooking.vue). */
import { toRef } from 'vue';
import '../miembro.css';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { useClaseHelpers } from './useClaseHelpers.js';

const props = defineProps({
  cls: { type: Object, required: true },
  paying: { type: Boolean, default: false },
  planName: { type: String, default: '' },
  pagoEnLinea: { type: Boolean, default: false }
});
const emit = defineEmits(['close', 'pay-online']);
const { t, shortDate, endTime, money, payFee, canPayOnline } = useClaseHelpers(toRef(props, 'pagoEnLinea'));
</script>

<template>
  <FfDialogo :titulo="t.payTitle" :subtitulo="`${cls.name}, ${shortDate(cls.date)}, ${cls.startTime} – ${endTime(cls)}`" ancho="sm" :ocupado="paying" @cerrar="emit('close')">
    <div class="cp">
      <p>{{ cls.passesExhausted ? t.payWhyPasses : planName ? t.payWhyPlan.replace('{plan}', planName) : t.payWhy }}</p>
      <p v-if="payFee(cls) > 0" class="cp-monto"><span>{{ cls.feeConcept || t.payConcept }}</span><strong>{{ money(payFee(cls)) }}</strong></p>
      <p v-else>{{ t.payNoFee }}</p>
      <p class="mp-nota"><span>{{ canPayOnline(cls) ? t.payDeskAlt : t.payDeskOnly }}</span></p>
    </div>
    <template #pie><FfButton variante="secundario" :disabled="paying" @click="emit('close')">{{ t.close }}</FfButton><FfButton v-if="canPayOnline(cls)" :cargando="paying" :texto-cargando="t.payRedirect" @click="emit('pay-online', cls)">{{ $tx('Pagar en línea', 'Pay online') }}</FfButton></template>
  </FfDialogo>
</template>

<style scoped>
.cp { display: grid; gap: 16px; }
.cp p { margin: 0; line-height: 1.55; }
.cp-monto { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; }
.cp-monto span::first-letter { text-transform: uppercase; }
.cp-monto strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.8rem; font-weight: 600; }
</style>
