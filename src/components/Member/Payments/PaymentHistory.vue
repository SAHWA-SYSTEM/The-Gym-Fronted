<script setup>
import { monedaActual, regionActual, ahoraLocal } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import AppPagination from '@/components/ui/AppPagination.vue';
import { usePagination } from '@/composables/usePagination';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import '../miembro.css';
import { primeraMayuscula } from '@/utils/primeraMayuscula';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import PaymentReceiptModal from './PaymentReceiptModal.vue';
import { solicitudMiembro } from '../memberSesion.js';

/* ---------------- IDIOMA (es/en) ---------------- */
const currentLang = ref(localStorage.getItem('member-idioma') || 'es');
const handleLangChange = (e) => {
  if (e.detail && e.detail.idioma) currentLang.value = e.detail.idioma;
};

const traducciones = {
  es: {
    pageTitlePrefix: 'Historial',
    pageTitleHighlight: 'de pagos',
    pageSubtitle: 'Consulta y descarga tus recibos de mensualidad y reservas de clases.',
    totalPeriodLabel: 'Total pagado',
    searchPlaceholder: 'Buscar pago o folio',
    typeAll: 'Todos',
    typeMembership: 'Membresía',
    typeClass: 'Clases',
    kindClass: 'Clase reservada',
    timeAll: 'Todo el historial',
    time3m: 'Últimos 3 meses',
    time6m: 'Últimos 6 meses',
    time12m: 'Últimos 12 meses',
    methodAll: 'Todos los métodos',
    methodCard: 'Tarjeta',
    methodTransfer: 'Transferencia',
    methodCash: 'Efectivo',
    colDate: 'Fecha',
    colConcept: 'Concepto',
    colMethod: 'Método',
    statusPaid: 'Pagado',
    statusPending: 'En revisión',
    emptyState: 'No se encontraron pagos con esos filtros.',
    downloadReceiptTitle: 'Ver y descargar recibo',
    loading: 'Cargando tus pagos…',
    loadError: 'No pudimos cargar tu historial. Intenta de nuevo.',
    retryBtn: 'Reintentar',
    conceptMonthly: 'Mensualidad',
    conceptMonthlySurcharge: 'Mensualidad + recargo',
    conceptMembership: 'Membresía',
    conceptClassBooking: 'Reserva de clase',
    methodUnspecified: 'Sin especificar',
    folioFull: 'Folio completo',
    portalBtn: 'Mi membresía',
  },
  en: {
    pageTitlePrefix: 'Payment',
    pageTitleHighlight: 'History',
    pageSubtitle: 'Check and download your membership and class booking receipts.',
    totalPeriodLabel: 'Total paid',
    searchPlaceholder: 'Search payment or reference',
    typeAll: 'All',
    typeMembership: 'Membership',
    typeClass: 'Classes',
    kindClass: 'Booked class',
    timeAll: 'Entire history',
    time3m: 'Last 3 months',
    time6m: 'Last 6 months',
    time12m: 'Last 12 months',
    methodAll: 'All methods',
    methodCard: 'Card',
    methodTransfer: 'Transfer',
    methodCash: 'Cash',
    colDate: 'Date',
    colConcept: 'Concept',
    colMethod: 'Method',
    statusPaid: 'Paid',
    statusPending: 'Under review',
    emptyState: 'No payments matched those filters.',
    downloadReceiptTitle: 'View and download receipt',
    loading: 'Loading your payments…',
    loadError: 'We could not load your history. Please try again.',
    retryBtn: 'Retry',
    conceptMonthly: 'Monthly fee',
    conceptMonthlySurcharge: 'Monthly fee + late fee',
    conceptMembership: 'Membership',
    conceptClassBooking: 'Class booking',
    methodUnspecified: 'Not specified',
    folioFull: 'Full reference',
    portalBtn: 'My membership',
  },
};

const t = computed(() => traducciones[currentLang.value] || traducciones.es);
const localeActual = computed(() => regionActual());

const toastRef = ref(null);
const modalReciboVisible = ref(false);
const pagoSeleccionado = ref(null);

const pagos = ref([]);
const cargando = ref(true);
const errorApi = ref('');
const gimnasio = ref({ nombre: '', logo_url: null });

