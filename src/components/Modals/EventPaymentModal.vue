<template>
  <Teleport to="body">
  <div class="evpay-backdrop ff-layer" @click.self="!guardando && emit('close')">
    <section class="evpay-window" role="dialog" aria-modal="true" :aria-label="tx('Cobro de evento', 'Event payment')">
      <header class="evpay-header">
        <span class="evpay-badge">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
          </svg>
        </span>
        <div class="evpay-titles">
          <small>{{ tx('ACCESO Y COBRO DE EVENTO', 'EVENT ACCESS & PAYMENT') }}</small>
          <h2>{{ data.evento.nombre }}</h2>
          <p>{{ data.reserva.fecha_clase }} · {{ data.evento.horario }} · {{ data.evento.instructor }}</p>
        </div>
        <button type="button" class="close" :disabled="guardando" @click="emit('close')" :aria-label="tx('Cerrar', 'Close')">✕</button>
      </header>

      <main class="evpay-body">
        <!-- Cliente -->
        <div class="evpay-card">
          <strong>{{ data.cliente.nombre }}</strong>
          <small>{{ data.cliente.correo || tx('Sin correo', 'No email') }}</small>
          <span class="evpay-code">QR: {{ data.reserva.codigo_qr }}</span>
        </div>

        <!-- Total -->
        <div class="total-card" :class="{ free: monto <= 0 || data.reserva.pagado }">
          <div>
            <small>{{ tx('TOTAL DEL EVENTO', 'EVENT TOTAL') }}</small>
            <strong>{{ data.reserva.pagado ? tx('Ya pagado', 'Already paid') : (monto > 0 ? tx('Entrada al evento', 'Event entry') : tx('Entrada gratuita', 'Free entry')) }}</strong>
          </div>
          <b>{{ monto > 0 && !data.reserva.pagado ? moneda(monto) : '$0.00' }}</b>
        </div>

        <!-- Método de pago (solo si tiene precio y no se ha pagado) -->
        <div v-if="monto > 0 && !data.reserva.pagado" class="evpay-card">
          <div class="methods">
            <button type="button" class="method-tile" :class="{ active: metodo === 'Efectivo' }" @click="metodo = 'Efectivo'">
              <strong>{{ tx('Efectivo', 'Cash') }}</strong>
              <small>{{ tx('Folio automático', 'Automatic reference') }}</small>
            </button>
            <button type="button" class="method-tile" :class="{ active: metodo === 'Transferencia' }" @click="metodo = 'Transferencia'">
              <strong>{{ tx('Transferencia', 'Transfer') }}</strong>
              <small>{{ tx('Folio obligatorio', 'Reference required') }}</small>
            </button>
          </div>

          <div class="ref-box">
            <label for="ev-folio">{{ tx('Folio / Referencia', 'Reference') }}</label>
            <input
              id="ev-folio"
              v-model.trim="referencia"
              type="text"
              autocomplete="off"
              :disabled="metodo !== 'Transferencia'"
              :placeholder="metodo === 'Transferencia' ? tx('Captura el folio de la transferencia', 'Enter the transfer reference') : tx('Se genera automáticamente al confirmar', 'Generated automatically on confirm')"
            />
          </div>
        </div>

        <p v-if="data.reserva.asistio" class="feedback warn">{{ tx('Esta reserva ya registró entrada anteriormente.', 'This booking was already checked in.') }}</p>
        <p v-if="error" class="feedback danger">{{ error }}</p>
      </main>

      <footer class="evpay-actions">
        <button type="button" class="cancel" :disabled="guardando" @click="emit('close')">{{ tx('Cancelar', 'Cancel') }}</button>
        <button
          type="button"
          class="confirm"
          :disabled="guardando || data.reserva.asistio || (monto > 0 && !data.reserva.pagado && (!metodo || (metodo === 'Transferencia' && !referencia)))"
          @click="confirmar"
        >
          {{ guardando ? tx('Procesando...', 'Processing...') : (monto > 0 && !data.reserva.pagado ? tx('Cobrar y confirmar entrada', 'Charge and confirm entry') : tx('Confirmar entrada', 'Confirm entry')) }}
        </button>
      </footer>
    </section>
  </div>
  </Teleport>
