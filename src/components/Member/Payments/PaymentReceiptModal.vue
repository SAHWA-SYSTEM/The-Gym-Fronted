<script setup>
import { normalizarColoresParaCaptura } from '@/utils/coloresParaCaptura';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useLang } from '../useLang.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  pago: { type: Object, default: null },
  clienteNombre: { type: String, default: '' },
  gimnasio: { type: Object, default: () => ({}) },
  locale: { type: String, default: 'es-MX' }
});

const emit = defineEmits(['close', 'notify']);
const reciboRef = ref(null);
const modalContentRef = ref(null);
const generando = ref(false);
const logoRoto = ref(false);

const { lang } = useLang();

watch(() => props.gimnasio?.logo_url, () => {
  logoRoto.value = false;
});

/* ---------------- TEXTOS ---------------- */
const traducciones = {
  es: {
    modalTitle: 'Recibo de pago',
    modalSubtitle: 'Comprobante de transacción',
    receiptPreview: 'VISTA PREVIA',
    subTitle: 'COMPROBANTE DE PAGO',
    date: 'Fecha',
    time: 'Hora',
    operationNum: 'Folio',
    client: 'Cliente',
    registeredBy: 'Registrado por',
    atReception: 'Recepción',
    registeredPayment: 'Pago registrado',
    paymentMethod: 'Método de pago',
    status: 'Estado',
    paid: 'PAGO CONFIRMADO',
    paidSub: 'Registrado en el sistema',
    conceptPlan: 'CONCEPTO / PLAN',
    amount: 'IMPORTE',
    monthly: 'Mensualidad',
    monthlySurcharge: 'Mensualidad + recargo',
    membership: 'Membresía',
    classBooking: 'Reserva de clase',
    subtotal: 'Subtotal',
    vat: 'IVA (0%)',
    totalAmount: 'TOTAL PAGADO',
    authCode: 'REFERENCIA REGISTRADA',
    footer1: 'Conserve este comprobante para cualquier aclaración.',
    footer2: 'Gracias por su preferencia.',
    genPng: 'Generando recibo PNG...',
    genPdf: 'Generando recibo PDF...',
    successPng: 'Recibo descargado con éxito',
    successPdf: 'Recibo PDF descargado con éxito',
    errorPng: 'No se pudo generar la imagen del recibo. Intenta de nuevo.',
    errorPdf: 'No se pudo generar el PDF del recibo. Intenta de nuevo.',
    btnPng: 'Descargar PNG',
    btnPdf: 'Descargar PDF',
    btnClose: 'Cerrar',
    generating: 'Generando…',
    downloadAs: 'DESCARGAR COMPROBANTE',
    image: 'Imagen',
    document: 'Documento',
    paymentInformation: 'INFORMACIÓN DEL PAGO',
    paymentDetail: 'DETALLE',
    closeLabel: 'Cerrar'
  },
  en: {
    modalTitle: 'Payment receipt',
    modalSubtitle: 'Transaction receipt',
    receiptPreview: 'PREVIEW',
    subTitle: 'PAYMENT RECEIPT',
    date: 'Date',
    time: 'Time',
    operationNum: 'Reference',
    client: 'Client',
    registeredBy: 'Registered by',
    atReception: 'Front desk',
    registeredPayment: 'Registered payment',
    paymentMethod: 'Payment method',
    status: 'Status',
    paid: 'PAYMENT CONFIRMED',
    paidSub: 'Recorded in the system',
    conceptPlan: 'CONCEPT / PLAN',
    amount: 'AMOUNT',
    monthly: 'Monthly fee',
    monthlySurcharge: 'Monthly fee + late fee',
    membership: 'Membership',
    classBooking: 'Class booking',
    subtotal: 'Subtotal',
    vat: 'VAT (0%)',
    totalAmount: 'TOTAL PAID',
    authCode: 'REGISTERED REFERENCE',
    footer1: 'Keep this receipt for any inquiries.',
    footer2: 'Thank you for your preference.',
    genPng: 'Generating PNG receipt...',
    genPdf: 'Generating PDF receipt...',
    successPng: 'Receipt downloaded successfully',
    successPdf: 'PDF receipt downloaded successfully',
    errorPng: 'We could not generate the receipt image. Please try again.',
    errorPdf: 'We could not generate the receipt PDF. Please try again.',
    btnPng: 'Download PNG',
    btnPdf: 'Download PDF',
    btnClose: 'Close',
    generating: 'Generating…',
    downloadAs: 'DOWNLOAD RECEIPT',
    image: 'Image',
    document: 'Document',
    paymentInformation: 'PAYMENT INFORMATION',
    paymentDetail: 'DETAILS',
    closeLabel: 'Close'
  }
};

