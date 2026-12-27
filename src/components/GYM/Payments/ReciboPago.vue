<script setup>
import { tx } from '@/composables/useUiLang';
import { descargarReciboPdf, descargarReciboPng } from '@/utils/reciboCanvas';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useLang } from '@/components/GYM/Settings/useLang.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  pago: { type: Object, default: null },
  locale: { type: String, default: 'es-MX' }
});

const emit = defineEmits(['close', 'notify']);

const VALID_ROLES = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER', 'GYM_RECEPCIONIST'];

const leerRolActual = () => {
  const raw = String(sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return VALID_ROLES.includes(raw) ? raw : 'GYM_ACCOUNT';
};

const leerIdiomaRol = () => {
  const rol = leerRolActual();
  return (
    localStorage.getItem(`${rol}-idioma`) ||
    localStorage.getItem('GYM_ACCOUNT-idioma') ||
    'es'
  );
};

const reciboRef = ref(null);
const generando = ref(false);
const { lang: composableLang } = useLang();
const idiomaRol = ref(leerIdiomaRol());
const lang = computed(() => idiomaRol.value || composableLang.value || 'es');

const handleLangChange = (event) => {
  const nuevo = event?.detail?.idioma || leerIdiomaRol();
  if (nuevo) idiomaRol.value = nuevo;
};

onMounted(() => {
  idiomaRol.value = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLangChange);
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
});

const gymInfo = ref({ nombre: '', logo: '' });
const apiBase = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const gymNombre = computed(() => gymInfo.value.nombre || 'Gimnasio');
const gymLogo = computed(() => gymInfo.value.logo);
const inicialGym = computed(() => gymNombre.value.trim().charAt(0).toUpperCase() || 'G');
const folioRecibo = computed(() => String(
  props.pago?.folio_referencia ?? props.pago?.folioReferencia ??
  props.pago?.Folio_Referencia ?? props.pago?.folio ?? ''
).trim() || '—');

const getToken = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken', 'GYM_ACCOUNT-token']) {
      const value = storage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const value = JSON.parse(storage.getItem(key) || 'null');
        const token = value?.token || value?.access_token || value?.accessToken;
        if (token) return String(token).replace(/^Bearer\s+/i, '');
      } catch { /* La entrada no contiene JSON. */ }
    }
  }
  return '';
};

const obtenerDatosGym = async () => {
  const token = getToken();
  if (!token) {
    console.warn('Recibo: no se encontró el token de sesión.');
    return;
  }
  try {
    const respuesta = await fetch(`${apiBase}/api/auth/perfil`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
    });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const data = await respuesta.json();
    const gym = data.gimnasio || data.usuario || data;
    const nombre = gym.nombre || gym.Nombre_Gym || data.nombre || data.Nombre_Gym;
    const logo = gym.logo_url || gym.logo || gym.Img_Logo || data.logo_url || data.logo || data.Img_Logo || '';
    gymInfo.value = {
      nombre: String(nombre || 'Gimnasio').trim(),
      logo: String(logo || '').trim()
    };
  } catch (error) {
    console.warn('Recibo: no se pudo cargar el gimnasio desde /api/auth/perfil:', error);
  }
};

watch(() => props.visible, (visible) => {
  if (visible) {
    idiomaRol.value = leerIdiomaRol();
    void obtenerDatosGym();
  }
}, { immediate: true });

