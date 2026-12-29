<script setup>
import { COBRO_AUTOMATICO, PAGO_EN_LINEA } from '@/config/funciones';
import { monedaActual, regionActual } from '@/utils/region';
// Membresía y pagos del socio: estado, desglose del plan, adeudo, pago en línea (Stripe Checkout sobre la cuenta
// del gimnasio) y la alternativa de pagar en recepción. Los montos siempre los calcula el backend.
import { traducir } from '@/i18n/traducir';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import CobroAutomaticoCard from './CobroAutomaticoCard.vue';
import { solicitudMiembro } from '../memberSesion.js';
import { operacionIdempotente } from '@/utils/apiCliente';

// Clave X-Idempotency-Key: un doble clic o reintento no cobra dos veces (utils/apiCliente).
const opCheckout = operacionIdempotente();

const route = useRoute();
const router = useRouter();
const lang = ref(localStorage.getItem('member-idioma') || 'es');
const tx = (es, en) => (lang.value === 'en' ? traducir(es, en) : es);
const onLang = (e) => { if (e.detail?.idioma) lang.value = e.detail.idioma; };
const toastRef = ref(null);
const notify = (m, type = 'success') => toastRef.value?.notify(m, type, 4500);

const datos = ref(null);
const cargando = ref(true);
const errorApi = ref('');

