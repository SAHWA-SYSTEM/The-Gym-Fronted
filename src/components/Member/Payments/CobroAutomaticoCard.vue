<script setup>
// Cobro automático (mandato de cobro recurrente): el socio autoriza su tarjeta en Stripe (modo "setup", cuenta del
// gimnasio) y el gimnasio cobra cada periodo el mismo importe que vería al pagar en línea. Solo se muestra si el
// gimnasio lo tiene habilitado o si el socio ya tiene un mandato (para poder cancelarlo).
import { traducir } from '@/i18n/traducir';
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import '../miembro.css';
import FfButton from '@/components/ui/FfButton.vue';
import { solicitudMiembro } from '../memberSesion.js';
import { operacionIdempotente } from '@/utils/apiCliente';

const props = defineProps({ lang: { type: String, default: 'es' } });
const emit = defineEmits(['notify', 'changed']);

const route = useRoute();
const router = useRouter();
const tx = (es, en) => (props.lang === 'en' ? traducir(es, en) : es);
const opAutorizar = operacionIdempotente();

const info = ref(null);
const ocupado = ref('');
const confirmando = ref(false);
const preguntaCancelar = ref(false);

const visible = computed(() => !!info.value && (info.value.disponible || ['activo', 'pausado', 'pendiente'].includes(info.value.estado)));
const etiqueta = computed(() => ({
  activo: { t: tx('Activo', 'Active'), c: 'ok' },
  pausado: { t: tx('Pausado', 'Paused'), c: 'warn' },
  pendiente: { t: tx('Sin autorizar', 'Not authorized'), c: 'neutral' },
  cancelado: { t: tx('Cancelado', 'Cancelled'), c: 'neutral' },
}[info.value?.estado] || { t: tx('Desactivado', 'Off'), c: 'neutral' }));

async function cargar() {
  try { info.value = await solicitudMiembro('/api/member/pagos/cobro-automatico'); }
  catch { info.value = null; } // sin el servicio, la tarjeta simplemente no aparece
}