const t = computed(() => traducciones[lang.value] || traducciones.es);

const nombreDesdeSesion = () => {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['user', 'member', 'cliente', 'member_user', 'gym_account', 'auth']) {
      try {
        const raw = JSON.parse(store.getItem(key) || 'null');
        const u = raw?.cliente || raw?.miembro || raw?.usuario || raw?.user || raw;
        const directo = u?.nombre || u?.Nombre;
        if (typeof directo === 'string' && directo.trim()) {
          const compuesto = [directo.trim(), u?.Apellido_P, u?.Apellido_M].filter(Boolean).join(' ').trim();
          return compuesto || directo.trim();
        }
      } catch { /* ignorar */ }
    }
  }
  return '';
};

/* ---------------- DATOS DEL RECIBO ---------------- */
const gymNombre = computed(() => props.gimnasio?.nombre || 'SAHWA');
const gymLogo = computed(() => (logoRoto.value ? '' : props.gimnasio?.logo_url || ''));
const inicialGym = computed(() => gymNombre.value.trim().charAt(0).toUpperCase() || 'F');

const nombreClienteFinal = computed(() => {
  const directo = String(
    props.pago?.cliente ||
    props.pago?.nombre_cliente ||
    props.pago?.Nombre_Cliente ||
    props.clienteNombre ||
    ''
  ).trim();
  if (directo) return directo;
  return nombreDesdeSesion() || '—';
});

const folioRecibo = computed(() => String(props.pago?.folio || '').trim() || '—');
const folioCorto = computed(() => {
  const f = folioRecibo.value;
  if (f.length <= 14) return f;
  const prefijo = f.includes('-') ? f.split('-')[0] + '-' : '';
  return `${prefijo}…${f.slice(-6)}`;
});

const formatFecha = (iso) => {
  if (!iso) return '—';
  const clean = String(iso).slice(0, 10);
  const d = new Date(`${clean}T12:00:00`);
  if (Number.isNaN(d.getTime())) return clean;
  return d.toLocaleDateString(props.locale || 'es-MX', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });
};

const horaPago = computed(() => {
  const value = String(props.pago?.fecha_hora || '');
  const match = value.match(/(?:T|\s)(\d{2}:\d{2}(?::\d{2})?)/);
  return match ? match[1] : '—';
});

const montoFormateado = computed(() =>
  new Intl.NumberFormat(props.locale || 'es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(props.pago?.monto) || 0)
);

const conceptoTexto = computed(() => {
  const c = props.pago?.concepto;
  if (c === 'monthly' || c === 'Mensualidad') return t.value.monthly;
  if (c === 'monthlySurcharge') return t.value.monthlySurcharge;
  if (c === 'classBooking' || props.pago?.origen === 'clase') return t.value.classBooking;
  if (c === 'membership' || c === 'Membresía' || c === 'Membresia') return t.value.membership;
  return c || t.value.membership;
});

const metodoTexto = computed(() => {
  const metodo = props.pago?.metodo;
  if (!metodo || metodo === 'No especificado') return '—';
  if (lang.value === 'en') {
    return { Efectivo: 'Cash', Transferencia: 'Bank transfer', Tarjeta: 'Card' }[metodo] || metodo;
  }
  return metodo;
});

const registradoPor = computed(() =>
  props.pago?.registradoPorStaff ? t.value.atReception : t.value.registeredPayment
);

const nombreArchivo = computed(() => {
  const f = folioRecibo.value.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `Ticket_${f === '—' || !f ? 'pago' : f}`;
});

const cerrar = () => {
  if (generando.value) return;
  emit('close');
};

const onKeydown = (e) => {
  if (e.key === 'Escape' && props.visible) cerrar();
};

onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));