const normalizarPago = (p, origen = 'membresia', idx = 0) => {
  const esClase =
    origen === 'clase' ||
    /clase|reserva|evento|actividad|class|booking/i.test(
      String(p?.tipo || p?.categoria || p?.concepto || '')
    );

  const montoNum = Number(
    p?.monto ?? p?.Cantidad_Pagada ?? p?.precio ?? p?.Precio_Entrada ?? p?.total ?? 0
  );

  const rawEstado = String(p?.estado ?? p?.Estatus ?? '').toLowerCase();
  const estadoNorm =
    rawEstado === 'pagado' ||
    rawEstado === 'paid' ||
    p?.pagado === true ||
    p?.Pagado === true
      ? 'pagado'
      : 'pendiente';

  const nombreClase =
    p?.clase || p?.nombre_clase || p?.Nombre_Clase || p?.evento || p?.Nombre || '';

  return {
    id: p?.id ?? p?.ID_Pago ?? p?.ID_Reserva ?? `${origen}-${idx}`,
    origen: esClase ? 'clase' : 'membresia',
    fecha: String(
      p?.fecha ?? p?.Fecha_Pagada ?? p?.Fecha_Clase ?? p?.Fecha_Creacion ?? p?.created_at ?? ''
    ).slice(0, 10),
    concepto:
      p?.concepto ||
      (esClase ? (nombreClase || 'classBooking') : 'membership'),
    plan:
      p?.plan ||
      (esClase && p?.fecha_clase ? `${t.value.kindClass} · ${String(p.fecha_clase).slice(0, 10)}` : ''),
    monto: Number.isFinite(montoNum) ? Math.max(0, montoNum) : 0,
    folio: String(p?.folio ?? p?.Folio_Referencia ?? p?.Codigo_QR ?? ''),
    metodo: String(p?.metodo ?? p?.Metodo_Pago ?? 'No especificado'),
    estado: estadoNorm,
    registradoPorStaff: Boolean(p?.registradoPorStaff ?? p?.ID_Personal),
  };
};

async function cargarPagos() {
  cargando.value = true;
  errorApi.value = '';
  try {
    const data = await solicitudMiembro('/api/member/pagos');
    const listaMembresia = Array.isArray(data?.pagos)
      ? data.pagos.map((p, i) => normalizarPago(p, 'membresia', i))
      : [];

    const extraClases = [
      ...(Array.isArray(data?.pagos_clases) ? data.pagos_clases : []),
      ...(Array.isArray(data?.reservas_clases) ? data.reservas_clases : []),
      ...(Array.isArray(data?.clases_pagadas) ? data.clases_pagadas : []),
    ]
      .filter((item) => Number(item?.monto ?? item?.Cantidad_Pagada ?? item?.precio ?? item?.Precio_Entrada ?? 0) > 0 || item?.pagado || item?.Pagado || item?.folio)
      .map((p, i) => normalizarPago(p, 'clase', i));

    const combinados = [...listaMembresia, ...extraClases];
    const vistos = new Set();
    pagos.value = combinados.filter((item) => {
      const clave = `${item.origen}-${item.id}-${item.folio}-${item.fecha}-${item.monto}`;
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    });

    gimnasio.value = data?.gimnasio || { nombre: '', logo_url: null };
  } catch (e) {
    errorApi.value = t.value.loadError;
    toastRef.value?.notify(errorApi.value, 'error');
  } finally {
    cargando.value = false;
  }
}

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('focus', cargarPagos);
  void cargarPagos();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('focus', cargarPagos);
});

/* ---------------- TEXTOS DE CADA PAGO ---------------- */
const conceptoLabel = (clave) => {
  const map = {
    monthly: t.value.conceptMonthly,
    monthlySurcharge: t.value.conceptMonthlySurcharge,
    membership: t.value.conceptMembership,
    classBooking: t.value.conceptClassBooking,
    Membresía: t.value.conceptMembership,
    Membresia: t.value.conceptMembership,
    Mensualidad: t.value.conceptMonthly,
  };
  return map[clave] || clave || '—';
};

const folioCorto = (folio) => {
  if (!folio) return '—';
  if (folio.length <= 14) return folio;
  const prefijo = folio.includes('-') ? folio.split('-')[0] + '-' : '';
  return `${prefijo}…${folio.slice(-6)}`;
};

const filtro = ref('');
const tipoFiltro = ref('todos');
const rangoTiempo = ref('todos');
const metodoFiltro = ref('todos');

const pagosFiltrados = computed(() => {
  let lista = [...pagos.value];

  if (tipoFiltro.value !== 'todos') {
    lista = lista.filter((p) => p.origen === tipoFiltro.value);
  }

  if (rangoTiempo.value !== 'todos') {
    const meses = { '3m': 3, '6m': 6, '12m': 12 };
    const limite = ahoraLocal();
    limite.setMonth(limite.getMonth() - meses[rangoTiempo.value]);
    lista = lista.filter((p) => !p.fecha || new Date(`${p.fecha}T12:00:00`) >= limite);
  }

  if (metodoFiltro.value !== 'todos') {
    lista = lista.filter((p) => p.metodo === metodoFiltro.value);
  }

  if (filtro.value.trim()) {
    const q = filtro.value.trim().toLowerCase();
    lista = lista.filter(
      (p) =>
        conceptoLabel(p.concepto).toLowerCase().includes(q) ||
        String(p.plan || '').toLowerCase().includes(q) ||
        p.folio.toLowerCase().includes(q) ||
        p.metodo.toLowerCase().includes(q)
    );
  }

  return lista.sort((a, b) => new Date(`${b.fecha || '1970-01-01'}T12:00:00`) - new Date(`${a.fecha || '1970-01-01'}T12:00:00`));
});

