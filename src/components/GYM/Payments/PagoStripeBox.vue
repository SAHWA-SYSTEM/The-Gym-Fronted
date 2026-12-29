<script setup>
import { monedaActual } from '@/utils/region';
/** Cobro con tarjeta (Stripe Connect) en Payments.vue: estado de la cuenta y QR del checkout. */
import { usePagoTexto } from './usePagoTexto.js';

const props = defineProps({
  lang: { type: String, default: 'es' },
  cuenta: { type: Object, default: null },
  qr: { type: Object, default: null },
  estado: { type: String, default: '' },
  esPropietario: { type: Boolean, default: false },
  cargando: { type: Boolean, default: false }
});
const emit = defineEmits(['refrescar-cuenta', 'conectar', 'comprobar', 'ocultar']);
const { txt, formatoMoneda } = usePagoTexto(() => props.lang);
</script>

<template>
<div class="stripe-box">
  <div class="stripe-head">
    <span class="stripe-icon">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></svg>
    </span>
    <div class="stripe-head-text">
      <strong>{{ txt('Cobro con tarjeta mediante Stripe', 'Card payment via Stripe') }}</strong>
      <span class="stripe-status" :class="cuenta?.charges_enabled ? 'ok' : 'warn'">
        <i></i>
        {{ cuenta?.charges_enabled ? txt('Cuenta lista para cobrar.', 'Account ready for payments.') : txt('Cuenta no habilitada', 'Account not enabled') }}
      </span>
    </div>
    <button type="button" class="stripe-link" @click="emit('refrescar-cuenta')">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
      {{ txt('Actualizar estado de cuenta', 'Refresh account status') }}
    </button>
  </div>
  <template v-if="!cuenta?.charges_enabled">
    <template v-if="esPropietario">
      <p class="stripe-hint">{{ txt('Conecta y habilita la cuenta Stripe del gimnasio antes de cobrar.', 'Connect and enable the gym Stripe account before charging.') }}</p>
      <div class="stripe-actions">
        <button type="button" class="stripe-action" :disabled="cargando" @click="emit('conectar')">{{ txt('Conectar cuenta Stripe', 'Connect Stripe account') }}</button>
      </div>
    </template>
    <p v-else class="stripe-hint">{{ txt('El propietario del gimnasio debe conectar y habilitar la cuenta Stripe para cobrar con tarjeta.', 'The gym owner must connect and enable the Stripe account to accept card payments.') }}</p>
  </template>
  <div v-if="qr" class="stripe-qr">
    <div class="qr-side">
      <div class="qr-frame"><img :src="qr.qr_data_url" :alt="txt('QR de pago Stripe', 'Stripe payment QR')" /></div>
      <span class="qr-scan">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M4 12h16" /></svg>
        {{ txt('Pídele al cliente que escanee el código', 'Ask the client to scan the code') }}
      </span>
    </div>
    <div class="qr-info">
      <span class="qr-state" :class="{ paid: String(estado).startsWith('Pagado') }">
        <i></i>{{ txt('Estado del pago:', 'Payment status:') }} {{ { Pendiente: txt('Pendiente', 'Pending'), Pagado: txt('Pagado', 'Paid'), Expirado: txt('Vencido', 'Expired'), Fallido: txt('Rechazado', 'Declined') }[estado] || estado }}
      </span>
      <div class="qr-amount-block">
        <span class="qr-amount-label">{{ txt('MONTO A COBRAR', 'AMOUNT DUE') }}</span>
        <strong class="qr-amount">{{ formatoMoneda(qr.monto) }} <small>{{ monedaActual() }}</small></strong>
      </div>
      <p class="qr-note">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
        <span>{{ txt('El recibo se habilita cuando el sistema registra el folio real.', 'The receipt becomes available once the system registers the actual reference.') }}</span>
      </p>
      <div class="qr-actions">
        <button type="button" class="stripe-action qr-primary" @click="emit('comprobar')">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
          {{ txt('Comprobar pago', 'Check payment') }}
        </button>
        <a class="stripe-open" :href="qr.checkout_url" target="_blank" rel="noopener noreferrer">
          {{ txt('Abrir enlace de pago', 'Open payment link') }}
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
        </a>
      </div>
      <button type="button" class="qr-hide" @click="emit('ocultar')">{{ txt('Ocultar QR (no cancela el pago)', 'Hide QR (does not cancel payment)') }}</button>
    </div>
  </div>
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
.payment-title h3 { margin: 0; color: var(--title); font-family: var(--font-heading); font-size: 1.35rem; font-weight: 600; line-height: 1.15; letter-spacing: 0.3px; text-transform: uppercase; }
.rate-plan span { color: var(--muted-2); font-size: 0.72rem; letter-spacing: 0.06em; text-transform: uppercase; }
.rate-plan strong { color: var(--title); font-size: 0.98rem; overflow-wrap: anywhere; }
.rate-plan small { color: var(--muted); font-size: 0.8rem; }
.rate-plan.old strong { color: var(--muted); text-decoration: line-through; text-decoration-color: var(--muted-2); }
.rate-plan.new strong { color: var(--accent); }
.rate-modal-head h3 { margin: 4px 0 6px; color: var(--title); font-family: var(--font-heading); font-size: 1.25rem; }
.rate-modal-head p { margin: 0; color: var(--muted); font-size: 0.86rem; }
.rate-option-main strong { color: var(--title); overflow-wrap: anywhere; }
.rate-option-main small { color: var(--muted); font-size: 0.8rem; text-transform: capitalize; }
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
.stripe-box { margin-top: 18px; padding: 18px; display: flex; flex-direction: column; gap: 14px; border: 1px solid color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 70%, #fff) 38%, var(--line)); border-radius: 14px; background: linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 70%, #fff) 9%, var(--input-bg)), var(--input-bg)); }
.stripe-head { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.stripe-icon { width: 42px; height: 42px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 11px; color: color-mix(in srgb, var(--ui-accent) 35%, #fff); background: color-mix(in srgb, color-mix(in srgb, var(--ui-accent) 70%, #fff) 18%, transparent); }
.stripe-head-text { min-width: 0; flex: 1 1 200px; }
.stripe-head-text strong { display: block; color: var(--title); font-size: 0.98rem; }
.stripe-status { display: inline-flex; align-items: center; gap: 6px; margin-top: 3px; font-size: 0.84rem; font-weight: 600; }
.stripe-status i { width: 7px; height: 7px; border-radius: 50%; }
.stripe-status.ok { color: var(--ok-text); }
.stripe-status.ok i { background: var(--ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-success) 18%, transparent); }
.stripe-status.warn { color: var(--warn-text); }
.stripe-status.warn i { background: var(--warn); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-warning) 18%, transparent); }
.stripe-hint { margin: 0; color: var(--muted); font-size: 0.88rem; line-height: 1.5; }
.stripe-actions, .qr-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.stripe-action { min-height: 44px; padding: 10px 18px; border: 0; border-radius: 9px; background: var(--button); color: var(--button-text); font-family: inherit; font-size: 0.9rem; font-weight: 700; cursor: pointer; transition: filter 0.18s ease; }
.stripe-action:hover:not(:disabled) { filter: brightness(1.1); }
.stripe-action:disabled { opacity: 0.5; cursor: not-allowed; }
.stripe-link { min-height: 40px; display: inline-flex; align-items: center; gap: 7px; padding: 8px 12px; border: 1px solid var(--line-strong); border-radius: 9px; background: transparent; color: var(--accent); font-family: inherit; font-size: 0.84rem; font-weight: 600; text-align: left; cursor: pointer; transition: border-color 0.18s ease, background 0.18s ease; }
.stripe-link:hover { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, transparent); }
.stripe-qr { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: stretch; gap: 28px; padding: 22px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); }
.qr-side { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.qr-frame { padding: 14px; border-radius: 16px; background: #fff; box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 16px 32px -10px rgba(0, 0, 0, 0.6); }
.qr-frame img { width: 208px; max-width: 100%; height: auto; display: block; }
.qr-scan { max-width: 236px; display: inline-flex; align-items: center; gap: 7px; color: var(--muted); font-size: 0.78rem; line-height: 1.35; text-align: center; }
.qr-scan svg { flex-shrink: 0; color: var(--accent); }
.qr-info { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 16px; }
.qr-state { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px; border-radius: 999px; color: var(--warn-text); background: color-mix(in srgb, var(--ui-warning) 12%, transparent); font-size: 0.78rem; font-weight: 700; }
.qr-state i { width: 7px; height: 7px; border-radius: 50%; background: var(--warn); animation: qr-pulse 1.6s ease-in-out infinite; }
.qr-state.paid { color: var(--ok-text); background: color-mix(in srgb, var(--ui-success) 12%, transparent); }
.qr-state.paid i { background: var(--ok); animation: none; }
.qr-amount-block { display: flex; flex-direction: column; gap: 2px; }
.qr-amount-label { color: var(--muted); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.8px; }
.qr-amount { color: var(--title); font-family: var(--ff-font-mono); font-size: 2.3rem; font-weight: 700; line-height: 1.1; letter-spacing: -0.5px; font-variant-numeric: tabular-nums; }
.qr-amount small { margin-left: 4px; color: var(--muted); font-family: var(--font-body); font-size: 0.9rem; font-weight: 600; letter-spacing: 0; }
.qr-note { display: flex; align-items: flex-start; gap: 9px; margin: 0; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: color-mix(in srgb, var(--text) 3%, transparent); color: var(--muted); font-size: 0.84rem; line-height: 1.45; }
.qr-note svg { flex-shrink: 0; margin-top: 2px; color: var(--accent); }
.qr-actions { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.qr-primary { min-height: 46px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.stripe-open { min-height: 46px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 14px; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); border-radius: 9px; background: color-mix(in srgb, var(--accent) 8%, transparent); color: var(--accent); font-size: 0.9rem; font-weight: 600; text-decoration: none; transition: border-color 0.18s ease, background 0.18s ease; }
.stripe-open:hover { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
.qr-hide { min-height: 36px; padding: 2px 0; border: 0; background: transparent; color: var(--muted); font-family: inherit; font-size: 0.82rem; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.qr-hide:hover { color: var(--text); }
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
@media (max-width: 780px) {
.stripe-qr { grid-template-columns: 1fr; justify-items: center; gap: 20px; }
.qr-info { width: 100%; align-items: center; text-align: center; }
.qr-amount-block { align-items: center; }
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
.review-heading strong { grid-column: 1 / -1; grid-row: 2; font-size: 1rem; line-height: 1.25; }
.stripe-box { padding: 14px; }
.stripe-link { width: 100%; justify-content: center; }
.qr-frame img { width: 100%; }
.qr-actions { grid-template-columns: 1fr; }
.stripe-qr { padding: 16px; }
.qr-amount { font-size: 2rem; }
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