/* ---------------- CAPTURA ---------------- */
const liberarRecorteParaCaptura = async () => {
  const el = reciboRef.value;
  const contenedor = modalContentRef.value;
  if (!el) return () => {};

  const original = {
    elOverflow: el.style.overflow,
    elMaxHeight: el.style.maxHeight,
    contOverflow: contenedor?.style.overflow,
    contMaxHeight: contenedor?.style.maxHeight
  };

  el.style.overflow = 'visible';
  el.style.maxHeight = 'none';
  if (contenedor) {
    contenedor.style.overflow = 'visible';
    contenedor.style.maxHeight = 'none';
  }

  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await new Promise((resolve) => setTimeout(resolve, 50));

  return () => {
    el.style.overflow = original.elOverflow;
    el.style.maxHeight = original.elMaxHeight;
    if (contenedor) {
      contenedor.style.overflow = original.contOverflow;
      contenedor.style.maxHeight = original.contMaxHeight;
    }
  };
};

const capturarTicketCompleto = async () => {
  const html2canvas = (await import('html2canvas')).default;
  const el = reciboRef.value;
  if (!el) throw new Error('Receipt element not found');
  const restaurar = await liberarRecorteParaCaptura();
  try {
    return await html2canvas(el, {
      scale: 2.5,
      backgroundColor: '#ffffff',
      useCORS: true,
      allowTaint: false,
      logging: false,
      // Los colores del recibo usan tokens y color-mix(): se pasan a rgba() para que html2canvas los lea.
      onclone: (_doc, clon) => normalizarColoresParaCaptura(clon)
    });
  } finally {
    restaurar();
  }
};

const descargarPng = async () => {
  if (props.pago?.estado !== 'pagado') return;
  if (!reciboRef.value || generando.value) return;
  generando.value = true;
  emit('notify', { message: t.value.genPng, type: 'info' });

  try {
    const canvas = await capturarTicketCompleto();
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${nombreArchivo.value}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    emit('notify', { message: t.value.successPng, type: 'success' });
  } catch (error) {
    console.error('Error al generar PNG:', error);
    emit('notify', { message: t.value.errorPng, type: 'error' });
  } finally {
    generando.value = false;
  }
};

const descargarPdf = async () => {
  if (props.pago?.estado !== 'pagado') return;
  if (!reciboRef.value || generando.value) return;
  generando.value = true;
  emit('notify', { message: t.value.genPdf, type: 'info' });

  try {
    const canvas = await capturarTicketCompleto();
    const { jsPDF } = await import('jspdf');
    const anchoMm = 80;
    const altoMm = Math.max(60, (canvas.height * anchoMm) / canvas.width);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [anchoMm, altoMm] });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, anchoMm, altoMm);
    pdf.save(`${nombreArchivo.value}.pdf`);
    emit('notify', { message: t.value.successPdf, type: 'success' });
  } catch (error) {
    console.error('Error al generar PDF:', error);
    emit('notify', { message: t.value.errorPdf, type: 'error' });
  } finally {
    generando.value = false;
  }
};
</script>