</template>

<script setup lang="ts">
import { monedaActual, regionActual } from '@/utils/region';
import { textoSeguro } from '@/utils/erroresApi';
import { ref, computed, watch } from 'vue';
import { useUiLang } from '@/composables/useUiLang';
import { operacionIdempotente } from '@/utils/apiCliente';

// Clave X-Idempotency-Key: un doble clic o reintento no cobra dos veces (utils/apiCliente).
const opCobro = operacionIdempotente();
const { tx } = useUiLang();

const props = defineProps<{
  sedeId: number;
  data: {
    reserva: { id_reserva: number; codigo_qr: string; fecha_clase: string; pagado: boolean; asistio: boolean };
    cliente: { id: number; nombre: string; correo: string | null };
    evento: { id: number; nombre: string; horario: string; instructor: string; precio: number };
  };
  token: string;
  apiBase: string;
}>();

const emit = defineEmits<{ (e: 'close'): void; (e: 'paid', res: any): void }>();

const metodo = ref<'Efectivo' | 'Transferencia' | ''>('Efectivo');
const referencia = ref('');
const guardando = ref(false);
const error = ref('');

const monto = computed(() => Number(props.data.evento.precio || 0));
watch(metodo, (m) => { if (m !== 'Transferencia') referencia.value = ''; });