async function autorizar() {
  if (ocupado.value) return;
  ocupado.value = 'autorizar';
  try {
    const r = await solicitudMiembro('/api/member/pagos/cobro-automatico', { method: 'POST', headers: opAutorizar.cabeceras(), body: '{}' });
    opAutorizar.renovar();
    const url = String(r?.checkout_url || '');
    // Solo se sale de la app hacia la página segura de Stripe.
    if (!/^https:\/\/checkout\.stripe\.com\//.test(url)) throw new Error(tx('No se pudo abrir la página segura.', 'Could not open the secure page.'));
    window.location.assign(url);
  } catch (e) {
    emit('notify', e?.message || tx('No se pudo iniciar la autorización.', 'Could not start the authorization.'), 'error');
  } finally {
    ocupado.value = '';
  }
}

async function cancelar() {
  if (ocupado.value) return;
  ocupado.value = 'cancelar';
  try {
    info.value = await solicitudMiembro('/api/member/pagos/cobro-automatico', { method: 'DELETE' });
    preguntaCancelar.value = false;
    emit('notify', tx('Cancelamos tu cobro automático.', 'Automatic payments cancelled.'));
    emit('changed');
  } catch (e) {
    emit('notify', e?.message || tx('No se pudo cancelar.', 'Could not cancel.'), 'error');
  } finally {
    ocupado.value = '';
  }
}

/* Regreso desde Stripe: ?cobro_auto=listo&session_id=… (el webhook también lo activa; esto solo lo adelanta). */
async function confirmarRegreso(session) {
  confirmando.value = true;
  try {
    for (let intento = 0; intento < 6; intento++) {
      info.value = await solicitudMiembro('/api/member/pagos/cobro-automatico/confirmar', { method: 'POST', body: JSON.stringify({ session_id: session }) });
      if (info.value?.activo) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    emit('notify', info.value?.activo
      ? tx('¡Listo! Tu cobro automático quedó activo.', 'Done! Automatic payments are on.')
      : tx('Stripe aún no confirma tu tarjeta. Se activará en unos minutos.', 'Stripe has not confirmed your card yet. It will turn on in a few minutes.'), info.value?.activo ? 'success' : 'info');
  } catch (e) {
    emit('notify', e?.message || tx('No pudimos confirmar tu tarjeta.', 'We could not confirm your card.'), 'error');
  } finally {
    confirmando.value = false;
  }
}

onMounted(async () => {
  const estadoRegreso = String(route.query.cobro_auto || '');
  const session = String(route.query.session_id || '');
  if (estadoRegreso) {
    const q = { ...route.query };
    delete q.cobro_auto; delete q.session_id;
    void router.replace({ query: q });
  }
  await cargar();
  if (estadoRegreso === 'listo' && /^cs_(test|live)_[A-Za-z0-9]+$/.test(session)) void confirmarRegreso(session);
  else if (estadoRegreso === 'cancelado') emit('notify', tx('No se guardó ninguna tarjeta.', 'No card was saved.'), 'info');
});
</script>

<template>
  <section v-if="visible" class="mp-panel" aria-live="polite">
    <header class="mp-cab"><div><h2>{{ tx('Cobro automático', 'Automatic payments') }}</h2><p>{{ tx('Paga cada periodo sin hacer nada', 'Pay each period hands-free') }}</p></div><span class="mp-etq" :class="{ ok: 'ok', warn: 'aviso' }[etiqueta.c]">{{ etiqueta.t }}</span></header>
    <p v-if="confirmando" class="mp-sub" role="status">{{ tx('Confirmando tu tarjeta…', 'Confirming your card…') }}</p>
    <template v-else-if="info.activo">
      <p class="ca-texto">{{ tx('Cobraremos tu membresía', 'We will charge your membership') }} <b>{{ info.dias_antes > 0 ? tx(info.dias_antes === 1 ? '1 día antes de tu corte' : `${info.dias_antes} días antes de tu corte`, `${info.dias_antes} day(s) before your cut-off`) : tx('el día de tu corte', 'on your cut-off date') }}</b> {{ tx('con tu tarjeta', 'with your card') }} <b>{{ info.tarjeta || '••••' }}</b>.</p>
      <div v-if="!preguntaCancelar" class="mp-acciones">
        <FfButton variante="secundario" :disabled="!!ocupado || !info.disponible" :cargando="ocupado === 'autorizar'" @click="autorizar">{{ tx('Cambiar tarjeta', 'Change card') }}</FfButton>
        <FfButton variante="secundario" :disabled="!!ocupado" @click="preguntaCancelar = true">{{ tx('Cancelar', 'Cancel') }}</FfButton>
      </div>
      <div v-else class="mp-nota aviso" role="alertdialog" :aria-label="tx('Confirmar cancelación', 'Confirm cancellation')">
        <div>
          <strong>{{ tx('¿Cancelar el cobro automático?', 'Cancel automatic payments?') }}</strong>
          <p>{{ tx('Tendrás que pagar cada periodo en línea o en recepción.', 'You will need to pay each period online or at the front desk.') }}</p>
          <div class="mp-acciones ca-pregunta">
            <FfButton variante="secundario" :disabled="!!ocupado" @click="preguntaCancelar = false">{{ tx('Mantener', 'Keep') }}</FfButton>
            <FfButton variante="peligro" :disabled="!!ocupado" :cargando="ocupado === 'cancelar'" @click="cancelar">{{ tx('Sí, cancelar', 'Yes, cancel') }}</FfButton>
          </div>
        </div>
      </div>
    </template>
    <template v-else>
      <p class="ca-texto">{{ tx('Autoriza tu tarjeta una vez y tu gimnasio cobrará cada periodo lo mismo que pagarías en línea. Puedes cancelarlo cuando quieras.', 'Authorize your card once and your gym will charge each period the same amount you would pay online. Cancel anytime.') }}</p>
      <p v-if="info.ultimo_error" class="mp-nota aviso"><span>{{ info.ultimo_error }}</span></p>
      <FfButton bloque :disabled="!!ocupado || !info.disponible" :cargando="ocupado === 'autorizar'" :texto-cargando="tx('Abriendo página segura…', 'Opening secure page…')" @click="autorizar">{{ info.estado === 'pausado' ? tx('Reactivar con otra tarjeta', 'Reactivate with another card') : tx('Activar cobro automático', 'Turn on automatic payments') }}</FfButton>
    </template>
    <p class="mp-sub">{{ tx('Stripe guarda tu tarjeta en la cuenta de tu gimnasio; SAHWA no ve sus datos.', "Stripe stores your card in your gym's account; SAHWA never sees its details.") }}</p>
  </section>
</template>

<style scoped>
.ca-texto { margin: 0; color: var(--ui-text); line-height: 1.55; }
.ca-texto b { color: var(--ui-title); font-weight: 600; }
.ca-pregunta { margin-top: 12px; }
</style>
