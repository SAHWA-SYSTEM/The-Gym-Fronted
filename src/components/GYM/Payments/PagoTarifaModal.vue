<script setup>
/** Lista de tarifas de la sede para cambiar la mensualidad (modal de Payments.vue). */
import { usePagoTexto } from './usePagoTexto.js';

const props = defineProps({
  lang: { type: String, default: 'es' },
  cargando: { type: Boolean, default: false },
  tarifas: { type: Array, default: () => [] },
  actualId: { type: [Number, String], default: null },
  elegidaId: { type: [Number, String], default: null }
});
const emit = defineEmits(['close', 'elegir']);
const { txt, formatoMoneda, etiquetaAlcance } = usePagoTexto(() => props.lang);
</script>

<template>
<div class="rate-modal" role="dialog" aria-modal="true" aria-labelledby="rate-modal-title">
  <header class="rate-modal-head">
    <div>
      <span class="section-kicker">{{ txt('TARIFAS REGISTRADAS', 'REGISTERED RATES') }}</span>
      <h3 id="rate-modal-title">{{ txt('Cambiar tarifa o mensualidad', 'Change rate or membership') }}</h3>
      <p>{{ txt('El total, la duración y el nuevo corte se recalculan. El cambio se aplica al confirmar el pago.', 'Total, duration and new billing date are recalculated. The change is applied when you confirm the payment.') }}</p>
    </div>
    <button type="button" class="rate-close" :aria-label="txt('Cerrar', 'Close')" @click="emit('close')">✕</button>
  </header>
  <p v-if="cargando" class="rate-empty">{{ txt('Cargando tarifas…', 'Loading rates…') }}</p>
  <p v-else-if="!tarifas.length" class="rate-empty">{{ txt('No hay tarifas activas en esta sucursal.', 'There are no active rates at this branch.') }}</p>
  <ul v-else class="rate-list" data-fito="opciones" :data-etiqueta="txt('Tarifa', 'Rate')">
    <li v-for="tf in tarifas" :key="tf.ID_Precio">
      <button
        type="button"
        class="rate-option"
        :class="{ current: Number(tf.ID_Precio) === Number(actualId), chosen: Number(tf.ID_Precio) === Number(elegidaId) }"
        @click="emit('elegir', tf)"
      >
        <span class="rate-option-main">
          <strong>{{ tf.Nombre_Paquete }}</strong>
          <small>{{ tf.Periodo }}<template v-if="Number(tf.Cantidad_Meses) > 1"> · {{ tf.Cantidad_Meses }} {{ txt('meses', 'months') }}</template> · {{ etiquetaAlcance(tf.Acceso_Multisede ? (tf.Alcance_Sedes || 'varias') : 'una') }}</small>
        </span>
        <span class="rate-option-price">{{ formatoMoneda(tf.Precio) }}</span>
        <em v-if="Number(tf.ID_Precio) === Number(actualId)" class="rate-tag">{{ txt('Actual', 'Current') }}</em>
      </button>
    </li>
  </ul>
</div>
</template>