const { page: pagPage, pageSize: pagPageSize, items: pagosPagina } = usePagination(pagosFiltrados);

const totalPagado = computed(() =>
  pagosFiltrados.value.filter((p) => p.estado === 'pagado').reduce((sum, p) => sum + p.monto, 0)
);

const formatoMoneda = (n) =>
  new Intl.NumberFormat(localeActual.value, { style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2 }).format(n);

const tx = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);
const formatFecha = (iso) =>
  iso
    ? new Date(`${iso}T12:00:00`).toLocaleDateString(localeActual.value, { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

const metodoIcono = (metodo) => {
  if (metodo === 'Tarjeta' || metodo === 'Stripe') return 'card';
  if (metodo === 'Transferencia') return 'transfer';
  return 'cash';
};

const metodoLabel = (metodo) => {
  if (metodo === 'Tarjeta') return t.value.methodCard;
  if (metodo === 'Transferencia') return t.value.methodTransfer;
  if (metodo === 'Efectivo') return t.value.methodCash;
  if (metodo === 'Stripe') return tx('Tarjeta en línea', 'Online card');
  return t.value.methodUnspecified;
};

const metodos = computed(() => [...new Set(pagos.value.map((p) => p.metodo))].sort());
const hayClases = computed(() => pagos.value.some((p) => p.origen === 'clase') && pagos.value.some((p) => p.origen === 'membresia'));
const cifras = computed(() => {
  const ultimo = pagos.value.filter((p) => p.estado === 'pagado' && p.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  return [
    { etiqueta: t.value.totalPeriodLabel, valor: formatoMoneda(totalPagado.value), tono: 'ok' },
    { etiqueta: tx('Pagos', 'Payments'), valor: pagosFiltrados.value.length },
    { etiqueta: tx('Último pago', 'Last payment'), valor: ultimo ? formatFecha(ultimo.fecha) : '—' },
  ];
});
/** Los pagos de la página, agrupados por mes. */
const porMes = computed(() => {
  const grupos = new Map();
  for (const p of pagosPagina.value) {
    const mes = p.fecha ? primeraMayuscula(new Date(`${p.fecha}T12:00:00`).toLocaleDateString(localeActual.value, { month: 'long', year: 'numeric' })) : '—';
    if (!grupos.has(mes)) grupos.set(mes, { mes, pagos: [], total: 0 });
    const g = grupos.get(mes);
    g.pagos.push(p);
    if (p.estado === 'pagado') g.total += p.monto;
  }
  return [...grupos.values()];
});
const ICO = { card: 'M3 6h18v12H3zM3 10h18', transfer: 'M4 8h15M15.500 4.500 19 8l-3.500 3.500M20 16H5M8.500 12.500 5 16l3.500 3.500', cash: 'M3 7h18v10H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z' };

const abrirRecibo = (pago) => {
  if (pago.estado !== 'pagado') return;
  pagoSeleccionado.value = pago;
  modalReciboVisible.value = true;
};

const cerrarModal = () => {
  modalReciboVisible.value = false;
  pagoSeleccionado.value = null;
};

const handleNotification = ({ message, type }) => {
  toastRef.value?.notify(message, type);
};
</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <FfEncabezado id="tutorial-history-header" icono="historial" :titulo="t.pageTitlePrefix" :acento="t.pageTitleHighlight" :detalle="t.pageSubtitle">
      <FfButton variante="secundario" :to="{ path: '/Member/membership' }"><template #icono><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3zM3 10h18" /></svg></template><span>{{ t.portalBtn }}</span></FfButton>
    </FfEncabezado>

    <template v-if="cargando && !pagos.length"><div class="mp-hueso" role="status" :aria-label="t.loading"></div><div class="mp-hueso"></div></template>
    <div v-else-if="errorApi && !pagos.length" class="mp-vacio" role="alert"><span>{{ errorApi }}</span><FfButton variante="secundario" @click="cargarPagos">{{ t.retryBtn }}</FfButton></div>
    <div v-else-if="!pagos.length" class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3zM3 10h18" /></svg><span>{{ tx('Aún no hay pagos registrados.', 'No payments recorded yet.') }}</span></div>

    <template v-else>
      <FfResumen id="tutorial-total-period" :datos="cifras" />

      <div id="tutorial-history-filters" class="mp-barra">
        <FfField v-model="filtro" class="mp-busca" type="search" :placeholder="t.searchPlaceholder" :aria-label="t.searchPlaceholder" />
        <FfSelector v-model="rangoTiempo" :etiqueta="t.colDate" :opciones="[{ valor: 'todos', texto: t.timeAll }, { valor: '3m', texto: t.time3m }, { valor: '6m', texto: t.time6m }, { valor: '12m', texto: t.time12m }]" />
        <FfSelector v-if="metodos.length > 1" v-model="metodoFiltro" :etiqueta="t.colMethod" :opciones="[{ valor: 'todos', texto: t.methodAll }, ...metodos.map((x) => ({ valor: x, texto: metodoLabel(x) }))]" />
        <div v-if="hayClases" class="mp-chips" role="radiogroup" :aria-label="t.colConcept">
          <button v-for="o in [['todos', t.typeAll], ['membresia', t.typeMembership], ['clase', t.typeClass]]" :key="o[0]" type="button" role="radio" class="mp-chip" :aria-checked="tipoFiltro === o[0]" @click="tipoFiltro = o[0]">{{ o[1] }}</button>
        </div>
      </div>

      <section id="tutorial-payments-table" class="mp-panel">
        <p v-if="!pagosFiltrados.length" class="mp-vacio">{{ t.emptyState }}</p>
        <template v-else>
          <div v-for="g in porMes" :key="g.mes" class="hp-mes">
            <h2>{{ g.mes }}<span>{{ formatoMoneda(g.total) }}</span></h2>
            <ul class="mp-filas">
              <li v-for="pago in g.pagos" :key="`${pago.origen}-${pago.id}`" class="hp-pago">
                <span class="hp-ico" aria-hidden="true"><svg class="mp-ico" viewBox="0 0 24 24"><path :d="ICO[metodoIcono(pago.metodo)]" /></svg></span>
                <div class="hp-que"><strong>{{ conceptoLabel(pago.concepto) }}</strong><small>{{ [pago.plan, formatFecha(pago.fecha), metodoLabel(pago.metodo)].filter(Boolean).join(' · ') }}</small></div>
                <span class="hp-folio" :title="`${t.folioFull}: ${pago.folio}`">{{ folioCorto(pago.folio) }}</span>
                <div class="hp-monto"><b>{{ formatoMoneda(pago.monto) }}</b><small :class="pago.estado">{{ pago.estado === 'pagado' ? t.statusPaid : t.statusPending }}</small></div>
                <button v-if="pago.estado === 'pagado'" class="mp-redondo" type="button" :aria-label="`${t.downloadReceiptTitle}: ${formatFecha(pago.fecha)}`" @click="abrirRecibo(pago)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg></button>
                <span v-else class="hp-hueco"></span>
              </li>
            </ul>
          </div>
          <AppPagination v-if="pagosFiltrados.length > 10" v-model:page="pagPage" v-model:page-size="pagPageSize" :total="pagosFiltrados.length" :lang="currentLang" />
        </template>
      </section>
    </template>

    <PaymentReceiptModal :visible="modalReciboVisible" :pago="pagoSeleccionado" :gimnasio="gimnasio" :locale="localeActual" @close="cerrarModal" @notify="handleNotification" />
  </div>
</template>

<style scoped>
.hp-mes h2 { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 0 0 4px; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.2rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.hp-mes h2::first-letter { text-transform: uppercase; }
.hp-mes h2 span { color: var(--ui-muted); font-family: var(--ff-font-body); font-size: 0.92rem; font-weight: 500; font-variant-numeric: tabular-nums; }
.hp-mes + .hp-mes { margin-top: 10px; }
.hp-ico { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 14px; background: color-mix(in srgb, var(--ui-accent) 16%, transparent); color: var(--ui-accent); }
.hp-que { flex: 1; min-width: 0; }
.hp-que strong { display: block; color: var(--ui-title); font-weight: 600; overflow-wrap: anywhere; }
.hp-que small { color: var(--ui-muted); font-size: 0.88rem; line-height: 1.4; }
.hp-folio { flex: none; color: var(--ui-muted); font-size: 0.88rem; font-variant-numeric: tabular-nums; }
.hp-monto { flex: none; min-width: 104px; text-align: right; }
.hp-monto b { display: block; color: var(--ui-title); font-weight: 600; font-variant-numeric: tabular-nums; }
.hp-monto small { color: var(--ui-warning); font-size: 0.86rem; }
.hp-monto .pagado { color: var(--ui-success); }
.hp-hueco { width: 46px; flex: none; }
@media (max-width: 760px) {
  .hp-pago { gap: 10px !important; }
  .hp-folio, .hp-ico, .hp-hueco { display: none; }
  .hp-monto { min-width: 0; }
}
</style>