<template>
  <Teleport to="body">
    <Transition name="receipt-fade">
      <div v-if="visible && pago && pago.estado === 'pagado'" class="modal-overlay ff-layer" @click.self="cerrar">
        <div ref="modalContentRef" class="modal-shell" role="dialog" aria-modal="true" :aria-label="t.modalTitle">

          <!-- Cabecera del modal -->
          <header class="modal-header">
            <div class="header-left">
              <div class="header-icon">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M6 2h12a2 2 0 0 1 2 2v18l-4-2-4 2-4-2-4 2V4a2 2 0 0 1 2-2Z" />
                  <path d="M8 7h8" />
                  <path d="M8 11h8" />
                </svg>
              </div>
              <div>
                <h3>{{ t.modalTitle }}</h3>
                <p>{{ t.modalSubtitle }} · <span class="preview-tag">{{ t.receiptPreview }}</span></p>
              </div>
            </div>
            <button type="button" class="close-button" :disabled="generando" :aria-label="t.closeLabel" @click="cerrar">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </header>

          <!-- Vista previa -->
          <div class="receipt-viewport">
            <div ref="reciboRef" class="receipt">

              <!-- Encabezado del recibo -->
              <header class="receipt-header">
                <div class="receipt-brand">
                  <div class="brand-mark">
                    <img v-if="gymLogo" :src="gymLogo" :alt="gymNombre" crossorigin="anonymous" class="gym-logo" @error="logoRoto = true" />
                    <span v-else>{{ inicialGym }}</span>
                  </div>
                  <div class="brand-copy">
                    <strong>{{ gymNombre }}</strong>
                    <span>{{ t.subTitle }}</span>
                  </div>
                </div>
                <div class="receipt-type">
                  <span>{{ t.operationNum }}</span>
                  <strong>#{{ folioCorto }}</strong>
                </div>
              </header>

              <!-- Estado -->
              <div class="receipt-status">
                <div class="status-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                </div>
                <div class="status-copy">
                  <strong>{{ t.paid }}</strong>
                  <span>{{ t.paidSub }}</span>
                </div>
              </div>

              <!-- Fecha, hora, método -->
              <div class="receipt-meta">
                <div>
                  <span>{{ t.date }}</span>
                  <strong>{{ formatFecha(pago?.fecha) }}</strong>
                </div>
                <div>
                  <span>{{ t.time }}</span>
                  <strong>{{ horaPago }}</strong>
                </div>
                <div>
                  <span>{{ t.paymentMethod }}</span>
                  <strong>{{ metodoTexto }}</strong>
                </div>
              </div>

              <!-- Información -->
              <section class="receipt-section">
                <div class="section-label">{{ t.paymentInformation }}</div>
                <div class="information-list">
                  <div class="information-row">
                    <span>{{ t.operationNum }}</span>
                    <strong class="mono">{{ folioRecibo }}</strong>
                  </div>
                  <div class="information-row">
                    <span>{{ t.client }}</span>
                    <strong>{{ nombreClienteFinal }}</strong>
                  </div>
                  <div class="information-row">
                    <span>{{ t.registeredBy }}</span>
                    <strong>{{ registradoPor }}</strong>
                  </div>
                </div>
              </section>

              <!-- Detalle -->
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
                  <strong class="concept-amount mono">${{ montoFormateado }}</strong>
                </div>
              </section>

              <!-- Totales -->
              <section class="totals-section">
                <div class="subtotal-row">
                  <span>{{ t.subtotal }}</span>
                  <strong class="mono">${{ montoFormateado }}</strong>
                </div>
                <div class="subtotal-row">
                  <span>{{ t.vat }}</span>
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

              <!-- Referencia -->
              <section class="verification">
                <div class="barcode" aria-hidden="true">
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

              <!-- Pie -->
              <footer class="receipt-footer">
                <p>{{ t.footer1 }}</p>
                <strong>{{ t.footer2 }}</strong>
                <div class="footer-divider"></div>
                <span>{{ gymNombre }}</span>
              </footer>
            </div>
          </div>

          <!-- Acciones -->
          <footer class="rc-footer">
            <div class="download-title">
              <span>{{ t.downloadAs }}</span>
              <small>PNG / PDF</small>
            </div>
            <div class="rc-actions">
              <button type="button" class="action-button png-button" :disabled="generando" @click="descargarPng">
                <span class="action-icon">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="m21 15-5-5L5 21" />
                  </svg>
                </span>
                <span class="action-text">
                  <strong>{{ generando ? t.generating : t.btnPng }}</strong>
                  <small>{{ t.image }}</small>
                </span>
              </button>

              <button type="button" class="action-button pdf-button" :disabled="generando" @click="descargarPdf">
                <span class="action-icon">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M8 13h8" />
                    <path d="M8 17h6" />
                  </svg>
                </span>
                <span class="action-text">
                  <strong>{{ generando ? t.generating : t.btnPdf }}</strong>
                  <small>{{ t.document }}</small>
                </span>
              </button>

              <button type="button" class="close-footer-button" :disabled="generando" @click="cerrar">
                {{ t.btnClose }}
              </button>
            </div>
          </footer>

        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>

* { box-sizing: border-box; }

.modal-overlay {
  --accent: var(--m-hl);
  --card: var(--m-card);
  --text: var(--m-text);
  --title: var(--m-title);
  --line: var(--m-line);
  --muted: var(--m-text-3);
  --surface: var(--m-surface);

  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(6px);
  font-family: var(--ff-font-body);
}