<style scoped>
* { box-sizing: border-box; }
/* Variables para el modal teletransportado a <body> */
.payment-container > p[role='status'] {
  margin: 0 0 16px; padding: 12px 16px; border: 1px solid var(--line); border-radius: 10px;
  background: var(--card); color: var(--muted); font-size: 0.92rem;
}
.payment-container > div[role='alert'] {
  margin-bottom: 16px; padding: 12px 16px; border: 1px solid color-mix(in srgb, var(--ui-danger) 30%, transparent); border-radius: 10px;
  background: color-mix(in srgb, var(--ui-danger) 8%, transparent); color: var(--bad); font-size: 0.92rem; line-height: 1.45;
}
.eyebrow > span { width: 8px; height: 8px; flex-shrink: 0; border-radius: 50%; background: var(--accent); }
.page-header h1 { margin: 0; color: var(--title); font-family: var(--font-display); font-size: clamp(2.1rem, 5vw, 3.2rem); font-weight: 400; line-height: 1.05; letter-spacing: 0.6px; text-transform: uppercase; }
.page-header h1 strong { color: var(--accent); font-weight: 400; }
.page-header p { max-width: 600px; margin: 10px 0 0; color: var(--muted); font-size: 0.97rem; line-height: 1.55; }
.avatar img { width: 100%; height: 100%; display: block; object-fit: cover; }
.client-name h2 { margin: 0; color: var(--title); font-family: var(--font-heading); font-size: 1.5rem; font-weight: 600; line-height: 1.15; letter-spacing: 0.01em; text-transform: uppercase; overflow-wrap: anywhere; }
.active-pill i { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); }
.active-pill.is-warn i { background: var(--warn); }
.active-pill.is-bad i { background: var(--bad); }
.total-breakdown strong { color: var(--text); font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.client-mini-info > div { min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 2px; border-bottom: 1px solid var(--line); }
.client-mini-info > div:last-child { padding-bottom: 2px; border-bottom: 0; }
.client-mini-info span { flex-shrink: 0; color: var(--muted); font-size: 0.82rem; }
.client-mini-info strong { min-width: 0; color: var(--text); font-size: 0.9rem; font-weight: 600; text-align: right; overflow-wrap: anywhere; }
.search-section > label { display: block; margin-bottom: 7px; color: var(--muted); font-size: 0.85rem; font-weight: 600; }
.search-control > svg { position: absolute; left: 13px; color: var(--muted); pointer-events: none; }
.search-control input { width: 100%; height: 44px; padding: 0 13px 0 40px; border: 1px solid var(--line); border-radius: 10px; outline: none; background: var(--card); color: var(--text); font-family: inherit; font-size: 0.9rem; transition: border-color 0.18s ease, box-shadow 0.18s ease; }
.search-control input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.search-control input::placeholder { color: var(--muted-2); }
.suggestion-info strong { overflow: hidden; font-size: 0.82rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.suggestion-info small { overflow: hidden; color: var(--muted); font-size: 0.72rem; text-overflow: ellipsis; white-space: nowrap; }
.payment-card > * { grid-column: 1 / -1; min-width: 0; }
.section-kicker { display: block; margin-bottom: 2px; color: var(--accent); font-size: 0.74rem; font-weight: 700; letter-spacing: 0.9px; }
.payment-title h3 { margin: 0; color: var(--title); font-family: var(--font-heading); font-size: 1.35rem; font-weight: 600; line-height: 1.15; letter-spacing: 0.3px; text-transform: uppercase; }
.rate-plan span { color: var(--muted-2); font-size: 0.72rem; letter-spacing: 0.06em; text-transform: uppercase; }
.rate-plan strong { color: var(--title); font-size: 0.98rem; overflow-wrap: anywhere; }
.rate-plan small { color: var(--muted); font-size: 0.8rem; }
.rate-plan.old strong { color: var(--muted); text-decoration: line-through; text-decoration-color: var(--muted-2); }
.rate-plan.new strong { color: var(--accent); }
.rate-modal { width: min(560px, 100%); padding: 22px; border: 1px solid var(--line-strong); border-radius: 16px; background: var(--card); color: var(--text); font-family: var(--font-body); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45); }
.rate-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; margin-bottom: 16px; }
.rate-modal-head h3 { margin: 4px 0 6px; color: var(--title); font-family: var(--font-heading); font-size: 1.25rem; }
.rate-modal-head p { margin: 0; color: var(--muted); font-size: 0.86rem; }
.rate-close { flex-shrink: 0; width: 34px; height: 34px; border: 1px solid var(--line-strong); border-radius: 10px; background: transparent; color: var(--muted); cursor: pointer; }
.rate-close:hover { color: var(--title); border-color: var(--accent); }
.rate-empty { margin: 8px 0; color: var(--muted); }
.rate-list { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.rate-option { position: relative; display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--input-bg); color: var(--text); font: inherit; text-align: left; cursor: pointer; transition: border-color 0.16s ease, background 0.16s ease; }
.rate-option:hover, .rate-option:focus-visible { border-color: var(--accent); outline: none; }
.rate-option.chosen { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--input-bg)); }
.rate-option.current { border-style: dashed; }
.rate-option-main { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.rate-option-main strong { color: var(--title); overflow-wrap: anywhere; }
.rate-option-main small { color: var(--muted); font-size: 0.8rem; text-transform: capitalize; }
.rate-option-price { color: var(--accent); font-family: var(--ff-font-mono); font-weight: 600; white-space: nowrap; }
.rate-tag { padding: 2px 8px; border: 1px solid var(--line-strong); border-radius: 999px; color: var(--muted); font-size: 0.7rem; font-style: normal; }
.billing-date > div { min-width: 0; }
.billing-date span:not(.date-icon) { display: block; margin-bottom: 2px; color: var(--muted); font-size: 0.82rem; }
.billing-date strong { display: block; color: var(--text); font-family: var(--ff-font-mono); font-size: 0.98rem; font-variant-numeric: tabular-nums; white-space: nowrap; }
.summary-heading > span:first-child { color: var(--muted); font-size: 0.88rem; font-weight: 600; }
.big-amount strong { color: var(--title); font-family: var(--ff-font-mono); font-size: clamp(2.3rem, 6vw, 3.6rem); font-weight: 700; line-height: 1.05; letter-spacing: -1.5px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.plan-line strong { color: var(--text); overflow-wrap: anywhere; }
.surcharge-box span { display: block; margin-bottom: 2px; color: var(--bad-text); font-size: 0.74rem; font-weight: 700; letter-spacing: 0.5px; }
.surcharge-box strong { color: var(--bad); font-family: var(--ff-font-mono); font-size: 1.02rem; }
.form-section-title > span:first-child { width: 30px; height: 30px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent); border-radius: 8px; color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, transparent); font-family: var(--ff-font-mono); font-size: 0.8rem; font-weight: 700; }
.form-section-title strong { display: block; margin-bottom: 2px; color: var(--title); font-size: 1.02rem; }
.form-section-title small { display: block; color: var(--muted); font-size: 0.86rem; line-height: 1.4; }
.input-group > label { display: block; margin-bottom: 7px; color: var(--muted); font-size: 0.86rem; font-weight: 600; }
.field-control input { width: 100%; height: 50px; min-width: 0; padding: 0 38px 0 40px; border: 1px solid var(--line-strong); border-radius: 10px; outline: none; background: var(--input-bg); color: var(--text); font-family: inherit; font-size: 0.95rem; transition: border-color 0.18s ease, box-shadow 0.18s ease; }
.field-control input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.field-control input::placeholder { color: var(--muted-2); }
.field-control.is-disabled input { border-style: dashed; background: color-mix(in srgb, var(--text) 3%, var(--input-bg)); }
.field-control input:disabled { cursor: not-allowed; }
.field-control.is-disabled input::placeholder { color: var(--muted); font-style: italic; }
.slot img { width: 40px; height: 40px; flex-shrink: 0; border-radius: 11px; object-fit: cover; border: 1px solid var(--line); }
.slot-text strong { display: block; overflow: hidden; color: var(--title); font-size: 0.9rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.slot-text small { display: block; color: var(--muted); font-size: 0.76rem; }
.slot.empty .slot-text strong { color: var(--muted); font-weight: 500; }
.group-results button { width: 100%; min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 0; border-radius: 9px; background: transparent; color: var(--text); font: inherit; font-size: 0.9rem; text-align: left; cursor: pointer; }
.group-results button:hover, .group-results button:focus-visible { background: color-mix(in srgb, var(--accent) 10%, transparent); outline: none; }
.group-results img { width: 32px; height: 32px; border-radius: 9px; object-fit: cover; }
.group-results span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.group-results em { color: var(--accent); font-size: 0.78rem; font-style: normal; font-weight: 700; }
.group-price > div { padding: 10px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--input-bg); }
.group-price span { display: block; color: var(--muted); font-size: 0.78rem; }
.group-price strong { color: var(--ok-text); font-family: var(--ff-font-mono); font-size: 1.05rem; }
.amount-input-box input { min-width: 0; flex: 1; padding: 0 10px; border: 0; outline: 0; background: transparent; color: var(--title); font-family: var(--ff-font-mono); font-size: 1.8rem; font-weight: 700; font-variant-numeric: tabular-nums; -moz-appearance: textfield; appearance: textfield; }
.amount-input-box input::-webkit-inner-spin-button, .amount-input-box input::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
.review-heading strong { display: block; color: var(--title); font-size: 0.98rem; }
.review-status i { width: 6px; height: 6px; border-radius: 50%; background: var(--bad); }
.review-status.ready i { background: var(--ok); }
.review-item span { flex-shrink: 0; margin: 0; color: var(--muted); font-size: 0.86rem; }
.review-item:last-child span { color: var(--text); font-weight: 600; }
.review-item strong { min-width: 0; display: block; color: var(--text); font-size: 0.92rem; font-weight: 600; line-height: 1.3; text-align: right; overflow-wrap: anywhere; }
.review-hint svg { flex-shrink: 0; }
.button-text strong { display: block; font-size: 1rem; line-height: 1.25; }
.button-text small { display: block; margin-top: 1px; color: rgba(255, 255, 255, 0.8); font-size: 0.8rem; }
.receipt-ready i { width: 5px; height: 5px; border-radius: 50%; background: var(--ok); }
.payment-success > div { min-width: 0; flex: 1; }
.payment-success > div strong { display: block; margin-bottom: 2px; color: var(--ok-text); font-size: 0.94rem; }
.payment-success > div span { display: block; color: var(--muted); font-family: var(--ff-font-mono); font-size: 0.82rem; overflow-wrap: anywhere; }
.method-text strong { display: block; color: var(--title); font-size: 0.95rem; font-weight: 600; line-height: 1.25; }
.method-text small { display: block; margin-top: 2px; color: var(--muted); font-size: 0.78rem; line-height: 1.3; }
.folio-group > label { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.folio-note svg { flex-shrink: 0; margin-top: 2px; color: var(--accent); }
.stripe-head-text strong { display: block; color: var(--title); font-size: 0.98rem; }
.stripe-status i { width: 7px; height: 7px; border-radius: 50%; }
.stripe-status.ok i { background: var(--ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 18%, transparent); }
.stripe-status.warn i { background: var(--warn); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-warning) 18%, transparent); }
.qr-frame img { width: 208px; max-width: 100%; height: auto; display: block; }
.qr-scan svg { flex-shrink: 0; color: var(--accent); }
.qr-state i { width: 7px; height: 7px; border-radius: 50%; background: var(--warn); animation: qr-pulse 1.6s ease-in-out infinite; }
.qr-state.paid i { background: var(--ok); animation: none; }
.qr-amount small { margin-left: 4px; color: var(--muted); font-family: var(--font-body); font-size: 0.9rem; font-weight: 600; letter-spacing: 0; }
.qr-note svg { flex-shrink: 0; margin-top: 2px; color: var(--accent); }
.pop-enter-active, .pop-leave-active { transition: opacity 0.18s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
:deep(.notification-container), :deep(.toast-container) { width: calc(100% - 32px) !important; max-width: 480px !important; left: 50% !important; right: auto !important; margin: 0 auto !important; box-sizing: border-box !important; transform: translateX(-50%) !important; }
@media (max-width: 1000px) {
.client-name h2 { font-size: 1.3rem; }
.client-mini-info > div { flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 2px; padding: 8px 2px; border-bottom: 0; }
.client-mini-info strong { text-align: left; }
}
@media (max-width: 560px) {
.client-name h2 { font-size: 1.2rem; line-height: 1.2; }
.active-pill i { width: 7px; height: 7px; box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 18%, transparent); }
.client-mini-info > div { flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 2px; border-bottom: 1px solid var(--line); }
.client-mini-info > div:last-child { padding-bottom: 2px; border-bottom: 0; }
.client-mini-info strong { text-align: right; }
}
@media (max-width: 600px) {
.page-header p { font-size: 0.92rem; }
.payment-title h3 { font-size: 1.2rem; }
.billing-date strong { white-space: normal; }
.plan-line > strong { font-size: 1rem; }
.surcharge-box span { margin: 0; }
.promotion-applied svg { flex-shrink: 0; }
.field-control input, .search-control input { font-size: 1rem; }
.amount-input-box input { font-size: 1.6rem; }
.review-heading > div { display: contents; }
.review-heading .section-kicker { grid-column: 1; grid-row: 1; margin: 0; }
.review-heading strong { grid-column: 1 / -1; grid-row: 2; font-size: 1rem; line-height: 1.25; }
.qr-frame img { width: 100%; }
}
@media (max-width: 400px) {
.client-name h2 { font-size: 1.1rem; }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after { scroll-behavior: auto !important; transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}
.amount-coverage strong { font-weight: 700; }
@keyframes qr-pulse { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ui-warning) 55%, transparent); } 50% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--ui-warning) 0%, transparent); } }
</style>