const traducciones = {
  es: {
    modalTitle: 'RECIBO DE PAGO',
    modalSubtitle: 'Comprobante de transacción',
    receiptPreview: 'VISTA PREVIA',
    subTitle: 'COMPROBANTE DE PAGO',
    date: 'Fecha',
    time: 'Hora',
    operationNum: 'FOLIO DE OPERACIÓN',
    client: 'CLIENTE',
    registeredBy: 'REGISTRADO POR',
    mainCashier: 'CAJA PRINCIPAL',
    paymentMethod: 'MÉTODO DE PAGO',
    status: 'ESTADO',
    paid: 'PAGO CONFIRMADO',
    conceptPlan: 'CONCEPTO / PLAN',
    amount: 'IMPORTE',
    monthly: 'Mensualidad',
    monthlySurcharge: 'Mensualidad + Recargo',
    surcharge: 'Recargo por atraso',
    membership: 'Membresía',
    subtotal: 'Subtotal',
    vat: 'IVA',
    totalAmount: 'TOTAL PAGADO',
    authCode: 'CÓDIGO DE VERIFICACIÓN',
    authorized: 'TRANSACCIÓN AUTORIZADA',
    footer1: 'Conserve este comprobante para cualquier aclaración.',
    footer2: 'Gracias por su preferencia.',
    generatedBy: 'Generado electrónicamente por',
    genPng: 'Generando recibo PNG...',
    genPdf: 'Generando recibo PDF...',
    successPng: 'Recibo descargado con éxito',
    successPdf: 'Recibo PDF descargado con éxito',
    errorPng: 'Error al generar la imagen PNG',
    errorPdf: 'No se pudo generar el PDF. Intenta de nuevo o descarga el PNG.',
    btnPng: 'Descargar PNG',
    btnPdf: 'Descargar PDF',
    btnClose: 'Cerrar',
    generating: 'Generando…',
    downloadAs: 'DESCARGAR COMPROBANTE',
    paymentInformation: 'INFORMACIÓN DEL PAGO',
    paymentDetail: 'DETALLE DE LA TRANSACCIÓN'
  },
  en: {
    modalTitle: 'PAYMENT RECEIPT',
    modalSubtitle: 'Transaction receipt',
    receiptPreview: 'PREVIEW',
    subTitle: 'PAYMENT RECEIPT',
    date: 'Date',
    time: 'Time',
    operationNum: 'OPERATION REFERENCE',
    client: 'CLIENT',
    registeredBy: 'REGISTERED BY',
    mainCashier: 'MAIN CASHIER',
    paymentMethod: 'PAYMENT METHOD',
    status: 'STATUS',
    paid: 'PAYMENT CONFIRMED',
    conceptPlan: 'CONCEPT / PLAN',
    amount: 'AMOUNT',
    monthly: 'Monthly',
    monthlySurcharge: 'Monthly + Surcharge',
    surcharge: 'Late surcharge',
    membership: 'Membership',
    subtotal: 'Subtotal',
    vat: 'VAT',
    totalAmount: 'TOTAL PAID',
    authCode: 'VERIFICATION CODE',
    authorized: 'AUTHORIZED TRANSACTION',
    footer1: 'Keep this receipt for any inquiries.',
    footer2: 'Thank you for your preference.',
    generatedBy: 'Electronically generated by',
    genPng: 'Generating PNG receipt...',
    genPdf: 'Generating PDF receipt...',
    successPng: 'Receipt downloaded successfully',
    successPdf: 'PDF receipt downloaded successfully',
    errorPng: 'Error generating PNG image',
    errorPdf: 'Could not create the PDF. Try again or download the PNG.',
    btnPng: 'Download PNG',
    btnPdf: 'Download PDF',
    btnClose: 'Close',
    generating: 'Generating…',
    downloadAs: 'DOWNLOAD RECEIPT',
    paymentInformation: 'PAYMENT INFORMATION',
    paymentDetail: 'TRANSACTION DETAILS'
  }
};

const t = computed(() => traducciones[lang.value] || traducciones.es);