.modal-shell {
  width: 100%;
  max-width: 460px;
  max-height: 94vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), transparent 28%), var(--card);
  box-shadow: 0 28px 75px rgba(0, 0, 0, 0.65);
}

.modal-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--line);
}
.header-left { min-width: 0; display: flex; align-items: center; gap: 12px; }
.header-icon {
  width: 38px; height: 38px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
  border-radius: 10px;
  color: color-mix(in srgb, var(--accent) 70%, white);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.modal-header h3 { margin: 0; color: var(--title); font-size: 1rem; font-weight: 700; }
.modal-header p { margin: 2px 0 0; color: var(--muted); font-size: 0.76rem; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.preview-tag {
  padding: 1px 6px; border-radius: 5px;
  font-size: 0.62rem; font-weight: 700; letter-spacing: 0.5px;
  color: var(--title); background: var(--surface); border: 1px solid var(--line);
}

.close-button {
  width: 34px; height: 34px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--surface);
  color: var(--muted);
  cursor: pointer;
  transition: background 0.17s ease, color 0.17s ease;
}
.close-button:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); color: var(--text); }
.close-button:disabled { cursor: not-allowed; opacity: 0.45; }

.receipt-viewport {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 20px;
  background: color-mix(in srgb, var(--ff-tinta) 35%, #000);
  scrollbar-width: thin;
  scrollbar-color: var(--ff-tinta) transparent;
}

.receipt {
  width: 100%;
  max-width: 380px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: 8px;
  background: #ffffff;
  color: var(--ff-tinta);
  font-family: var(--ff-font-body);
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.4);
}