const moneda = (n: number) => new Intl.NumberFormat(regionActual(), { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol' }).format(n);

const confirmar = async () => {
  if (guardando.value) return;
  guardando.value = true;
  error.value = '';
  try {
    const r = await fetch(`${props.apiBase}/api/gym/eventos-reservas/cobrar`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${props.token}`,
        'Content-Type': 'application/json',
        ...opCobro.cabeceras(),
      },
      body: JSON.stringify({
        sede_id: props.sedeId,
        codigo_qr: props.data.reserva.codigo_qr,
        metodo_pago: monto.value > 0 && !props.data.reserva.pagado ? metodo.value : null,
        referencia_pago: metodo.value === 'Transferencia' ? referencia.value : null,
      }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d?.message || `Error HTTP ${r.status}`);
    opCobro.renovar(); // cobro hecho: la siguiente operación usa otra clave
    emit('paid', d);
  } catch (e) {
    error.value = textoSeguro(e, 'No se pudo confirmar el pago.');
  } finally {
    guardando.value = false;
  }
};
</script>

<style scoped>
.evpay-backdrop{position:fixed;inset:0;z-index:12000;display:flex;align-items:center;justify-content:center;padding:16px;background:color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 78%, transparent);backdrop-filter:blur(6px)}
.evpay-window{width:min(560px,100%);background:var(--bg-cards,#191a25);border:1px solid rgba(255,255,255,.14);border-radius:20px;color:var(--ui-title);overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.65);font-family: var(--ff-font-body)}
.evpay-header{display:flex;align-items:center;gap:14px;padding:20px 22px;border-bottom:1px solid rgba(255,255,255,.09)}
.evpay-badge{width:46px;height:46px;flex:none;display:grid;place-items:center;border-radius:14px;background:color-mix(in srgb,var(--color-highlight,#d4d4d4) 14%,transparent);color:var(--color-highlight,#d4d4d4)}
.evpay-titles{flex:1;min-width:0}.evpay-titles small{font-size:0.625rem;font-weight:800;letter-spacing:1.2px;color:var(--color-highlight,#d4d4d4)}.evpay-titles h2{margin:3px 0;font-family: var(--ff-font-heading);font-size:1.375rem}.evpay-titles p{margin:0;font-size:0.7812rem;color:var(--ui-text)}
.close{width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;cursor:pointer}
.evpay-body{padding:18px 22px;display:grid;gap:14px}
.evpay-card{padding:16px;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03);display:flex;flex-direction:column;gap:4px}
.evpay-card small{color:var(--ui-text);font-size:0.7812rem}.evpay-code{margin-top:6px;font-family: var(--ff-font-mono);font-size:0.7188rem;color:var(--color-highlight,#d4d4d4)}
.total-card{display:flex;align-items:center;justify-content:space-between;padding:16px 18px;border-radius:14px;border:1px solid color-mix(in srgb,var(--color-highlight,#d4d4d4) 40%,transparent);background:color-mix(in srgb,var(--color-highlight,#d4d4d4) 12%,transparent)}
.total-card small{display:block;font-size:0.625rem;font-weight:800;color:var(--color-highlight,#d4d4d4)}.total-card b{font-family: var(--ff-font-heading);font-size:1.75rem;color:var(--ui-success)}
.methods{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}
.method-tile{padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.22);color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:2px}
.method-tile.active{border-color:var(--color-highlight,#d4d4d4);background:color-mix(in srgb,var(--color-highlight,#d4d4d4) 14%,transparent)}
.ref-box{display:flex;flex-direction:column;gap:6px}.ref-box label{font-size:0.75rem;font-weight:700}
.ref-box input{height:44px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.28);color:#fff;outline:none}
.ref-box input:disabled{opacity:.5;cursor:not-allowed}
.feedback{margin:0;padding:10px 12px;border-radius:10px;font-size:0.7812rem}.feedback.danger{color:color-mix(in srgb, var(--ui-danger) 65%, #fff);background:color-mix(in srgb, var(--ui-primary) 12%, transparent)}.feedback.warn{color:color-mix(in srgb, var(--ui-warning) 80%, #fff);background:color-mix(in srgb, var(--ui-warning) 12%, transparent)}
.evpay-actions{display:flex;justify-content:flex-end;gap:10px;padding:14px 22px;border-top:1px solid rgba(255,255,255,.09)}
.evpay-actions button{height:42px;padding:0 18px;border-radius:11px;font-weight:700;cursor:pointer}
.cancel{background:transparent;border:1px solid rgba(255,255,255,.18);color:var(--ui-text)}
.confirm{border:0;background:var(--color-botones,#d4d4d4);color:var(--color-texto-botones,#0a0a0a)}.confirm:disabled{opacity:.5;cursor:not-allowed}

/* ===== Vista móvil: solo acomodo ===== */
@media (max-width:600px){
  .evpay-backdrop{padding:10px}
  .evpay-window{display:flex;flex-direction:column;max-height:calc(100vh - 20px);max-height:calc(100dvh - 20px)}
  .evpay-header{align-items:flex-start;gap:12px;padding:16px}
  .evpay-badge{width:40px;height:40px;border-radius:12px}
  .evpay-titles h2{font-size:1.1875rem;line-height:1.25;overflow-wrap:anywhere}
  .evpay-titles p{line-height:1.5}
  .close{flex:none;padding:0}
  .evpay-body{flex:1;min-height:0;overflow-y:auto;grid-template-columns:minmax(0,1fr);grid-auto-rows:max-content;gap:12px;padding:14px 16px}
  .evpay-card{padding:14px}
  .evpay-card>strong,.evpay-card>small,.evpay-code{overflow-wrap:anywhere}
  .total-card{gap:12px;padding:14px}
  .total-card b{font-size:1.5rem;white-space:nowrap}
  .methods{gap:8px}
  .method-tile{min-width:0;padding:11px 10px}
  .method-tile strong{font-size:0.8125rem}
  .ref-box input{width:100%;min-width:0;box-sizing:border-box;font-size:1rem}
  .ref-box input::placeholder{font-size:0.7812rem}
  .evpay-actions{flex-direction:column-reverse;gap:8px;padding:12px 16px}
  .evpay-actions button{width:100%;flex:none;height:46px}
}
</style>