const formatFecha = (iso) => {
  if (!iso) return '';
  return new Date(`${iso}T00:00:00`).toLocaleDateString(props.locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

const formatHora = () => {
  const now = new Date();
  return now.toLocaleTimeString(props.locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
};

const montoFormateado = computed(() => {
  const val = Number(props.pago?.monto) || 0;
  return new Intl.NumberFormat(props.locale || 'es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(val);
});

const formatoMonto = (n) => new Intl.NumberFormat(props.locale || 'es-MX', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
}).format(Number(n) || 0);
/* Desglose real del pago: membresía + recargo cobrado = total pagado. */
const recargoPago = computed(() => Math.max(0, Number(props.pago?.recargo) || 0));
const tieneRecargo = computed(() => recargoPago.value > 0);
const membresiaFormateada = computed(() => formatoMonto(
  props.pago?.membresia != null ? props.pago.membresia : (Number(props.pago?.monto) || 0) - recargoPago.value
));
const recargoFormateado = computed(() => formatoMonto(recargoPago.value));

const conceptoTexto = computed(() => {
  const c = props.pago?.concepto;
  if (c === 'monthly') return t.value.monthly;
  if (c === 'monthlySurcharge') return t.value.monthlySurcharge;
  return t.value.membership;
});

const metodoTexto = computed(() => {
  const metodo = props.pago?.metodo;
  if (!metodo) return '—';
  if (lang.value === 'en') {
    const metodos = {
      Efectivo: 'Cash',
      Transferencia: 'Bank transfer',
      Tarjeta: 'Card'
    };
    return metodos[metodo] || metodo;
  }
  return metodo;
});

const folioCorto = computed(() => folioRecibo.value);

const cerrar = () => {
  if (generando.value) return;
  emit('close');
};

/* Datos del comprobante para dibujarlo en Canvas (utils/reciboCanvas): PNG y PDF salen de la misma imagen,
   con el folio y el nombre completos, sin depender de capturar el DOM. */
const datosRecibo = () => ({
  gimnasio: gymNombre.value,
  logo: gymLogo.value || null,
  folio: folioRecibo.value,
  fecha: formatFecha(props.pago?.fecha),
  hora: formatHora(),
  metodo: metodoTexto.value,
  cliente: String(props.pago?.cliente || '—'),
  plan: String(props.pago?.plan || '—'),
  concepto: conceptoTexto.value,
  membresia: tieneRecargo.value ? membresiaFormateada.value : montoFormateado.value,
  recargo: tieneRecargo.value ? recargoFormateado.value : null,
  total: montoFormateado.value,
  textos: {
    titulo: t.value.subTitle, pagado: t.value.paid, autorizado: t.value.authorized, fecha: t.value.date, hora: t.value.time,
    metodo: t.value.paymentMethod, seccionPago: t.value.paymentInformation, folio: t.value.operationNum, cliente: t.value.client,
    registradoPor: t.value.registeredBy, caja: t.value.mainCashier, seccionDetalle: t.value.paymentDetail, concepto: t.value.conceptPlan,
    importe: t.value.amount, recargo: t.value.surcharge, subtotal: t.value.subtotal, iva: t.value.vat, total: t.value.totalAmount,
    codigo: t.value.authCode, pie1: t.value.footer1, pie2: t.value.footer2,
    generado: `${lang.value === 'en' ? 'Electronically generated by' : 'Generado electrónicamente por'} ${gymNombre.value}`,
  },
});

const exportando = ref('');
const descargarPng = async () => {
  if (!props.pago || generando.value) return;
  generando.value = true;
  exportando.value = 'png';
  try {
    await descargarReciboPng(datosRecibo());
    emit('notify', { message: t.value.successPng, type: 'success' });
  } catch (error) {
    console.error('Error al generar PNG:', error);
    emit('notify', { message: t.value.errorPng, type: 'error' });
  } finally {
    generando.value = false;
    exportando.value = '';
  }
};

const descargarPdf = async () => {
  if (!props.pago || generando.value) return;
  generando.value = true;
  exportando.value = 'pdf';
  try {
    const modo = await descargarReciboPdf(datosRecibo());
    emit('notify', modo === 'pdf'
      ? { message: t.value.successPdf, type: 'success' }
      : { message: lang.value === 'en' ? 'Print dialog opened: choose “Save as PDF”.' : 'Se abrió la impresión: elige «Guardar como PDF».', type: 'info' });
  } catch (error) {
    console.error('Error al generar PDF:', error);
    emit('notify', { message: t.value.errorPdf, type: 'error' });
  } finally {
    generando.value = false;
    exportando.value = '';
  }
};
</script>

<template>
  <Teleport to="body">
  <div v-if="visible" class="modal-overlay ff-layer" @click.self="cerrar">
    <div class="modal-shell" role="dialog" aria-modal="true" :aria-label="tx('Recibo de pago', 'Payment receipt')">
      <header class="modal-header">
        <div class="header-left">
          <div class="header-icon">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 2h12a2 2 0 0 1 2 2v18l-4-2-4 2-4-2-4 2V4a2 2 0 0 1 2-2Z" />
              <path d="M8 7h8" />
              <path d="M8 11h8" />
            </svg>
          </div>
          <div>
            <span class="modal-kicker">{{ t.receiptPreview }}</span>
            <h3>{{ t.modalTitle }}</h3>
            <p>{{ t.modalSubtitle }}</p>
          </div>
        </div>
        <button type="button" class="close-button" :disabled="generando" aria-label="close" @click="cerrar">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </header>

      <div class="receipt-viewport">
        <div ref="reciboRef" class="receipt">
          <header class="receipt-header">
            <div class="receipt-brand">
              <div class="brand-mark">
                <img v-if="gymLogo" :src="gymLogo" :alt="gymNombre" crossorigin="anonymous" class="gym-logo" @error="gymInfo.logo = ''" />
                <span v-else>{{ inicialGym }}</span>
              </div>
              <div class="brand-copy">
                <strong>{{ gymNombre }}</strong>
                <span>FITNESS CENTER</span>
              </div>
            </div>
            <div class="receipt-type">
              <span>{{ t.subTitle }}</span>
              <strong>#{{ folioCorto }}</strong>
            </div>
          </header>

          <div class="receipt-status">
            <div class="status-icon">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="m5 12 4 4L19 6" />
              </svg>
            </div>
            <div class="status-copy">
              <strong>{{ t.paid }}</strong>
              <span>{{ t.authorized }}</span>
            </div>
            <div class="status-code">
              <span>{{ t.status }}</span>
              <strong>OK</strong>
            </div>
          </div>

          <div class="receipt-meta">
            <div>
              <span>{{ t.date }}</span>
              <strong>{{ formatFecha(pago?.fecha) }}</strong>
            </div>
            <div>
              <span>{{ t.time }}</span>
              <strong>{{ formatHora() }}</strong>
            </div>
            <div>
              <span>{{ t.paymentMethod }}</span>
              <strong>{{ metodoTexto }}</strong>
            </div>
          </div>

          <section class="receipt-section">
            <div class="section-label">{{ t.paymentInformation }}</div>
            <div class="information-list">
              <div class="information-row">
                <span>{{ t.operationNum }}</span>
                <strong class="mono">{{ folioRecibo }}</strong>
              </div>
              <div class="information-row">
                <span>{{ t.client }}</span>
                <strong>{{ pago?.cliente || '—' }}</strong>
              </div>
              <div class="information-row">
                <span>{{ t.registeredBy }}</span>
                <strong>{{ t.mainCashier }}</strong>
              </div>
              <div class="information-row">
                <span>{{ t.paymentMethod }}</span>
                <strong>{{ metodoTexto }}</strong>
              </div>
            </div>
          </section>

          <section class="receipt-section">
            <div class="section-label">{{ t.paymentDetail }}</div>
            <div class="concept-header">
              <span>{{ t.conceptPlan }}</span>
              <span>{{ t.amount }}</span>
            </div>
            <div class="concept-row">
              <div>
                <strong>{{ conceptoTexto }}</strong>
                <span>{{ pago?.plan || '—' }}</span>
              </div>
              <strong class="concept-amount mono">${{ tieneRecargo ? membresiaFormateada : montoFormateado }}</strong>
            </div>
            <div v-if="tieneRecargo" class="concept-row">
              <div>
                <strong>{{ t.surcharge }}</strong>
                <span>{{ t.monthlySurcharge }}</span>
              </div>
              <strong class="concept-amount mono">+ ${{ recargoFormateado }}</strong>
            </div>
          </section>

          <section class="totals-section">
            <div class="subtotal-row">
              <span>{{ t.subtotal }}</span>
              <strong class="mono">${{ tieneRecargo ? membresiaFormateada : montoFormateado }}</strong>
            </div>
            <div v-if="tieneRecargo" class="subtotal-row">
              <span>{{ t.surcharge }}</span>
              <strong class="mono">+ ${{ recargoFormateado }}</strong>
            </div>
            <div class="subtotal-row">
              <span>{{ t.vat }} (0%)</span>
              <strong class="mono">$0.00</strong>
            </div>
            <div class="total-divider"></div>
            <div class="grand-total">
              <div>
                <span>{{ t.totalAmount }}</span>
                <small>MXN</small>
              </div>
              <strong class="mono">${{ montoFormateado }}</strong>
            </div>
          </section>

          <section class="verification">
            <div class="barcode">
              <span
                v-for="n in 36"
                :key="n"
                class="barcode-line"
                :class="{ wide: n % 4 === 0, medium: n % 3 === 0 }"
              ></span>
            </div>
            <strong class="verification-number">{{ folioRecibo }}</strong>
            <span class="verification-label">{{ t.authCode }}</span>
          </section>

          <footer class="receipt-footer">
            <div class="footer-check">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="m5 12 4 4L19 6" />
              </svg>
              {{ t.authorized }}
            </div>
            <p>{{ t.footer1 }}</p>
            <strong>{{ t.footer2 }}</strong>
            <div class="footer-divider"></div>
            <span>{{ gymNombre }}</span>
            <small>{{ lang === 'en' ? 'Electronically generated by' : 'Generado electrónicamente por' }} {{ gymNombre }}</small>
          </footer>
        </div>
      </div>

      <footer class="rp-footer">
        <div class="rp-acciones">
          <button type="button" class="act act--primario" :disabled="generando" :aria-busy="exportando === 'png'" @click="descargarPng">
            <span v-if="exportando === 'png'" class="act-spin" aria-hidden="true"></span>
            <svg v-else viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>
            <span>{{ exportando === 'png' ? t.generating : t.btnPng }}</span>
          </button>
          <button type="button" class="act act--secundario" :disabled="generando" :aria-busy="exportando === 'pdf'" @click="descargarPdf">
            <span v-if="exportando === 'pdf'" class="act-spin" aria-hidden="true"></span>
            <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3" /></svg>
            <span>{{ exportando === 'pdf' ? t.generating : t.btnPdf }}</span>
          </button>
          <button type="button" class="act act--fantasma" :disabled="generando" @click="cerrar">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            <span>{{ t.btnClose }}</span>
          </button>
        </div>
      </footer>
    </div>
  </div>
  </Teleport>
</template>

<style scoped>
* { box-sizing: border-box; }
.modal-overlay {
  --accent: var(--color-highlight, #d4d4d4);
  --card: var(--bg-cards, #111317);
  --text: var(--color-texto-general, #f5f7fa);
  --title: var(--color-titulos, #ffffff);
  --button: var(--color-botones, #d4d4d4);
  --button-text: var(--color-texto-botones, #0a0a0a);
  --line: color-mix(in srgb, var(--text) 10%, transparent);
  --muted: color-mix(in srgb, var(--text) 52%, transparent);
  --surface: color-mix(in srgb, var(--card) 88%, black);
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(0, 0, 0, 0.82);
  font-family: var(--ff-font-body);
}
.modal-shell {
  width: 100%;
  max-width: 465px;
  max-height: 94vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 17px;
  background: var(--card);
  box-shadow: 0 28px 75px rgba(0, 0, 0, 0.6);
}
.modal-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 15px 17px;
  border-bottom: 1px solid var(--line);
}
.header-left {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}
.header-icon {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
  border-radius: 9px;
  color: var(--ff-highlight);
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}
.modal-kicker {
  display: block;
  margin-bottom: 1px;
  color: var(--accent);
  font-size: 0.49rem;
  font-weight: 800;
  letter-spacing: 1px;
}
.modal-header h3 {
  margin: 0;
  color: var(--title);
  font-family: var(--ff-font-heading);
  font-size: 0.96rem;
  font-weight: 600;
  letter-spacing: 0.3px;
}
.modal-header p {
  margin: 1px 0 0;
  color: var(--muted);
  font-size: 0.58rem;
}
.close-button {
  width: 31px;
  height: 31px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  color: var(--muted);
  cursor: pointer;
  transition: background 0.17s ease, border-color 0.17s ease, color 0.17s ease;
}
.close-button:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--text) 20%, transparent);
  background: color-mix(in srgb, var(--text) 7%, var(--surface));
  color: var(--text);
}
.close-button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
.receipt-viewport {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 18px;
  background: color-mix(in srgb, var(--ff-tinta) 35%, #000);
  scrollbar-width: thin;
  scrollbar-color: var(--ff-tinta) transparent;
}
.receipt-viewport::-webkit-scrollbar { width: 5px; }
.receipt-viewport::-webkit-scrollbar-track { background: transparent; }
.receipt-viewport::-webkit-scrollbar-thumb { border-radius: 10px; background: var(--ff-tinta); }
.receipt {
  width: 100%;
  max-width: 350px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: 5px;
  background: #ffffff;
  color: var(--ff-tinta);
  box-shadow: 0 13px 32px rgba(0, 0, 0, 0.35);
}
.receipt-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 20px 19px 17px;
  border-top: 5px solid var(--ff-tinta);
  border-bottom: 1px solid var(--ff-papel-linea);
}
.receipt-brand {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
}
.brand-mark {
  width: 37px;
  height: 37px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  background: var(--ff-tinta);
  color: #ffffff;
}
.brand-mark span {
  font-family: var(--ff-font-heading);
  font-size: 1.3rem;
  font-weight: 700;
}
.brand-copy strong {
  display: block;
  color: var(--ff-tinta);
  font-family: var(--ff-font-heading);
  font-size: 0.91rem;
  line-height: 1;
  letter-spacing: 0.4px;
}
.brand-copy span {
  display: block;
  margin-top: 3px;
  color: var(--ff-tinta-2);
  font-family: var(--ff-font-body);
  font-size: 0.46rem;
  font-weight: 700;
  letter-spacing: 1px;
}
.receipt-type {
  min-width: 0;
  text-align: right;
}
.receipt-type span {
  display: block;
  margin-bottom: 3px;
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.48rem;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.receipt-type strong {
  display: block;
  max-width: 150px;
  color: var(--ff-tinta);
  font-family: var(--ff-font-mono);
  font-size: 0.59rem;
  line-height: 1.3;
  overflow-wrap: anywhere; /* folio completo, en dos renglones si hace falta (nunca "…") */
}
.receipt-status {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 9px;
  margin: 15px 19px;
  padding: 10px;
  border: 1px solid color-mix(in srgb, var(--ff-success) 30%, #fff);
  border-radius: 8px;
  background: var(--ff-papel-2);
}
.status-icon {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ff-success) 70%, #000);
  color: #ffffff;
}
.status-copy strong {
  display: block;
  color: color-mix(in srgb, var(--ff-success) 45%, #000);
  font-family: var(--ff-font-body);
  font-size: 0.62rem;
  font-weight: 800;
}
.status-copy span {
  display: block;
  margin-top: 1px;
  color: var(--ff-tinta-2);
  font-family: var(--ff-font-body);
  font-size: 0.47rem;
}
.status-code { text-align: right; }
.status-code span {
  display: block;
  color: var(--ff-tinta-2);
  font-family: var(--ff-font-body);
  font-size: 0.43rem;
}
.status-code strong {
  display: block;
  margin-top: 1px;
  color: color-mix(in srgb, var(--ff-success) 70%, #000);
  font-family: var(--ff-font-mono);
  font-size: 0.63rem;
}
.receipt-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin: 0 19px 15px;
  padding: 10px 0;
  border-top: 1px solid var(--ff-papel-linea);
  border-bottom: 1px solid var(--ff-papel-linea);
}
.receipt-meta > div {
  min-width: 0;
  padding: 0 8px;
  border-right: 1px solid var(--ff-papel-linea);
}
.receipt-meta > div:first-child { padding-left: 0; }
.receipt-meta > div:last-child {
  padding-right: 0;
  border-right: 0;
}
.receipt-meta span {
  display: block;
  margin-bottom: 3px;
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.43rem;
  font-weight: 700;
  letter-spacing: 0.4px;
  text-transform: uppercase;
}
.receipt-meta strong {
  display: block;
  color: var(--ff-tinta);
  font-family: var(--ff-font-mono);
  font-size: 0.55rem;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.receipt-section { padding: 0 19px 15px; }
.section-label {
  margin-bottom: 9px;
  color: var(--ff-tinta);
  font-family: var(--ff-font-body);
  font-size: 0.46rem;
  font-weight: 800;
  letter-spacing: 0.8px;
}
.information-list {
  overflow: hidden;
  border: 1px solid var(--ff-papel-linea);
  border-radius: 7px;
}
.information-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 15px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--ff-papel-2);
}
.information-row:last-child { border-bottom: 0; }
.information-row span {
  flex-shrink: 0;
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.49rem;
  font-weight: 600;
}
.information-row strong {
  max-width: 62%;
  color: var(--ff-tinta);
  font-family: var(--ff-font-body);
  font-size: 0.54rem;
  font-weight: 700;
  text-align: right;
  word-break: break-word;
}
.information-row .mono { font-family: var(--ff-font-mono); }
.concept-header {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  padding: 0 2px 6px;
  border-bottom: 1px solid var(--ff-papel-linea);
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.45rem;
  font-weight: 700;
}
.concept-row {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 10px 2px;
  border-bottom: 1px solid var(--ff-papel-linea);
}
.concept-row > div { min-width: 0; }
.concept-row > div strong {
  display: block;
  color: var(--ff-tinta);
  font-family: var(--ff-font-body);
  font-size: 0.59rem;
}
.concept-row > div span {
  display: block;
  margin-top: 2px;
  color: var(--ff-tinta-2);
  font-family: var(--ff-font-body);
  font-size: 0.49rem;
}
.concept-amount {
  color: var(--ff-tinta);
  font-size: 0.63rem;
}
.totals-section {
  margin: 0 19px 16px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--ff-highlight) 35%, #fff);
  border-radius: 8px;
  background: var(--ff-papel);
}
.subtotal-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}
.subtotal-row span {
  color: var(--ff-tinta-2);
  font-family: var(--ff-font-body);
  font-size: 0.5rem;
}
.subtotal-row strong {
  color: var(--ff-tinta-2);
  font-size: 0.54rem;
}
.total-divider {
  height: 1px;
  margin: 9px 0;
  background: color-mix(in srgb, var(--ff-highlight) 35%, #fff);
}
.grand-total {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
}
.grand-total > div span {
  display: block;
  color: var(--ff-tinta);
  font-family: var(--ff-font-body);
  font-size: 0.52rem;
  font-weight: 800;
}
.grand-total > div small {
  display: block;
  margin-top: 2px;
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.43rem;
}
.grand-total > strong {
  color: var(--ff-tinta);
  font-size: 1.02rem;
  font-weight: 700;
}
.verification {
  margin: 0 19px 16px;
  padding: 13px 10px;
  border-top: 1px dashed var(--ff-papel-linea);
  border-bottom: 1px dashed var(--ff-papel-linea);
  text-align: center;
}
.barcode {
  height: 31px;
  display: flex;
  align-items: stretch;
  justify-content: center;
  gap: 1.2px;
  margin-bottom: 7px;
}
.barcode-line {
  width: 1px;
  display: block;
  background: var(--ff-tinta);
}
.barcode-line.medium { width: 2px; }
.barcode-line.wide { width: 3px; }
.verification-number {
  display: block;
  overflow-wrap: anywhere;
  color: var(--ff-tinta);
  font-family: var(--ff-font-mono);
  font-size: 0.61rem;
  letter-spacing: 2px;
}
.verification-label {
  display: block;
  margin-top: 3px;
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.42rem;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.receipt-footer {
  padding: 0 19px 19px;
  text-align: center;
}
.footer-check {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 9px;
  padding: 4px 7px;
  border-radius: 5px;
  background: var(--ff-papel-2);
  color: color-mix(in srgb, var(--ff-success) 70%, #000);
  font-family: var(--ff-font-body);
  font-size: 0.43rem;
  font-weight: 800;
}
.receipt-footer p {
  margin: 0;
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.48rem;
}
.receipt-footer > strong {
  display: block;
  margin-top: 3px;
  color: var(--ff-tinta-2);
  font-family: var(--ff-font-body);
  font-size: 0.5rem;
}
.footer-divider {
  width: 35px;
  height: 2px;
  margin: 12px auto 8px;
  border-radius: 10px;
  background: var(--ff-tinta);
}
.receipt-footer > span {
  display: block;
  color: var(--ff-tinta-2);
  font-family: var(--ff-font-heading);
  font-size: 0.54rem;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.receipt-footer > small {
  display: block;
  margin-top: 2px;
  color: var(--ff-tinta-3);
  font-family: var(--ff-font-body);
  font-size: 0.4rem;
}
.rp-footer {
  flex-shrink: 0;
  padding: 14px 16px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--line);
  background: var(--card);
}
/* Jerarquía: PNG (principal, relleno) > PDF (contorno) > Cerrar (fantasma). Mismo alto, iconos de 18 px alineados. */
.rp-acciones {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.act {
  min-width: 0;
  min-height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 12px;
  font-family: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.12s ease, box-shadow 0.16s ease;
}
.act svg { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.act > span:last-child { overflow: hidden; text-overflow: ellipsis; }
.act:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.act:active:not(:disabled) { transform: translateY(1px) scale(0.99); }
.act:disabled { cursor: not-allowed; opacity: 0.55; }
.act--primario {
  background: var(--button);
  color: var(--button-text);
  box-shadow: 0 10px 22px -12px color-mix(in srgb, var(--button) 80%, transparent);
}
.act--primario:hover:not(:disabled) { background: color-mix(in srgb, var(--button) 88%, #fff); }
.act--secundario {
  border-color: color-mix(in srgb, var(--text) 26%, transparent);
  background: transparent;
  color: var(--title);
}
.act--secundario:hover:not(:disabled) { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); }
.act--fantasma {
  grid-column: 1 / -1;
  min-height: 40px;
  padding: 0 14px;
  background: transparent;
  color: var(--muted);
}
.act--fantasma:hover:not(:disabled) { background: color-mix(in srgb, var(--text) 8%, transparent); color: var(--text); }
.act-spin { width: 16px; height: 16px; flex: none; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: act-giro 0.7s linear infinite; }
@keyframes act-giro { to { transform: rotate(360deg); } }
@media (max-width: 520px) {
  .modal-overlay { padding: 7px; }
  .modal-shell {
    max-height: 97vh;
    border-radius: 14px;
  }
  .modal-header { padding: 12px; }
  .receipt-viewport { padding: 12px 8px; }
  .rp-footer { padding: 12px 12px calc(12px + env(safe-area-inset-bottom, 0px)); }
  .act { padding: 0 12px; font-size: 0.84rem; }
}
@media (max-width: 380px) {
  .receipt-header { padding: 16px 14px 14px; }
  .brand-mark {
    width: 32px;
    height: 32px;
  }
  .receipt-status,
  .receipt-meta,
  .totals-section,
  .verification {
    margin-left: 14px;
    margin-right: 14px;
  }
  .receipt-section,
  .receipt-footer {
    padding-left: 14px;
    padding-right: 14px;
  }
  .receipt-meta {
    grid-template-columns: 1fr 1fr;
    row-gap: 8px;
  }
  .receipt-meta > div:nth-child(2) { border-right: 0; }
  .receipt-meta > div:last-child {
    grid-column: 1 / -1;
    padding: 8px 0 0;
    border-top: 1px solid var(--ff-papel-linea);
  }
  .rp-acciones { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .close-button,
  .act { transition: none !important; }
  .act-spin { animation-duration: 1.6s; }
}
.gym-logo { width: 100%; height: 100%; object-fit: contain; border-radius: inherit; background: #fff; }
</style>

<style>
/* Impresión del recibo (respaldo del PDF): solo la capa con la imagen. */
.ff-capa-impresion-recibo { display: none; }
@media print {
  html.ff-imprime-recibo body > *:not(.ff-capa-impresion-recibo) { display: none !important; }
  html.ff-imprime-recibo .ff-capa-impresion-recibo { display: block !important; }
  html.ff-imprime-recibo .ff-capa-impresion-recibo img { display: block; height: auto; }
}
</style>