.receipt-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 20px 20px 16px;
  border-top: 5px solid var(--ff-tinta);
  border-bottom: 1px solid var(--ff-papel-linea);
}
.receipt-brand { min-width: 0; display: flex; align-items: center; gap: 10px; }
.brand-mark {
  width: 42px; height: 42px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
  border-radius: 10px;
  background: var(--ff-tinta);
  color: #ffffff;
}
.brand-mark span { font-size: 1.3rem; font-weight: 800; }
.gym-logo { width: 100%; height: 100%; object-fit: contain; background: #fff; }
.brand-copy { min-width: 0; }
.brand-copy strong { display: block; color: var(--ff-tinta); font-size: 0.95rem; font-weight: 800; line-height: 1.15; overflow-wrap: anywhere; }
.brand-copy span { display: block; margin-top: 3px; color: var(--ff-tinta-2); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.6px; }

.receipt-type { min-width: 0; text-align: right; }
.receipt-type span { display: block; margin-bottom: 3px; color: var(--ff-tinta-3); font-size: 0.6rem; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; }
.receipt-type strong { display: block; color: var(--ff-tinta); font-family: var(--ff-font-mono); font-size: 0.72rem; white-space: nowrap; }

.receipt-status {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 20px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--ff-success) 30%, #fff);
  border-radius: 10px;
  background: var(--ff-papel-2);
}
.status-icon { width: 34px; height: 34px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: color-mix(in srgb, var(--ff-success) 70%, #000); color: #fff; }
.status-copy strong { display: block; color: color-mix(in srgb, var(--ff-success) 45%, #000); font-size: 0.8rem; font-weight: 800; letter-spacing: 0.3px; }
.status-copy span { display: block; margin-top: 2px; color: var(--ff-tinta-2); font-size: 0.68rem; }

.receipt-meta {
  display: grid;
  grid-template-columns: 1fr 1fr 1.2fr;
  margin: 0 20px 16px;
  padding: 10px 0;
  border-top: 1px solid var(--ff-papel-linea);
  border-bottom: 1px solid var(--ff-papel-linea);
}
.receipt-meta > div { min-width: 0; padding: 0 10px; border-right: 1px solid var(--ff-papel-linea); }
.receipt-meta > div:first-child { padding-left: 0; }
.receipt-meta > div:last-child { padding-right: 0; border-right: 0; }
.receipt-meta span { display: block; margin-bottom: 3px; color: var(--ff-tinta-3); font-size: 0.6rem; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; }
.receipt-meta strong { display: block; color: var(--ff-tinta); font-family: var(--ff-font-mono); font-size: 0.74rem; font-weight: 600; overflow-wrap: anywhere; }

.receipt-section { padding: 0 20px 16px; }
.section-label { margin-bottom: 8px; color: var(--ff-tinta); font-size: 0.62rem; font-weight: 800; letter-spacing: 0.8px; }

.information-list { overflow: hidden; border: 1px solid var(--ff-papel-linea); border-radius: 8px; }
.information-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 10px 12px; border-bottom: 1px solid var(--ff-papel-2); }
.information-row:last-child { border-bottom: 0; }
.information-row span { flex-shrink: 0; color: var(--ff-tinta-2); font-size: 0.72rem; font-weight: 600; }
.information-row strong { max-width: 66%; color: var(--ff-tinta); font-size: 0.78rem; font-weight: 700; text-align: right; overflow-wrap: anywhere; }
.information-row .mono { font-family: var(--ff-font-mono); font-size: 0.7rem; }

.concept-header { display: grid; grid-template-columns: 1fr auto; gap: 10px; padding: 0 2px 6px; border-bottom: 1px solid var(--ff-papel-linea); color: var(--ff-tinta-3); font-size: 0.6rem; font-weight: 700; letter-spacing: 0.4px; }
.concept-row { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px; padding: 12px 2px; border-bottom: 1px solid var(--ff-papel-linea); }
.concept-row > div { min-width: 0; }
.concept-row > div strong { display: block; color: var(--ff-tinta); font-size: 0.86rem; }
.concept-row > div span { display: block; margin-top: 2px; color: var(--ff-tinta-2); font-size: 0.72rem; }
.concept-amount { color: var(--ff-tinta); font-size: 0.9rem; }

.totals-section { margin: 0 20px 16px; padding: 14px; border: 1px solid color-mix(in srgb, var(--ff-highlight) 35%, #fff); border-radius: 10px; background: var(--ff-papel); }
.subtotal-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
.subtotal-row span { color: var(--ff-tinta-2); font-size: 0.74rem; }
.subtotal-row strong { color: var(--ff-tinta-2); font-size: 0.78rem; }
.total-divider { height: 1px; margin: 10px 0; background: color-mix(in srgb, var(--ff-highlight) 35%, #fff); }
.grand-total { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; }
.grand-total > div span { display: block; color: var(--ff-tinta); font-size: 0.74rem; font-weight: 800; letter-spacing: 0.3px; }
.grand-total > div small { display: block; margin-top: 2px; color: var(--ff-tinta-3); font-size: 0.62rem; }
.grand-total > strong { color: var(--ff-tinta); font-size: 1.35rem; font-weight: 700; }

.mono { font-family: var(--ff-font-mono); }

.verification { margin: 0 20px 16px; padding: 14px 8px; border-top: 1px dashed var(--ff-papel-linea); border-bottom: 1px dashed var(--ff-papel-linea); text-align: center; }
.barcode { height: 34px; display: flex; align-items: stretch; justify-content: center; gap: 1.5px; margin-bottom: 8px; }
.barcode-line { width: 1px; display: block; background: var(--ff-tinta); }
.barcode-line.medium { width: 2px; }
.barcode-line.wide { width: 3px; }
.verification-number { display: block; color: var(--ff-tinta); font-family: var(--ff-font-mono); font-size: 0.68rem; letter-spacing: 0.5px; overflow-wrap: anywhere; }
.verification-label { display: block; margin-top: 4px; color: var(--ff-tinta-3); font-size: 0.58rem; font-weight: 700; letter-spacing: 0.5px; }

.receipt-footer { padding: 0 20px 22px; text-align: center; }
.receipt-footer p { margin: 0; color: var(--ff-tinta-3); font-size: 0.68rem; }
.receipt-footer > strong { display: block; margin-top: 3px; color: var(--ff-tinta-2); font-size: 0.72rem; }
.footer-divider { width: 36px; height: 2px; margin: 12px auto 8px; border-radius: 10px; background: var(--ff-tinta); }
.receipt-footer > span { display: block; color: var(--ff-tinta-2); font-size: 0.72rem; font-weight: 800; letter-spacing: 0.4px; }

.rc-footer { flex-shrink: 0; min-width: 0; overflow-x: hidden; padding: 14px 16px max(16px, env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--line); background: var(--card); }
.download-title { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px dashed var(--line); }
.download-title > span { color: var(--title); font-size: 0.7rem; font-weight: 800; letter-spacing: 0.8px; }
.download-title small { color: var(--muted); font-family: var(--ff-font-mono); font-size: 0.64rem; }

/* Grilla limpia: PNG y PDF lado a lado y "Cerrar" a todo el ancho debajo (una columna en pantallas muy angostas). */
.rc-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; min-width: 0; }

.action-button {
  min-width: 0; min-height: 54px;
  display: flex; align-items: center; gap: 10px;
  padding: 8px 12px;
  border: 1px solid transparent; border-radius: 11px;
  font-family: inherit; cursor: pointer;
  transition: filter 0.17s ease, background 0.17s ease, transform 0.15s ease;
}
.action-button:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.06); }
.action-button:disabled, .close-footer-button:disabled { cursor: not-allowed; opacity: 0.5; }
.action-icon { width: 32px; height: 32px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 8px; background: rgba(0, 0, 0, 0.16); }
.action-text { min-width: 0; text-align: left; }
.action-button strong { display: block; font-size: 0.8rem; line-height: 1.2; overflow-wrap: anywhere; }
.action-button small { display: block; margin-top: 1px; font-size: 0.66rem; opacity: 0.85; }

/* Botones sólidos con texto oscuro/claro según el fondo: contraste alto en temas claros y oscuros. */
.png-button { background: var(--ff-highlight); border-color: color-mix(in srgb, var(--ff-highlight) 70%, #000); color: var(--ff-tinta); }
.pdf-button { background: color-mix(in srgb, var(--ff-danger) 80%, #000); border-color: color-mix(in srgb, var(--ff-danger) 60%, #000); color: #ffffff; }
.pdf-button .action-icon { background: rgba(255, 255, 255, 0.16); }

.close-footer-button {
  grid-column: 1 / -1; min-width: 0; min-height: 44px; padding: 0 14px;
  border: 1px solid color-mix(in srgb, var(--title) 28%, transparent); border-radius: 11px;
  background: var(--surface); color: var(--title);
  font-family: inherit; font-size: 0.82rem; font-weight: 700;
  cursor: pointer; transition: border-color 0.17s ease, background 0.17s ease;
}
.close-footer-button:hover:not(:disabled) { border-color: color-mix(in srgb, var(--title) 50%, transparent); background: color-mix(in srgb, var(--title) 8%, transparent); }

.close-button:focus-visible, .action-button:focus-visible, .close-footer-button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

.receipt-fade-enter-active, .receipt-fade-leave-active { transition: opacity 0.2s ease; }
.receipt-fade-enter-from, .receipt-fade-leave-to { opacity: 0; }
.receipt-fade-enter-active .modal-shell { transition: transform 0.22s ease; }
.receipt-fade-enter-from .modal-shell { transform: scale(0.97) translateY(6px); }

@media (max-width: 520px) {
  .modal-overlay { padding: 8px; }
  .modal-shell { max-height: 97vh; border-radius: 14px; }
  .modal-header { padding: 12px 14px; }
  .receipt-viewport { padding: 12px 8px; }
  .rc-footer { padding: 12px 12px max(12px, env(safe-area-inset-bottom, 0px)); }
}

@media (max-width: 380px) {
  .receipt-header { padding: 16px 14px 14px; }
  .receipt-status, .receipt-meta, .totals-section, .verification { margin-left: 14px; margin-right: 14px; }
  .receipt-section, .receipt-footer { padding-left: 14px; padding-right: 14px; }
  .receipt-meta { grid-template-columns: 1fr 1fr; row-gap: 8px; }
  .receipt-meta > div:nth-child(2) { border-right: 0; }
  .receipt-meta > div:last-child { grid-column: 1 / -1; padding: 8px 0 0; border-top: 1px solid var(--ff-papel-linea); }
  .rc-actions { grid-template-columns: minmax(0, 1fr); }
}

@media (prefers-reduced-motion: reduce) {
  .close-button, .action-button, .close-footer-button, .receipt-fade-enter-active, .receipt-fade-leave-active, .receipt-fade-enter-active .modal-shell {
    transition: none !important;
  }
}
</style>