const locale = computed(() => regionActual());
const dinero = (n) => Number(n || 0).toLocaleString(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' });
const fecha = (iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) => {
  if (!iso) return '—';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? String(iso).slice(0, 10) : d.toLocaleDateString(locale.value, opts);
};

const m = computed(() => datos.value?.membresia || {});
const dias = computed(() => (m.value.dias_restantes ?? null));
const pendiente = computed(() => Math.max(0, Number(m.value.saldo_pendiente || 0)));
const aFavor = computed(() => Math.max(0, Number(m.value.saldo_a_favor || 0)));
const cobros = computed(() => datos.value?.cobros_pendientes || []);
const pagoLinea = computed(() => datos.value?.pago_en_linea || { disponible: false, opciones: [] });
const recepcion = computed(() => datos.value?.pago_en_recepcion || {});
const recientes = computed(() => (datos.value?.pagos || []).slice(0, 5));

const estado = computed(() => {
  const e = String(m.value.estado || '').toLowerCase();
  if (dias.value === null && !e) return { label: tx('Sin datos', 'No data'), tono: 'neutral' };
  if (e.startsWith('pendiente')) return { label: tx('Pendiente de pago', 'Payment pending'), tono: 'warn' };
  if ((dias.value !== null && dias.value < 0) || /inactivo|vencid/.test(e)) return { label: tx('Vencida', 'Expired'), tono: 'danger' };
  if (dias.value !== null && dias.value <= 5) return { label: tx('Por vencer', 'Expiring soon'), tono: 'warn' };
  return { label: tx('Activa', 'Active'), tono: 'ok' };
});
const periodoTexto = computed(() => {
  const p = String(m.value.periodo || '').toLowerCase();
  const meses = Number(m.value.cantidad_meses || 1);
  const mapa = { mensual: meses > 1 ? tx(`Cada ${meses} meses`, `Every ${meses} months`) : tx('Mensual', 'Monthly'), quincenal: tx('Quincenal', 'Biweekly'), semanal: tx('Semanal', 'Weekly'), diario: tx('Visita / día', 'Day pass'), promocion: tx('Promoción', 'Promotion') };
  return mapa[p] || (m.value.periodo || '—');
});

/* Barra: parte del periodo que queda (30 días como referencia para mensual). */
const baseDias = computed(() => ({ quincenal: 15, semanal: 7, diario: 1 }[String(m.value.periodo || '').toLowerCase()] || 30 * Number(m.value.cantidad_meses || 1)));
const avance = computed(() => (dias.value === null ? 0 : Math.round(100 * Math.min(1, Math.max(0, dias.value / baseDias.value)))));

async function cargar(silencioso = false) {
  if (!silencioso) cargando.value = true;
  errorApi.value = '';
  try { datos.value = await solicitudMiembro('/api/member/pagos'); }
  catch (e) { errorApi.value = e?.message || tx('No pudimos cargar tu membresía.', 'We could not load your membership.'); }
  finally { cargando.value = false; }
}

/* ---------------- Pago en línea ---------------- */
const pagando = ref('');
async function pagar(opcion) {
  if (pagando.value || !opcion?.en_linea) return;
  pagando.value = opcion.concepto;
  try {
    const r = await solicitudMiembro('/api/member/pagos/checkout', { method: 'POST', headers: opCheckout.cabeceras(), body: JSON.stringify({ concepto: opcion.concepto }) });
    opCheckout.renovar(); // cobro hecho: la siguiente operación usa otra clave
    const url = String(r?.checkout_url || '');
    // Solo se sale de la app hacia la página de pago segura de Stripe.
    if (!/^https:\/\/checkout\.stripe\.com\//.test(url)) throw new Error(tx('No se pudo abrir la página de pago.', 'Could not open the payment page.'));
    sessionStorage.setItem('member_checkout_session', String(r.session_id || ''));
    window.location.assign(url);
  } catch (e) {
    notify(e?.message || tx('No se pudo iniciar el pago.', 'Could not start the payment.'), 'error');
  } finally {
    pagando.value = '';
  }
}

/* Regreso desde Stripe: ?pago=exito&session_id=… → se confirma con el backend (webhook o consulta directa). */
const resultado = ref(null); // { tipo: 'verificando'|'pagado'|'pendiente'|'cancelado'|'expirado', monto, folio, vence }
let temporizador = null;
async function verificarPago(session, intento = 0) {
  try {
    const r = await solicitudMiembro(`/api/member/pagos/checkout/${encodeURIComponent(session)}/estado`);
    if (r.estado === 'pagado') {
      resultado.value = { tipo: 'pagado', monto: r.monto, folio: r.folio, vence: r.por_revisar ? null : r.membresia?.fecha_vencimiento, porRevisar: Boolean(r.por_revisar) };
      sessionStorage.removeItem('member_checkout_session');
      await cargar(true);
      return;
    }
    if (r.estado === 'expirado') { resultado.value = { tipo: 'expirado' }; return; }
    if (intento < 12) { temporizador = setTimeout(() => verificarPago(session, intento + 1), 2500); return; }
    resultado.value = { tipo: 'pendiente', monto: r.monto };
  } catch (e) {
    resultado.value = { tipo: 'pendiente' };
  }
}
function limpiarQuery() {
  const q = { ...route.query };
  delete q.pago; delete q.session_id;
  void router.replace({ query: q });
}

onMounted(async () => {
  window.addEventListener('idioma-changed', onLang);
  const pago = String(route.query.pago || '');
  const session = String(route.query.session_id || '');
  await cargar();
  if (pago === 'exito' && /^cs_(test|live)_[A-Za-z0-9]+$/.test(session)) {
    resultado.value = { tipo: 'verificando' };
    limpiarQuery();
    void verificarPago(session);
  } else if (pago === 'cancelado') {
    resultado.value = { tipo: 'cancelado' };
    limpiarQuery();
  }
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', onLang);
  if (temporizador) clearTimeout(temporizador);
});

const etiquetaPago = (p) => {
  const e = String(p.estado || '').toLowerCase();
  if (/pagad|paid/.test(e)) return { t: tx('Pagado', 'Paid'), c: 'ok' };
  if (/pend|revis/.test(e)) return { t: tx('En revisión', 'Under review'), c: 'warn' };
  return { t: tx('Registrado', 'Recorded'), c: 'neutral' };
};
const metodoTexto = (mt) => ({ Stripe: tx('Tarjeta en línea', 'Online card'), Efectivo: tx('Efectivo', 'Cash'), Transferencia: tx('Transferencia', 'Transfer'), Tarjeta: tx('Tarjeta', 'Card') }[mt] || mt || '—');
</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <FfEncabezado icono="pagos" :titulo="tx('Tu', 'Your')" :acento="tx('membresía', 'membership')" :detalle="tx('Tu próximo corte, lo que debes y tus pagos.', 'Your next cut-off, what you owe and your payments.')">
      <FfButton id="tutorial-refresh-status" variante="secundario" :disabled="cargando" @click="cargar()"><template #icono><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.700L21 8M21 3v5h-5" /></svg></template><span>{{ tx('Actualizar', 'Refresh') }}</span></FfButton>
    </FfEncabezado>

    <div v-if="resultado" class="mp-nota me-resultado" :class="{ pagado: 'ok', cancelado: 'aviso', expirado: 'peligro' }[resultado.tipo]" role="status">
      <div>
        <strong v-if="resultado.tipo === 'pagado'">{{ tx('Pago recibido', 'Payment received') }}: {{ dinero(resultado.monto) }}</strong>
        <strong v-else>{{ { verificando: tx('Confirmando tu pago…', 'Confirming your payment…'), cancelado: tx('Pago cancelado', 'Payment cancelled'), expirado: tx('La sesión de pago expiró', 'The payment session expired') }[resultado.tipo] || tx('Tu pago está en proceso', 'Your payment is processing') }}</strong>
        <p v-if="resultado.tipo === 'pagado'">{{ tx('Folio', 'Reference') }} {{ resultado.folio || '—' }}<template v-if="resultado.vence">. {{ tx('Nuevo corte', 'New cut-off') }}: {{ fecha(resultado.vence) }}</template><template v-if="resultado.porRevisar">. {{ tx('Tu gimnasio lo revisará para aplicarlo a tu membresía.', 'Your gym will review it and apply it to your membership.') }}</template></p>
        <p v-else-if="resultado.tipo === 'cancelado'">{{ tx('No se hizo ningún cargo. Puedes intentarlo de nuevo cuando quieras.', 'No charge was made. You can try again anytime.') }}</p>
        <p v-else-if="resultado.tipo === 'expirado'">{{ tx('No se hizo ningún cargo. Inicia el pago otra vez.', 'No charge was made. Start the payment again.') }}</p>
        <p v-else-if="resultado.tipo === 'pendiente'">{{ tx('Stripe aún no confirma el cobro. Se verá aquí en unos minutos.', 'Stripe has not confirmed yet. It will show up here in a few minutes.') }}</p>
      </div>
      <button v-if="resultado.tipo !== 'verificando'" type="button" class="mp-redondo" :aria-label="tx('Cerrar', 'Close')" @click="resultado = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
    </div>

    <template v-if="cargando && !datos"><div class="mp-hueso"></div><div class="mp-hueso"></div></template>
    <div v-else-if="errorApi && !datos" class="mp-vacio" role="alert"><span>{{ errorApi }}</span><FfButton variante="secundario" @click="cargar()">{{ tx('Reintentar', 'Retry') }}</FfButton></div>

    <template v-else-if="datos">
      <section id="tutorial-member-status-card" class="mp-panel me-estado" :class="estado.tono">
        <div class="me-dias">
          <strong>{{ dias === null ? '—' : Math.abs(dias) }}</strong>
          <span>{{ dias !== null && dias < 0 ? tx(Math.abs(dias) === 1 ? 'día de atraso' : 'días de atraso', 'days overdue') : tx(dias === 1 ? 'día restante' : 'días restantes', 'days left') }}</span>
        </div>
        <div class="me-plan">
          <span class="mp-etq" :class="{ ok: 'ok', warn: 'aviso', danger: 'peligro' }[estado.tono]">{{ estado.label }}</span>
          <h2>{{ m.plan || tx('Sin plan asignado', 'No plan assigned') }}</h2>
          <p>{{ [periodoTexto, m.precio != null && dinero(m.precio), datos.gimnasio?.nombre].filter(Boolean).join(' · ') }}</p>
          <div class="mp-medidor" :class="{ warn: 'aviso', danger: 'peligro' }[estado.tono]"><i :style="{ width: `${avance}%` }"></i></div>
          <p>{{ tx('Próximo corte', 'Next cut-off') }}: <b>{{ fecha(m.fecha_vencimiento, { day: 'numeric', month: 'long', year: 'numeric' }) }}</b></p>
        </div>
      </section>

      <div class="mp-fila">
        <div class="mp-7 me-col">
          <section v-if="PAGO_EN_LINEA && (pagoLinea.disponible || pagoLinea.motivo)" id="tutorial-payment-plans" class="mp-panel">
            <header class="mp-cab"><div><h2>{{ tx('Pagar en línea', 'Pay online') }}</h2><p>{{ tx('Con tarjeta de crédito o débito', 'With a credit or debit card') }}</p></div></header>
            <article v-for="o in pagoLinea.opciones || []" :key="o.concepto" class="me-opcion">
              <div><strong>{{ o.concepto === 'pendiente' ? tx('Saldo pendiente', 'Balance due') : tx('Siguiente periodo por adelantado', 'Next period in advance') }}</strong><small>{{ o.concepto === 'pendiente' ? tx('Cubre membresía y recargos actuales.', 'Covers current membership and late fees.') : tx('Tu fecha de corte se recorre un periodo.', 'Your cut-off moves one period ahead.') }}</small></div>
              <b>{{ dinero(o.monto) }}</b>
              <FfButton :variante="o.concepto === 'pendiente' || pagoLinea.opciones.length === 1 ? 'primario' : 'secundario'" :disabled="!o.en_linea || !!pagando" :cargando="pagando === o.concepto" :texto-cargando="tx('Abriendo pago seguro…', 'Opening secure checkout…')" @click="pagar(o)">{{ tx('Pagar', 'Pay') }} {{ dinero(o.monto) }}</FfButton>
            </article>
            <p v-if="!pagoLinea.opciones?.length" class="mp-sub">{{ tx('No tienes pagos por hacer en este momento.', 'You have nothing to pay right now.') }}</p>
            <p v-if="pagoLinea.motivo" class="mp-nota aviso"><span>{{ pagoLinea.motivo }}</span></p>
            <p v-else-if="pagoLinea.disponible" class="mp-sub">{{ tx('Pago procesado por Stripe. SAHWA no guarda los datos de tu tarjeta.', 'Processed by Stripe. SAHWA never stores your card details.') }}</p>
          </section>

          <section id="tutorial-account-summary" class="mp-panel">
            <header class="mp-cab"><div><h2>{{ pendiente > 0 ? tx('Lo que debes', 'What you owe') : tx('Estás al corriente', 'You are up to date') }}</h2><p v-if="pendiente <= 0">{{ tx('No tienes adeudos.', 'You have no balance due.') }}</p></div></header>
            <ul v-if="cobros.length" class="mp-filas">
              <li v-for="c in cobros" :key="c.id" class="me-par"><span>{{ fecha(c.periodo_inicio, { day: '2-digit', month: 'short' }) }} – {{ fecha(c.periodo_fin, { day: '2-digit', month: 'short' }) }}<small v-if="c.recargo > 0">{{ tx('Recargo', 'Late fee') }}: {{ dinero(c.recargo) }}</small></span><b>{{ dinero(Number(c.membresia || 0) + Number(c.recargo || 0)) }}</b></li>
              <li v-if="aFavor > 0" class="me-par"><span>{{ tx('Saldo a favor', 'Credit') }}</span><b>− {{ dinero(aFavor) }}</b></li>
            </ul>
            <p v-if="pendiente > 0" class="me-total"><span>{{ tx('Total pendiente', 'Total due') }}</span><strong>{{ dinero(Math.max(0, pendiente - aFavor)) }}</strong></p>
            <p v-else-if="aFavor > 0" class="mp-sub">{{ tx('Tienes a favor', 'You have a credit of') }} {{ dinero(aFavor) }}.</p>
          </section>

          <section class="mp-panel">
            <header class="mp-cab"><h2>{{ tx('Últimos pagos', 'Recent payments') }}</h2><RouterLink class="mp-enlace" to="/Member/payments-history">{{ tx('Ver todos', 'View all') }}</RouterLink></header>
            <p v-if="!recientes.length" class="mp-sub">{{ tx('Aún no hay pagos registrados.', 'No payments recorded yet.') }}</p>
            <ul v-else class="mp-filas">
              <li v-for="p in recientes" :key="p.id" class="me-par"><span class="me-pago">{{ p.origen === 'clase' ? p.concepto : (p.plan || tx('Membresía', 'Membership')) }}<small>{{ fecha(p.fecha) }}, {{ metodoTexto(p.metodo).toLowerCase() }}</small></span><span class="me-monto"><b>{{ dinero(p.monto) }}</b><small :class="etiquetaPago(p).c">{{ etiquetaPago(p).t }}</small></span></li>
            </ul>
          </section>
        </div>

        <aside class="mp-5 me-col">
          <section id="tutorial-billing-cuts" class="mp-panel">
            <header class="mp-cab"><h2>{{ tx('Tu plan', 'Your plan') }}</h2></header>
            <ul class="mp-filas">
              <li class="me-par"><span>{{ tx('Plan', 'Plan') }}</span><b>{{ m.plan || '—' }}</b></li>
              <li class="me-par"><span>{{ tx('Se paga', 'Billed') }}</span><b>{{ periodoTexto }}</b></li>
              <li class="me-par"><span>{{ tx('Precio', 'Price') }}</span><b>{{ m.precio == null ? '—' : dinero(m.precio) }}</b></li>
              <li class="me-par"><span>{{ tx('Socio desde', 'Member since') }}</span><b>{{ fecha(m.fecha_inscripcion) }}</b></li>
            </ul>
          </section>
          <CobroAutomaticoCard v-if="COBRO_AUTOMATICO" :lang="lang" @notify="notify" @changed="cargar(true)" />
          <section class="mp-panel">
            <header class="mp-cab"><h2>{{ tx('Pagar en recepción', 'Pay at the front desk') }}</h2></header>
            <p class="mp-sub">{{ tx('Di tu nombre en recepción y tu membresía se actualiza al momento.', 'Give your name at the front desk and your membership updates right away.') }}</p>
            <ul class="mp-datos"><li v-if="recepcion.direccion || recepcion.sede"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg><span>{{ [recepcion.sede, recepcion.direccion].filter(Boolean).join(', ') }}</span></li></ul>
            <div v-if="recepcion.metodos?.length" class="mp-etqs"><span v-for="mt in recepcion.metodos" :key="mt" class="mp-etq">{{ mt }}</span></div>
          </section>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.me-resultado { justify-content: space-between; }
.me-resultado > .mp-redondo { margin: -6px -8px -6px 0; border: 0; }
.me-estado { --tono: var(--ui-success); flex-direction: row; flex-wrap: wrap; align-items: center; gap: 20px 32px; background: radial-gradient(420px 260px at 0 0, color-mix(in srgb, var(--tono) 20%, transparent), transparent 75%), var(--ui-surface); }
.me-estado.warn { --tono: var(--ui-warning); }
.me-estado.danger { --tono: var(--ui-danger); }
.me-estado.neutral { --tono: var(--ui-accent); }
.me-dias { display: grid; justify-items: center; min-width: 130px; }
.me-dias strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(3.4rem, 2.6rem + 3vw, 5rem); font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.me-dias span { color: color-mix(in srgb, var(--tono) 65%, var(--ui-title)); font-weight: 600; }
.me-plan { flex: 1 1 280px; min-width: 0; display: grid; gap: 8px; }
.me-plan h2 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.6rem; font-weight: 600; line-height: 1.15; letter-spacing: 0; text-transform: none; overflow-wrap: anywhere; }
.me-plan p { margin: 0; color: var(--ui-muted); font-size: 0.95rem; }
.me-plan b { color: var(--ui-title); font-weight: 600; }
.me-col { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 20px; }
.me-opcion { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px 16px; padding: 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.me-opcion strong { display: block; color: var(--ui-title); font-weight: 600; }
.me-opcion small { color: var(--ui-muted); font-size: 0.88rem; line-height: 1.4; }
.me-opcion > b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.me-opcion > .ff-ui-btn { grid-column: 1 / -1; }
.me-par { justify-content: space-between; }
.me-par > span { min-width: 0; color: var(--ui-text); overflow-wrap: anywhere; }
.me-par small { display: block; color: var(--ui-muted); font-size: 0.87rem; }
.me-par b { color: var(--ui-title); font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
.me-pago { color: var(--ui-title) !important; font-weight: 600; }
.me-pago small { font-weight: 400; }
.me-monto { flex: none; text-align: right; }
.me-monto .ok { color: var(--ui-success); }
.me-monto .warn { color: var(--ui-warning); }
.me-total { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 0; padding-top: 14px; border-top: 1px solid var(--ui-border-strong); color: var(--ui-title); font-weight: 600; }
.me-total strong { font-family: var(--ff-font-heading); font-size: 1.7rem; font-weight: 600; font-variant-numeric: tabular-nums; }
@media (max-width: 760px) {
  .me-col { gap: 16px; }
  .me-estado { gap: 16px; }
  .me-dias { min-width: 0; width: 100%; }
}
</style>
