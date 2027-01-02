<script setup>
import { PAGO_EN_LINEA } from '@/config/funciones';
import { hoyActual, monedaActual, regionActual, simboloMoneda } from '@/utils/region';
import { tx } from '@/composables/useUiLang';
import { operacionIdempotente } from '@/utils/apiCliente';
import { ref, computed, watch, onMounted, onUnmounted, nextTick, defineAsyncComponent } from 'vue';
import { errorDeRespuesta, textoSeguro } from '@/utils/erroresApi';
import { useRoute, useRouter } from 'vue-router';
import Promo from './Promos.vue';
import ReciboPago from './ReciboPago.vue';
import PagoClienteCard from './PagoClienteCard.vue';
import PagoSocioExtras from './PagoSocioExtras.vue';
import IdentificarBotones from './IdentificarBotones.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import PagoStripeBox from './PagoStripeBox.vue';
import PagoTarifaModal from './PagoTarifaModal.vue';
import { usePagoTexto } from './usePagoTexto.js';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';

const CredencialDialogo = defineAsyncComponent(() => import('@/components/credenciales/CredencialDialogo.vue'));
const BiometriaSocioPanel = defineAsyncComponent(() => import('@/components/biometria/BiometriaSocioPanel.vue'));

// Clave X-Idempotency-Key: un doble clic o reintento no cobra dos veces (utils/apiCliente).
const opPago = operacionIdempotente();
const opTarifa = operacionIdempotente();
const opStripe = operacionIdempotente();

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};

const route = useRoute();
const router = useRouter();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
// Solo el dueño (GYM_ACCOUNT) vincula la cuenta Stripe; el personal solo cobra con ella.
const esPropietario = computed(() => roleKey.value === 'GYM_ACCOUNT');

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

// t, txt, formatoMoneda y etiquetaAlcance: compartidos con las piezas del cobro (usePagoTexto.js).
const { t, txt, formatoMoneda, fechaCorta, etiquetaAlcance } = usePagoTexto(currentLang);
const localStrings = {
  es: { confirmBeforeDownload: 'Primero confirma el pago para generar el recibo.', receiptReadyToast: 'Recibo generado. Descárgalo en PNG o PDF.' },
  en: { confirmBeforeDownload: 'Confirm the payment first to generate the receipt.', receiptReadyToast: 'Receipt ready. Download it as PNG or PDF.' }
};
const lt = key => localStrings[currentLang.value]?.[key] || localStrings.es[key] || key;
const handleLangChange = e => {
  const nuevo = e?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};

const activeModal = ref(null);
const toastRef = ref(null);
const reciboRef = ref(null);
const montoRecibir = ref(null);
const tipoPago = ref('');
const folioReferencia = ref('');
const ofertaSeleccionada = ref(null);
// Cambio de tarifa/mensualidad (tarifas registradas de la sucursal). Se aplica al confirmar el pago.
const tarifaNueva = ref(null);
const tarifasDisponibles = ref([]);
const cargandoTarifas = ref(false);
const cambioPreview = ref(null);
const cargandoPreview = ref(false);
const nuevaOperacionId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `ff${Date.now()}_${Math.random().toString(36).slice(2)}`);
const operacionId = ref(nuevaOperacionId());
const ultimoPago = ref(null);
const reciboVisible = ref(false);
const loading = ref(true);
const saving = ref(false);
const errorCarga = ref('');
const stripeCuenta = ref(null);
const stripeQR = ref(null);
const stripeEstado = ref('');
const stripeLoading = ref(false);
let stripeTimer = null;
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

/* =========================================================
   SESIÓN / API
========================================================= */
const getToken = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const v = storage.getItem(key);
      if (v) return v.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const v = JSON.parse(storage.getItem(key) || 'null');
        const token = v?.token || v?.access_token || v?.accessToken;
        if (token) return token;
      } catch { /* valor no JSON */ }
    }
  }
  return '';
};

const obtenerSedeId = () => {
  const queryId = Number(route.query.sede_id);
  if (Number.isInteger(queryId) && queryId > 0) return queryId;
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id']) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      let v = raw;
      try {
        const parsed = JSON.parse(raw);
        v = typeof parsed === 'object' ? (parsed?.ID_Sede ?? parsed?.sede_id ?? parsed?.id ?? parsed?.value) : parsed;
      } catch { /* valor simple */ }
      const id = Number(v);
      if (Number.isInteger(id) && id > 0) return id;
    }
  }
  return null;
};

const apiRequest = async (path, options = {}) => {
  const token = getToken();
  if (!token) throw new Error('No se encontró el token de sesión.');
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) }
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Comprueba la conexión.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorDeRespuesta(body, response.status).mensaje);
  return body;
};

/* =========================================================
   CLIENTE / INSCRIPCIÓN
========================================================= */
const cliente = ref({ nombre: '', apellido: '', id: '', foto: '', estado: 'Pendiente' });
const clienteActual = computed(() => [cliente.value.nombre, cliente.value.apellido].filter(Boolean).join(' '));
const inscripcion = ref(null);
const fechaSolo = v => String(v || '').slice(0, 10);
const fechaProximoCorte = computed(() => fechaSolo(inscripcion.value?.Fecha_Vencimiento) || '—');
/* Mismo mapeo semántico que la tabla de clientes/pagos: verde activo, ámbar por vencer/pendiente, rojo inactivo/vencido. */
const recordando = ref(false);
const recordarPago = async () => {
  if (recordando.value || !inscripcion.value) return;
  recordando.value = true;
  try {
    const r = await apiRequest(`/api/gym/clientes/${inscripcion.value.ID_Inscripto}/recordar-pago`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sede_id: obtenerSedeId() })
    });
    toastRef.value?.notify(r?.message || txt('Recordatorio enviado.', 'Reminder sent.'), r?.ok ? 'success' : 'warning');
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    recordando.value = false;
  }
};

/* =========================================================
   PROMOCIÓN SELECCIONADA (normalizada)
========================================================= */
const periodoOferta = computed(() => String(ofertaSeleccionada.value?.periodo || tarifaNueva.value?.Periodo || inscripcion.value?.Periodo || 'Mensual').trim().toLowerCase());
const mesesTarifa = computed(() => Math.max(1, Math.floor(Number(tarifaNueva.value?.Cantidad_Meses ?? inscripcion.value?.Cantidad_Meses) || 1)));
const esVisita = computed(() => periodoOferta.value === 'diario');
const precioUnidad = computed(() => {
  const n = Number(tarifaNueva.value ? tarifaNueva.value.Precio : inscripcion.value?.Precio);
  return Number.isFinite(n) && n > 0 ? n : 0;
});
const cantidadRecibida = computed(() => {
  const n = Number(montoRecibir.value);
  return montoRecibir.value !== null && montoRecibir.value !== '' && Number.isFinite(n) && n > 0 ? n : 0;
});
/* ---------------------------------------------------------
   Simulación exacta de AplicadorPagoGym (backend):
   1) el pago + saldo a favor cubre primero los cobros pendientes (membresía y luego recargo de cada cobro);
   2) con lo que sobra se pagan periodos completos nuevos; sus fechas de corte vienen del backend
      (`proyeccion.cortes`), calculadas con la misma regla que se guarda al confirmar.
--------------------------------------------------------- */
const aCentavos = n => Math.round((Number(n) || 0) * 100);
const cobrosPendientes = computed(() => (Array.isArray(inscripcion.value?.cobros) ? inscripcion.value.cobros : [])
  .filter(c => aCentavos(c.Pendiente) > 0));
const totalPendiente = computed(() => cobrosPendientes.value.reduce((s, c) => s + aCentavos(c.Pendiente), 0) / 100);
const saldoAFavor = computed(() => Math.max(0, Number(inscripcion.value?.saldo_a_favor) || 0));
const proyeccion = computed(() => (tarifaNueva.value ? cambioPreview.value?.proyeccion : null) || inscripcion.value?.proyeccion || null);
const simulacion = computed(() => {
  let disponible = aCentavos(cantidadRecibida.value) + aCentavos(saldoAFavor.value);
  let recargo = 0;
  let cubiertos = 0;
  let pendienteRestante = 0;
  for (const c of cobrosPendientes.value) {
    const pendiente = aCentavos(c.Pendiente);
    const base = Math.max(0, aCentavos(c.Monto_Original) - aCentavos(c.Descuento));
    const previo = aCentavos(c.Pagado);
    const aplicar = Math.min(disponible, pendiente);
    recargo += Math.min(aCentavos(c.Recargo), Math.max(0, previo + aplicar - base) - Math.max(0, previo - base));
    disponible -= aplicar;
    if (aplicar === pendiente) { if (aCentavos(c.Monto_Original) > 0) cubiertos++; } else pendienteRestante += pendiente - aplicar;
  }
  const precio = aCentavos(precioUnidad.value);
  const nuevos = pendienteRestante === 0 && precio > 0 ? Math.min(120, Math.floor(disponible / precio)) : 0;
  return { recargo: recargo / 100, cubiertos, pendienteRestante: pendienteRestante / 100, nuevos, todosCubiertos: pendienteRestante === 0 };
});
const unidadesPagadas = computed(() => {
  if (ofertaSeleccionada.value || !precioUnidad.value) return 0;
  return simulacion.value.todosCubiertos ? simulacion.value.cubiertos + simulacion.value.nuevos : 0;
});
const mesesPagados = computed(() => ofertaSeleccionada.value
  ? Math.max(1, Math.floor(Number(ofertaSeleccionada.value.meses) || 1))
  : unidadesPagadas.value * mesesTarifa.value);

const sumarMeses = (fecha, meses) => {
  const dia = fecha.getDate();
  fecha.setDate(1);
  fecha.setMonth(fecha.getMonth() + meses);
  const ultimoDia = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate();
  fecha.setDate(Math.min(dia, ultimoDia));
};

/* Promociones: se conservan las reglas propias de la promoción (duración desde hoy o desde el corte vigente). */
const fechaCortePromocion = () => {
  const original = fechaSolo(inscripcion.value?.Fecha_Vencimiento);
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(original) ? new Date(`${original}T12:00:00`) : new Date(`${hoyActual()}T12:00:00`);
  if (Number.isNaN(fecha.getTime())) return '—';
  const hoy = new Date(`${hoyActual()}T12:00:00`);
  if (fecha.getTime() < hoy.getTime()) { fecha.setFullYear(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()); }
  switch (periodoOferta.value) {
    case 'diario': fecha.setDate(fecha.getDate() + 1); break;
    case 'semanal': fecha.setDate(fecha.getDate() + 7); break;
    case 'quincenal': fecha.setDate(fecha.getDate() + 15); break;
    default: sumarMeses(fecha, mesesPagados.value);
  }
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
};

const fechaNuevoCorte = computed(() => {
  const actual = fechaSolo(inscripcion.value?.Fecha_Vencimiento) || '—';
  if (ofertaSeleccionada.value) return fechaCortePromocion();
  const sim = simulacion.value;
  if (!sim.todosCubiertos) return actual; // abono parcial: el corte no se mueve
  if (sim.nuevos > 0) return proyeccion.value?.cortes?.[sim.nuevos - 1] || actual;
  if (sim.cubiertos > 0) return fechaSolo(proyeccion.value?.corte_tras_pendientes) || actual;
  return actual;
});
const cortesQuincena = computed(() => (proyeccion.value?.cortes_quincena || []).map((d) => (d === 31 ? txt('último día', 'last day') : d)).join(txt(' y ', ' and ')));
const origenCorte = computed(() => (cortesQuincena.value ? txt(`Cortes de cada quincena: ${cortesQuincena.value}`, `Fortnightly cutoffs: ${cortesQuincena.value}`) : origenCorteFijo.value));
const origenCorteFijo = computed(() => (proyeccion.value?.origen === 'corte' && proyeccion.value?.dia_corte
  ? txt(`Fecha de corte fija: día ${proyeccion.value.dia_corte}`, `Fixed billing day: ${proyeccion.value.dia_corte}`)
  : txt('Duración del plan desde la fecha de pago', 'Plan length from payment date')));
/* Primer cobro de inscripción (p. ej. registro público): no hay un corte previo que avanzar,
   así que se muestra el estado actual y la vigencia inicial en lugar de "Próximo corte → Nuevo corte". */
const esPrimerPago = computed(() => inscripcion.value?.es_primer_pago === true);
const subtituloPrimerCorte = computed(() => {
  if (!ofertaSeleccionada.value && !simulacion.value.todosCubiertos) {
    return txt('Abono parcial: la membresía aún no se activa', 'Partial payment: membership is not activated yet');
  }
  if (ofertaSeleccionada.value) return txt('Activa membresía', 'Activates membership');
  if (cortesQuincena.value) return txt(`Activa membresía · Cortes: ${cortesQuincena.value}`, `Activates membership · Cutoffs: ${cortesQuincena.value}`);
  return proyeccion.value?.origen === 'corte' && proyeccion.value?.dia_corte
    ? txt(`Activa membresía · Corte fijo: día ${proyeccion.value.dia_corte}`, `Activates membership · Fixed billing day: ${proyeccion.value.dia_corte}`)
    : txt('Activa membresía · Duración del plan desde la fecha de pago', 'Activates membership · Plan length from payment date');
});

/* =========================================================
   FOLIO
========================================================= */
/* Métodos: Efectivo y Cobro en línea (Stripe, valor 'Tarjeta') generan folio solos; Transferencia y la
   terminal física ('Tarjeta terminal') piden el folio/autorización del comprobante. */
const requiereFolio = computed(() => tipoPago.value === 'Transferencia' || tipoPago.value === 'Tarjeta terminal');
watch(tipoPago, () => { if (!requiereFolio.value) folioReferencia.value = ''; });
const folioAutomatico = computed(() => tipoPago.value === 'Efectivo' || tipoPago.value === 'Tarjeta');
const folioPlaceholder = computed(() => {
  if (tipoPago.value === 'Efectivo') return txt('Se asigna al confirmar el pago', 'Assigned when you confirm');
  if (tipoPago.value === 'Tarjeta') return txt('Lo asigna Stripe al cobrar', 'Assigned by Stripe on charge');
  if (tipoPago.value === 'Transferencia') return t('voucherPlaceholder');
  if (tipoPago.value === 'Tarjeta terminal') return txt('No. de autorización del voucher', 'Voucher authorization number');
  return txt('Elige primero un método de pago', 'Choose a payment method first');
});
const folioAyuda = computed(() => ({
  Efectivo: txt('El folio real se genera al confirmar el pago y aparecerá en el recibo. No necesitas capturarlo.', 'The real reference is generated when you confirm the payment and will appear on the receipt. You do not need to enter it.'),
  Tarjeta: txt('El folio se asigna cuando Stripe confirma el cobro y aparecerá en el recibo.', 'The reference is assigned once Stripe confirms the charge and will appear on the receipt.'),
  Transferencia: txt('Captura el folio o número de referencia que aparece en el comprobante de la transferencia.', 'Enter the reference number shown on the transfer receipt.'),
  'Tarjeta terminal': txt('Cobra en la terminal del gimnasio y captura el número de autorización impreso en el voucher.', 'Charge on the gym terminal and enter the authorization number printed on the voucher.')
})[tipoPago.value] || '');
const folioResumen = computed(() => {
  if (requiereFolio.value) return folioReferencia.value.trim() || '—';
  if (folioAutomatico.value) return txt('Al confirmar', 'On confirmation');
  return '—';
});
// Solo si SAHWA ya cobra en línea; al personal, solo si además el gimnasio conectó su cuenta.
const cobraEnLinea = computed(() => PAGO_EN_LINEA && Boolean(stripeCuenta.value) && stripeCuenta.value.configurado !== false && (stripeCuenta.value.conectada !== false || esPropietario.value));
const metodosPago = computed(() => [
  { value: 'Efectivo', label: t('cashOption'), hint: txt('Calcula el cambio', 'Calculates change'), icon: 'cash' },
  { value: 'Tarjeta terminal', label: txt('Tarjeta / Terminal', 'Card / Terminal'), hint: txt('No. de autorización', 'Authorization no.'), icon: 'card' },
  { value: 'Transferencia', label: t('transferOption'), hint: txt('Requiere folio', 'Reference required'), icon: 'transfer' },
  ...(cobraEnLinea.value ? [{ value: 'Tarjeta', label: txt('Cobro en línea', 'Online payment'), hint: txt('QR / enlace de Stripe', 'Stripe QR / link'), icon: 'online' }] : [])
]);

/* =========================================================
   MONTOS
========================================================= */
const reciboLocale = computed(() => regionActual());
const montoMostrado = computed(() => formatoMoneda(montoRecibir.value));
/* Total a cobrar: si hay cobros pendientes es su saldo real (membresía + recargo); si no, el precio del plan. */
const recargosPendientes = computed(() => (ofertaSeleccionada.value ? 0 : Number(inscripcion.value?.recargos_pendientes) || 0));
const membresiaPorCobrar = computed(() => (totalPendiente.value > 0
  ? Math.max(0, Math.round((totalPendiente.value - recargosPendientes.value) * 100) / 100)
  : precioUnidad.value));
const totalSugerido = computed(() => (totalPendiente.value > 0 ? totalPendiente.value : precioUnidad.value));
const totalAPagar = computed(() => ofertaSeleccionada.value
  ? (Number(ofertaSeleccionada.value.precio) || 0)
  : Math.round((membresiaPorCobrar.value + recargosPendientes.value) * 100) / 100);
/* Desglose del monto que se va a recibir (mismo reparto que el recibo del backend). */
const recargoEnPago = computed(() => (ofertaSeleccionada.value ? 0 : simulacion.value.recargo));
const membresiaEnPago = computed(() => Math.max(0, Math.round((cantidadRecibida.value - recargoEnPago.value) * 100) / 100));
const faltanteTotal = computed(() => (ofertaSeleccionada.value ? 0
  : Math.max(0, Math.round((totalAPagar.value - cantidadRecibida.value - saldoAFavor.value) * 100) / 100)));
const totalMostrado = computed(() => formatoMoneda(totalAPagar.value));
const planActual = computed(() => ofertaSeleccionada.value?.nombre || tarifaNueva.value?.Nombre_Paquete || inscripcion.value?.Nombre_Paquete || t('monthlyOption'));
const planAnterior = computed(() => inscripcion.value?.Nombre_Paquete || '');
/* Membresía multi-sede: mensualidad y recargos son un solo cobro global para todas sus sedes activas. */
const sedesMembresia = computed(() => Array.isArray(inscripcion.value?.sedes_membresia) ? inscripcion.value.sedes_membresia : []);
const cobroGlobal = computed(() => sedesMembresia.value.length > 1);
const nombresSedes = lista => (Array.isArray(lista) ? lista : []).map(x => x.sede).filter(Boolean).join(', ');
const duracionPlan = computed(() => {
  const periodo = periodoOferta.value;
  const ciclos = ofertaSeleccionada.value ? 1 : unidadesPagadas.value;
  if (ciclos === 0) return cantidadRecibida.value > 0 ? txt('abono parcial', 'partial payment') : txt('1 periodo', '1 period');
  if (periodo === 'diario') return `${ciclos} ${ciclos === 1 ? txt('día', 'day') : txt('días', 'days')}`;
  if (periodo === 'semanal') return `${ciclos} ${ciclos === 1 ? txt('semana', 'week') : txt('semanas', 'weeks')}`;
  if (periodo === 'quincenal') return `${ciclos} ${ciclos === 1 ? txt('quincena', 'fortnight') : txt('quincenas', 'fortnights')}`;
  const meses = mesesPagados.value;
  return `${meses} ${meses === 1 ? txt('mes', 'month') : txt('meses', 'months')}`;
});
const metodoPagoLabel = computed(() => ({
  Efectivo: txt('Efectivo', 'Cash'),
  Transferencia: txt('Transferencia', 'Transfer'),
  'Tarjeta terminal': txt('Tarjeta (terminal)', 'Card (terminal)'),
  Tarjeta: txt('Cobro en línea (Stripe)', 'Online (Stripe)')
})[tipoPago.value] || txt('Sin seleccionar', 'Not selected'));

/* ---------- Efectivo recibido y cambio (solo en pantalla; al backend va el monto aplicado) ---------- */
const efectivoRecibido = ref(null);
const efectivoRecibidoNum = computed(() => {
  const n = Number(efectivoRecibido.value);
  return efectivoRecibido.value !== null && efectivoRecibido.value !== '' && Number.isFinite(n) && n > 0 ? n : 0;
});
const cambioEfectivo = computed(() => Math.max(0, Math.round((efectivoRecibidoNum.value - cantidadRecibida.value) * 100) / 100));
const faltaEfectivo = computed(() => efectivoRecibidoNum.value > 0 ? Math.max(0, Math.round((cantidadRecibida.value - efectivoRecibidoNum.value) * 100) / 100) : 0);
/* Billetes sugeridos: exacto y los siguientes redondeos por encima del monto. */
const billetesRapidos = computed(() => {
  const m = cantidadRecibida.value;
  if (!(m > 0)) return [];
  const opciones = new Set([m]);
  for (const paso of [50, 100, 200, 500, 1000]) opciones.add(Math.ceil(m / paso) * paso);
  return [...opciones].filter(v => v >= m).sort((a, b) => a - b).slice(0, 5);
});
/* Atajos del monto a cobrar. */
const montosRapidos = computed(() => {
  const lista = [];
  if (totalAPagar.value > 0) lista.push({ id: 'total', es: 'Total', en: 'Total', valor: totalAPagar.value });
  if (!ofertaSeleccionada.value && precioUnidad.value > 0 && totalAPagar.value > 0) {
    lista.push({ id: 'mas1', es: '+1 periodo', en: '+1 period', valor: Math.round((totalAPagar.value + precioUnidad.value) * 100) / 100 });
    lista.push({ id: 'mas2', es: '+2 periodos', en: '+2 periods', valor: Math.round((totalAPagar.value + precioUnidad.value * 2) * 100) / 100 });
  }
  return lista;
});
const descuentosPendientes = computed(() => (ofertaSeleccionada.value ? 0 : cobrosPendientes.value.reduce((s, c) => s + (Number(c.Descuento) || 0), 0)));

/* ---------- Identificación rápida, credencial y biometría ---------- */
const verCredencial = ref(false);
const verBiometria = ref(false);
const alIdentificar = async id => {
  if (String(route.params.id) === String(id)) { await cargarCliente(); return; }
  await irAInscripcion(id);
};
const volverAPagos = () => router.push(`/${roleKey.value}/payments`);
const nuevoCobro = () => {
  ultimoPago.value = null;
  efectivoRecibido.value = null;
  confirmando.value = false;
};

/* =========================================================
   PROMOCIÓN GRUPAL
========================================================= */
const personasPromo = computed(() => Math.max(1, Math.floor(Number(ofertaSeleccionada.value?.personas) || 1)));
const requiereGrupo = computed(() => personasPromo.value > 1);
const acompanantes = ref([]);
const busquedaGrupo = ref('');
const groupSearchRef = ref(null);
const groupSectionRef = ref(null);
const resultadosGrupo = ref([]);
const buscandoGrupo = ref(false);
let busquedaTimer = null;
const participantes = computed(() => [
  { inscripcionId: inscripcion.value?.ID_Inscripto, nombre: clienteActual.value, foto: cliente.value.foto, titular: true },
  ...acompanantes.value
]);
const lugaresFaltan = computed(() => Math.max(0, personasPromo.value - participantes.value.length));
const grupoCompleto = computed(() => !requiereGrupo.value || lugaresFaltan.value === 0);
const precioPorPersonaPago = computed(() => totalAPagar.value / personasPromo.value);
const normalizarCliente = c => ({
  inscripcionId: c.ID_Inscripto ?? c.ID_Inscripcion ?? c.id_inscripto,
  clienteId: c.ID_Cliente ?? c.id_cliente,
  nombre: [c.Nombre, c.Apellido_P, c.Apellido_M].filter(Boolean).join(' '),
  foto: c.foto_url || ''
});

/* =========================================================
   BUSCADOR DE CLIENTES
========================================================= */
const searchQuery = ref('');
const searchBoxRef = ref(null);
const showSuggestions = ref(false);
const clientesBusqueda = ref([]);
const loadSearch = async () => {
  const sede = obtenerSedeId();
  if (!sede) { clientesBusqueda.value = []; return; }
  try {
    const data = await apiRequest(`/api/gym/clientes?sede_id=${encodeURIComponent(sede)}`);
    const lista = Array.isArray(data) ? data : data?.data || [];
    clientesBusqueda.value = lista.map(c => ({ ...normalizarCliente(c), correo: c.Correo_Electronico || '', celular: c.Celular || '' }));
  } catch (e) { console.error(e); }
};
const suggestions = computed(() => {
  const q = searchQuery.value.trim().toLocaleLowerCase();
  if (!q) return [];
  return clientesBusqueda.value
    .filter(c => c.inscripcionId && [c.nombre, c.correo, c.celular, c.clienteId, c.inscripcionId]
      .some(v => String(v ?? '').toLocaleLowerCase().includes(q)))
    .slice(0, 8);
});

const irAInscripcion = id => {
  const targetName = roleKey.value === 'GYM_ACCOUNT' ? 'pay' : `${roleKey.value}-pay`;
  return router.push({
    name: targetName,
    params: { ...route.params, id: String(id) },
    query: { ...route.query }
  });
};

const chooseClient = async c => {
  showSuggestions.value = false;
  searchQuery.value = '';
  if (String(route.params.id) === String(c.inscripcionId)) { await cargarCliente(); return; }
  await irAInscripcion(c.inscripcionId);
};
const handleSearch = () => {
  if (suggestions.value.length === 1) chooseClient(suggestions.value[0]);
  else showSuggestions.value = true;
};
const handleDocumentClick = e => {
  if (searchBoxRef.value && !searchBoxRef.value.contains(e.target)) showSuggestions.value = false;
};
const handleBranchChange = () => { clientesBusqueda.value = []; loadSearch(); };

/* =========================================================
   BÚSQUEDA DE ACOMPAÑANTES
========================================================= */
const buscarAcompanantes = () => {
  clearTimeout(busquedaTimer);
  const q = busquedaGrupo.value.trim();
  if (q.length < 2) { resultadosGrupo.value = []; buscandoGrupo.value = false; return; }
  buscandoGrupo.value = true;
  busquedaTimer = setTimeout(async () => {
    try {
      const data = await apiRequest(`/api/gym/clientes?sede_id=${encodeURIComponent(obtenerSedeId())}&buscar=${encodeURIComponent(q)}`);
      const lista = Array.isArray(data) ? data : data?.data || [];
      const usados = new Set(participantes.value.map(p => String(p.inscripcionId)));
      resultadosGrupo.value = lista
        .map(normalizarCliente)
        .filter(c => c.inscripcionId && !usados.has(String(c.inscripcionId)) &&
          [c.nombre, c.inscripcionId, c.clienteId].some(v => String(v ?? '').toLocaleLowerCase().includes(q.toLocaleLowerCase())))
        .slice(0, 6);
    } catch (e) {
      toastRef.value?.notify(textoSeguro(e), 'error');
    } finally {
      buscandoGrupo.value = false;
    }
  }, 300);
};
const agregarAcompanante = c => {
  if (lugaresFaltan.value <= 0) return;
  acompanantes.value.push(c);
  busquedaGrupo.value = '';
  resultadosGrupo.value = [];
};
const quitarAcompanante = id => {
  acompanantes.value = acompanantes.value.filter(a => String(a.inscripcionId) !== String(id));
};
const quitarPromocion = () => {
  ofertaSeleccionada.value = null;
  montoRecibir.value = totalSugerido.value || null;
};

/* =========================================================
   CAMBIO DE TARIFA / MENSUALIDAD
========================================================= */
const abrirTarifas = async () => {
  activeModal.value = 'tarifa';
  const sede = obtenerSedeId();
  if (!sede) return;
  cargandoTarifas.value = true;
  try {
    const data = await apiRequest(`/api/gym/clientes/tarifas?sede_id=${encodeURIComponent(sede)}`);
    tarifasDisponibles.value = (Array.isArray(data) ? data : []).filter(t => Number(t.Precio) > 0);
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    cargandoTarifas.value = false;
  }
};
const quitarCambioTarifa = () => {
  tarifaNueva.value = null;
  cambioPreview.value = null;
  montoRecibir.value = totalSugerido.value || null;
};
const elegirTarifa = async tarifa => {
  activeModal.value = null;
  if (!inscripcion.value) return;
  if (Number(tarifa.ID_Precio) === Number(inscripcion.value.ID_Precio)) { quitarCambioTarifa(); return; }
  ofertaSeleccionada.value = null;
  acompanantes.value = [];
  tarifaNueva.value = tarifa;
  cambioPreview.value = null;
  montoRecibir.value = totalSugerido.value || null;
  cargandoPreview.value = true;
  try {
    cambioPreview.value = await apiRequest(`/api/gym/clientes/${inscripcion.value.ID_Inscripto}/cambio-tarifa?sede_id=${encodeURIComponent(obtenerSedeId())}&id_precio=${encodeURIComponent(tarifa.ID_Precio)}`);
    toastRef.value?.notify(txt(`Tarifa seleccionada: ${tarifa.Nombre_Paquete}. Se aplicará al confirmar el pago.`, `Rate selected: ${tarifa.Nombre_Paquete}. It is applied when you confirm the payment.`), 'success');
  } catch (e) {
    quitarCambioTarifa();
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    cargandoPreview.value = false;
  }
};
watch(ofertaSeleccionada, () => {
  acompanantes.value = acompanantes.value.slice(0, Math.max(0, personasPromo.value - 1));
  busquedaGrupo.value = '';
  resultadosGrupo.value = [];
  operacionId.value = nuevaOperacionId();
});

/* =========================================================
   VALIDACIÓN DEL BOTÓN
========================================================= */
const isButtonDisabled = computed(() =>
  loading.value || saving.value || stripeLoading.value || cargandoPreview.value || !!stripeQR.value || !inscripcion.value ||
  !Number.isFinite(Number(montoRecibir.value)) || Number(montoRecibir.value) <= 0 || !tipoPago.value ||
  (tipoPago.value === 'Tarjeta' && !stripeCuenta.value?.charges_enabled) ||
  (requiereFolio.value && !folioReferencia.value.trim()) ||
  (ofertaSeleccionada.value && Math.round(Number(montoRecibir.value) * 100) !== Math.round(totalAPagar.value * 100)) ||
  !grupoCompleto.value
);
/* Pasos resueltos: marcan su número con una palomita. */
const montoListo = computed(() => cantidadRecibida.value > 0 && grupoCompleto.value &&
  (!ofertaSeleccionada.value || Math.round(cantidadRecibida.value * 100) === Math.round(totalAPagar.value * 100)));
const metodoListo = computed(() => !!tipoPago.value && (!requiereFolio.value || !!folioReferencia.value.trim()) &&
  (tipoPago.value !== 'Tarjeta' || !!stripeCuenta.value?.charges_enabled));
const motivoBloqueo = computed(() => {
  if (loading.value || !inscripcion.value) return '';
  if (!grupoCompleto.value) return txt(`Faltan ${lugaresFaltan.value} persona(s) por agregar a la promoción.`, `${lugaresFaltan.value} more person(s) to add to the promotion.`);
  if (!tipoPago.value) return txt('Elige un método de pago.', 'Choose a payment method.');
  if (tipoPago.value === 'Transferencia' && !folioReferencia.value.trim()) return txt('Captura el folio de la transferencia.', 'Enter the transfer reference.');
  if (tipoPago.value === 'Tarjeta terminal' && !folioReferencia.value.trim()) return txt('Captura el número de autorización de la terminal.', 'Enter the terminal authorization number.');
  if (tipoPago.value === 'Tarjeta' && !stripeCuenta.value?.charges_enabled) return txt('Habilita la cuenta Stripe del gimnasio.', 'Enable the gym Stripe account.');
  if (ofertaSeleccionada.value && Math.round(Number(montoRecibir.value) * 100) !== Math.round(totalAPagar.value * 100)) return txt('La promoción se cobra completa en una sola operación.', 'The promotion must be paid in full in one transaction.');
  if (!(Number(montoRecibir.value) > 0)) return txt('Ingresa un monto mayor a $0.', 'Enter an amount greater than $0.');
  return '';
});

/* =========================================================
   CARGA DEL CLIENTE
========================================================= */
const cargarCliente = async () => {
  loading.value = true;
  errorCarga.value = '';
  inscripcion.value = null;
  try {
    const id = Number(route.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error('ID de inscripción inválido.');
    const sede = obtenerSedeId();
    if (!sede) throw new Error('Selecciona una sucursal para consultar al cliente.');
    const found = await apiRequest(`/api/gym/clientes/${id}/pagos?sede_id=${encodeURIComponent(sede)}`);
    if (!found) throw new Error('No se encontró la inscripción en esta sucursal.');
    inscripcion.value = found;
    cliente.value = {
      nombre: found.Nombre || '',
      apellido: [found.Apellido_P, found.Apellido_M].filter(Boolean).join(' '),
      id: found.ID_Cliente != null ? String(found.ID_Cliente) : '',
      foto: found.foto_url || '',
      estado: found.Estatus || 'Pendiente'
    };
    if (!stripeQR.value) montoRecibir.value = totalSugerido.value || null;
  } catch (e) {
    errorCarga.value = textoSeguro(e, 'No se pudo cargar el cliente.');
    toastRef.value?.notify(errorCarga.value, 'error');
  } finally {
    loading.value = false;
  }
};

const handleSelectOferta = async oferta => {
  const normalizada = {
    ...oferta,
    id_precio: oferta.id_precio ?? oferta.ID_Precio ?? oferta.id ?? null,
    nombre: oferta.nombre ?? oferta.Nombre_Paquete,
    precio: Number(oferta.precio ?? oferta.Precio),
    meses: Number(oferta.meses ?? oferta.Cantidad_Meses) || 1,
    personas: Math.max(1, Number(oferta.personas ?? oferta.Cantidad_Personas) || 1),
    periodo: oferta.periodo ?? oferta.Periodo ?? 'Promocion'
  };
  acompanantes.value = [];
  tarifaNueva.value = null;
  cambioPreview.value = null;
  ofertaSeleccionada.value = normalizada;
  montoRecibir.value = Number(normalizada.precio) || null;
  activeModal.value = null;
  await nextTick();
  if (normalizada.personas > 1) {
    groupSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    groupSearchRef.value?.focus({ preventScroll: true });
  }
  toastRef.value?.notify(`${t('offerAppliedToast')} ${normalizada.nombre}`, 'success');
};

/* =========================================================
   CONFIRMAR PAGO
========================================================= */
const confirmando = ref(false);
watch([montoRecibir, tipoPago, folioReferencia, ofertaSeleccionada, tarifaNueva], () => { confirmando.value = false; });
const pedirConfirmacion = () => { if (!isButtonDisabled.value) confirmando.value = true; };
const confirmPayment = async () => {
  if (isButtonDisabled.value) return;
  confirmando.value = false;
  if (tipoPago.value === 'Tarjeta') { await crearStripeQR(); return; }
  const cambioEntregado = tipoPago.value === 'Efectivo' ? cambioEfectivo.value : 0;
  const recibidoEfectivo = tipoPago.value === 'Efectivo' ? efectivoRecibidoNum.value : 0;
  saving.value = true;
  try {
    const result = await apiRequest(`/api/gym/clientes/${inscripcion.value.ID_Inscripto}/pagos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...opPago.cabeceras() },
      body: JSON.stringify({
        sede_id: obtenerSedeId(),
        monto: Number(montoRecibir.value),
        metodo_pago: tipoPago.value,
        referencia_pago: requiereFolio.value ? folioReferencia.value.trim() : null,
        id_precio: ofertaSeleccionada.value?.id_precio ?? null,
        cambio_precio_id: !ofertaSeleccionada.value && tarifaNueva.value ? tarifaNueva.value.ID_Precio : null,
        participantes: participantes.value.map(p => p.inscripcionId),
        personas: personasPromo.value,
        operacion_id: operacionId.value
      })
    });
    opPago.renovar(); // cobro hecho: la siguiente operación usa otra clave
    const pagoGuardado = {
      folio: result.folio || result.Folio_Referencia,
      fecha: fechaSolo(result.fecha || hoyActual()),
      cliente: clienteActual.value,
      metodo: tipoPago.value,
      monto: Number(result.monto ?? montoRecibir.value),
      membresia: Number(result.recibo?.membresia ?? result.desglose?.membresia ?? result.monto ?? montoRecibir.value),
      recargo: Number(result.recibo?.recargo ?? result.desglose?.recargo ?? 0),
      concepto: ofertaSeleccionada.value ? 'membership' : (Number(result.recibo?.recargo ?? result.desglose?.recargo) > 0 ? 'monthlySurcharge' : 'monthly'),
      plan: result.plan || planActual.value,
      participantes: Array.isArray(result.participantes) ? result.participantes.map(p => p.nombre) : participantes.value.map(p => p.nombre),
      gimnasio: result.gimnasio,
      recibido: recibidoEfectivo,
      cambio: cambioEntregado,
      nuevoCorte: fechaSolo(result.fecha_vencimiento || result.recibo?.fecha_vencimiento) || ''
    };
    efectivoRecibido.value = null;
    toastRef.value?.notify(t('paymentConfirmedToast'), 'success');
    if (result.cambio_tarifa) toastRef.value?.notify(txt(`Membresía cambiada a ${result.cambio_tarifa.tarifa_nueva?.nombre || planActual.value}.`, `Membership changed to ${result.cambio_tarifa.tarifa_nueva?.nombre || planActual.value}.`), 'success');
    tarifaNueva.value = null;
    cambioPreview.value = null;
    await cargarCliente();
    ultimoPago.value = pagoGuardado;
    acompanantes.value = [];
    ofertaSeleccionada.value = null;
    operacionId.value = nuevaOperacionId();
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e, 'No se pudo registrar el pago.'), 'error');
  } finally {
    saving.value = false;
  }
};

/* =========================================================
   STRIPE
========================================================= */
const consultarStripeCuenta = async (silent = true) => {
  try {
    stripeCuenta.value = await apiRequest('/api/gym/stripe/cuenta');
    return stripeCuenta.value;
  } catch (e) {
    stripeCuenta.value = null;
    if (!silent) toastRef.value?.notify(textoSeguro(e), 'error');
    return null;
  }
};
const conectarStripe = async () => {
  if (!esPropietario.value || stripeLoading.value) return;
  const tab = window.open('about:blank', '_blank');
  stripeLoading.value = true;
  try {
    const data = await apiRequest('/api/gym/stripe/conectar', { method: 'POST' });
    if (!data?.url || !/^https:\/\/([a-z0-9-]+\.)*stripe\.com\//i.test(data.url)) throw new Error('Stripe no devolvió un enlace seguro de conexión.');
    if (tab) { tab.opener = null; tab.location.replace(data.url); } else window.location.assign(data.url);
    toastRef.value?.notify(txt('Completa la conexión en Stripe y luego actualiza el estado.', 'Finish setup in Stripe and refresh account status.'), 'success');
  } catch (e) {
    if (tab && !tab.closed) tab.close();
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    stripeLoading.value = false;
  }
};
const detenerStripe = () => { if (stripeTimer) { clearInterval(stripeTimer); stripeTimer = null; } };
const crearStripeQR = async () => {
  if (stripeQR.value || stripeLoading.value) return;
  if (!stripeCuenta.value?.charges_enabled) {
    toastRef.value?.notify(txt('Primero conecta y habilita la cuenta Stripe del gimnasio.', 'Connect and enable the gym Stripe account first.'), 'error');
    return;
  }
  stripeLoading.value = true;
  try {
    if (tarifaNueva.value && !ofertaSeleccionada.value) {
      // El cobro con tarjeta usa la tarifa vigente: primero se aplica el cambio de membresía.
      const monto = montoRecibir.value;
      await apiRequest(`/api/gym/clientes/${inscripcion.value.ID_Inscripto}/cambio-tarifa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...opTarifa.cabeceras() },
        body: JSON.stringify({ sede_id: obtenerSedeId(), id_precio: tarifaNueva.value.ID_Precio })
      });
      opTarifa.renovar(); // cobro hecho: la siguiente operación usa otra clave
      tarifaNueva.value = null;
      cambioPreview.value = null;
      await cargarCliente();
      montoRecibir.value = monto;
      toastRef.value?.notify(txt('Membresía actualizada. Generando el QR de cobro…', 'Membership updated. Generating the payment QR…'), 'success');
    }
    const data = await apiRequest(`/api/gym/clientes/${inscripcion.value.ID_Inscripto}/stripe/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...opStripe.cabeceras() },
      body: JSON.stringify({
        sede_id: obtenerSedeId(),
        monto: Number(montoRecibir.value),
        id_precio: ofertaSeleccionada.value?.id_precio ?? null,
        participantes: participantes.value.map(p => p.inscripcionId),
        personas: personasPromo.value,
        operacion_id: operacionId.value
      })
    });
    opStripe.renovar(); // cobro hecho: la siguiente operación usa otra clave
    if (!data?.session_id || !data?.qr_data_url || !data?.checkout_url) throw new Error('Stripe no devolvió todos los datos del cobro.');
    ultimoPago.value = null;
    stripeQR.value = {
      ...data,
      monto: Number(montoRecibir.value),
      recargo: recargoEnPago.value,
      inscripcionId: inscripcion.value.ID_Inscripto,
      sedeId: obtenerSedeId(),
      participantes: participantes.value.map(p => p.nombre)
    };
    stripeEstado.value = 'Pendiente';
    detenerStripe();
    stripeTimer = setInterval(() => { if (!document.hidden) void consultarEstadoStripe(true); }, 5000);
    toastRef.value?.notify(txt('QR generado. Esperando la confirmación de Stripe.', 'QR generated. Waiting for Stripe confirmation.'), 'success');
  } catch (e) {
    toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    stripeLoading.value = false;
  }
};
let consultandoEstado = false;
const consultarEstadoStripe = async (silent = false) => {
  if (!stripeQR.value || consultandoEstado) return;
  consultandoEstado = true;
  try {
    const qr = stripeQR.value;
    const data = await apiRequest(`/api/gym/stripe/checkout/${encodeURIComponent(qr.session_id)}/estado`);
    if (stripeQR.value?.session_id !== qr.session_id) return;
    stripeEstado.value = data.estado || 'Pendiente';
    if (data.estado === 'Pagado') {
      const pagoData = await apiRequest(`/api/gym/clientes/${qr.inscripcionId}/pagos?sede_id=${encodeURIComponent(qr.sedeId)}`);
      const pago = (Array.isArray(pagoData.pagos) ? pagoData.pagos : []).find(p => String(p.ID_Pago) === String(data.ID_Pago));
      const folio = pago?.Folio_Referencia || pago?.folio || data.folio || data.Folio_Referencia;
      if (!folio) { stripeEstado.value = 'Pagado · esperando folio'; return; }
      detenerStripe();
      ultimoPago.value = {
        folio,
        fecha: fechaSolo(pago?.Fecha_Pagada || data.fecha || hoyActual()),
        cliente: clienteActual.value,
        metodo: 'Stripe',
        monto: Number(pago?.Cantidad_Pagada ?? pago?.Monto ?? qr.monto),
        membresia: Math.max(0, Number(pago?.Cantidad_Pagada ?? pago?.Monto ?? qr.monto) - (Number(qr.recargo) || 0)),
        recargo: Number(qr.recargo) || 0,
        concepto: ofertaSeleccionada.value ? 'membership' : (Number(qr.recargo) > 0 ? 'monthlySurcharge' : 'monthly'),
        plan: planActual.value,
        participantes: Array.isArray(data.participantes) && data.participantes.length ? data.participantes : qr.participantes,
        gimnasio: pagoData.gimnasio
      };
      stripeQR.value = null;
      inscripcion.value = pagoData;
      cliente.value.estado = pagoData.Estatus || cliente.value.estado;
      acompanantes.value = [];
      ofertaSeleccionada.value = null;
      operacionId.value = nuevaOperacionId();
      toastRef.value?.notify(data.por_revisar ? txt('El pago entró, pero no se pudo aplicar solo. Quedó como saldo a favor: revísalo.', 'The payment went through but could not be applied. It was kept as credit: please review it.') : txt('Pago confirmado. Folio y recibo disponibles.', 'Payment confirmed. Receipt ready.'), data.por_revisar ? 'warning' : 'success');
    } else if (['Fallido', 'Cancelado', 'Expirado'].includes(data.estado)) {
      detenerStripe();
      toastRef.value?.notify(txt('El pago no se completó.', 'Payment was not completed.'), 'error');
    }
  } catch (e) {
    if (!silent) toastRef.value?.notify(textoSeguro(e), 'error');
  } finally {
    consultandoEstado = false;
  }
};
const cancelarQR = () => { detenerStripe(); stripeQR.value = null; stripeEstado.value = ''; };
watch(tipoPago, n => { if (n === 'Tarjeta') void consultarStripeCuenta(); });

/* =========================================================
   RECIBO / CICLO DE VIDA
========================================================= */
const downloadReceipt = () => {
  if (!ultimoPago.value) { toastRef.value?.notify(lt('confirmBeforeDownload'), 'error'); return; }
  reciboVisible.value = true;
};
const handleReciboNotify = payload => { if (payload) toastRef.value?.notify(payload.message, payload.type); };
onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('sahwa:branch-changed', handleBranchChange);
  document.addEventListener('click', handleDocumentClick);
  void cargarCliente();
  void consultarStripeCuenta();
  void loadSearch();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('sahwa:branch-changed', handleBranchChange);
  document.removeEventListener('click', handleDocumentClick);
  clearTimeout(busquedaTimer);
  detenerStripe();
});
watch(() => [route.params.id, route.query.sede_id], () => {
  cancelarQR();
  ultimoPago.value = null;
  acompanantes.value = [];
  ofertaSeleccionada.value = null;
  tarifaNueva.value = null;
  cambioPreview.value = null;
  void cargarCliente();
});
</script>

<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="payment-page">
      <div class="payment-container">
        <!-- ENCABEZADO + BUSCADOR RÁPIDO -->
        <header class="pay-top">
          <FfEncabezado icono="pagos" :ruta="txt('Todos los pagos', 'All payments')" volver :titulo="txt('Registrar', 'Register')" :acento="txt('pago', 'payment')" @volver="volverAPagos" />
          <div id="tutorial-step-0" ref="searchBoxRef" class="pay-search">
            <label for="client-search" class="sr-only">{{ t('searchClientLabel') }}</label>
            <div class="pay-search-bar">
              <svg class="pay-search-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7.5" /><path d="m20.5 20.5-4.2-4.2" /></svg>
              <input
                id="client-search"
                v-model="searchQuery"
                type="search"
                autocomplete="off"
                :placeholder="txt('Buscar a otro socio…', 'Search another member…')"
                @focus="showSuggestions = true"
                @input="showSuggestions = true"
                @keyup.enter="handleSearch"
                @keyup.esc="showSuggestions = false"
              />
              <IdentificarBotones :sede-id="obtenerSedeId()" @identificado="alIdentificar" />
            </div>
            <div v-if="showSuggestions && searchQuery.trim()" class="client-suggestions" role="listbox">
              <button v-for="c in suggestions" :key="c.inscripcionId" type="button" class="client-suggestion" role="option" @click="chooseClient(c)">
                <span class="suggestion-avatar">{{ String(c.nombre || '?').charAt(0).toUpperCase() }}</span>
                <span class="suggestion-info">
                  <strong>{{ c.nombre }}</strong>
                  <small>{{ c.correo || c.celular || txt('Cliente registrado', 'Registered client') }}</small>
                </span>
                <span class="suggestion-id">#{{ c.clienteId || c.inscripcionId }}</span>
              </button>
              <p v-if="!suggestions.length" class="suggestion-empty">{{ txt('No se encontraron clientes en esta sucursal.', 'No clients found at this branch.') }}</p>
            </div>
          </div>
        </header>

        <p v-if="loading" class="pay-status" role="status">{{ txt('Cargando información del cliente…', 'Loading client information…') }}</p>
        <div v-if="errorCarga" class="pay-alert" role="alert">{{ errorCarga }}</div>

        <div class="pay-grid">
          <!-- SOCIO -->
          <PagoClienteCard
            class="pay-socio"
            :lang="currentLang"
            :cliente="cliente"
            :inscripcion="inscripcion"
            :cargando="loading"
            :recordando="recordando"
            :plan-actual="planActual"
            :requiere-grupo="requiereGrupo"
            :grupo-completo="grupoCompleto"
            :participantes-count="participantes.length"
            :personas-promo="personasPromo"
            @recordar="recordarPago"
            @credencial="verCredencial = true"
            @biometria="verBiometria = true"
          />

          <!-- COBRO -->
          <section id="tutorial-step-1" class="pay-main">
            <!-- 1. Periodo -->
            <article class="pay-block">
              <header class="pay-block-head">
                <span class="pay-step" :class="{ listo: montoListo }"><svg v-if="montoListo" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg><template v-else>1</template></span>
                <div>
                  <h2>{{ txt('Cuánto se cobra', 'How much to charge') }}</h2>
                  <p>{{ planActual }} · {{ duracionPlan }}<template v-if="esVisita"> · {{ txt('Visita', 'Day visit') }}</template></p>
                </div>
                <div class="pay-block-actions">
                  <button id="pay-change-rate" class="chip-btn" type="button" :disabled="!inscripcion || !!stripeQR" @click="abrirTarifas">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
                    {{ txt('Cambiar tarifa', 'Change rate') }}
                  </button>
                  <button class="chip-btn accent" type="button" @click="activeModal = 'promo'">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.2" /></svg>
                    {{ t('promosBtn') }}
                  </button>
                </div>
              </header>

              <div class="amount-box">
                <span class="amount-symbol">{{ simboloMoneda() }}</span>
                <input v-model="montoRecibir" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" :aria-label="txt('Monto a cobrar', 'Amount to charge')" />
                <span class="amount-mxn">{{ monedaActual() }}</span>
              </div>
              <div v-if="montosRapidos.length" class="quick-row" role="group" :aria-label="txt('Montos rápidos', 'Quick amounts')">
                <button v-for="q in montosRapidos" :key="q.id" type="button" class="quick" :class="{ on: Math.round(Number(montoRecibir) * 100) === Math.round(q.valor * 100) }" :disabled="!!ofertaSeleccionada && q.id !== 'total'" @click="montoRecibir = q.valor">
                  <small>{{ txt(q.es, q.en) }}</small><strong>{{ formatoMoneda(q.valor) }}</strong>
                </button>
              </div>
              <p class="amount-state" :class="{ ok: cantidadRecibida > 0 && faltanteTotal === 0, warn: cantidadRecibida > 0 && faltanteTotal > 0 }">
                <template v-if="!(cantidadRecibida > 0)">{{ txt('Ingresa un monto mayor a $0.', 'Enter an amount greater than $0.') }}</template>
                <template v-else-if="faltanteTotal > 0">{{ txt(`Abono parcial: faltan ${formatoMoneda(faltanteTotal)} del total.`, `Partial payment: ${formatoMoneda(faltanteTotal)} short of the total.`) }}</template>
                <template v-else-if="!ofertaSeleccionada && unidadesPagadas > 0">{{ txt('Cubre', 'Covers') }} <strong>{{ duracionPlan }}</strong> {{ txt('de membresía.', 'of membership.') }}</template>
                <template v-else>{{ txt('Cubre el total.', 'Covers the total.') }}</template>
              </p>

              <!-- Riel de vigencia: qué fecha tiene y a cuál llega con este monto. -->
              <div class="riel" :class="{ quieto: !esPrimerPago && fechaNuevoCorte === fechaProximoCorte }">
                <div class="riel-punto">
                  <span>{{ esPrimerPago ? txt('Hoy', 'Today') : txt('Corte actual', 'Current due date') }}</span>
                  <strong>{{ esPrimerPago ? txt('Sin activar', 'Not active') : fechaCorta(fechaProximoCorte) }}</strong>
                </div>
                <div class="riel-linea" aria-hidden="true"><em>{{ duracionPlan }}</em></div>
                <div class="riel-punto nuevo">
                  <span>{{ esPrimerPago ? txt('Primer corte', 'First due date') : txt('Nuevo corte', 'New due date') }}</span>
                  <strong>{{ fechaCorta(fechaNuevoCorte) }}</strong>
                </div>
                <small>{{ esPrimerPago ? subtituloPrimerCorte : (!ofertaSeleccionada ? origenCorte : txt('Según la promoción', 'Per promotion')) }}</small>
              </div>

              <div v-if="cobroGlobal || ofertaSeleccionada" class="pay-tags">
                <span v-if="cobroGlobal" class="tag" :title="nombresSedes(sedesMembresia)">{{ txt('Cobro global', 'Global charge') }} · {{ sedesMembresia.length }} {{ txt('sedes', 'branches') }}</span>
                <span v-if="ofertaSeleccionada" class="tag ok">
                  {{ txt('Promoción', 'Promotion') }}: {{ ofertaSeleccionada.nombre }}
                  <button type="button" class="tag-x" :aria-label="txt('Quitar promoción', 'Remove promotion')" @click="quitarPromocion">×</button>
                </span>
              </div>

              <!-- Cambio de tarifa -->
              <section v-if="tarifaNueva" class="rate-change" aria-live="polite">
                <div class="rate-change-head">
                  <span class="section-kicker">{{ txt('CAMBIO DE MEMBRESÍA', 'MEMBERSHIP CHANGE') }}</span>
                  <button type="button" class="promo-remove" @click="quitarCambioTarifa">{{ txt('Quitar', 'Remove') }}</button>
                </div>
                <div class="rate-change-plans">
                  <div class="rate-plan old">
                    <span>{{ txt('Plan anterior', 'Previous plan') }}</span>
                    <strong>{{ planAnterior || '—' }}</strong>
                    <small v-if="cambioPreview?.tarifa_anterior">{{ formatoMoneda(cambioPreview.tarifa_anterior.precio) }} · {{ etiquetaAlcance(cambioPreview.tarifa_anterior.alcance) }}</small>
                  </div>
                  <span class="cut-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
                  <div class="rate-plan new">
                    <span>{{ txt('Nuevo plan', 'New plan') }}</span>
                    <strong>{{ tarifaNueva.Nombre_Paquete }}</strong>
                    <small>{{ formatoMoneda(tarifaNueva.Precio) }}<template v-if="cambioPreview?.tarifa_nueva"> · {{ etiquetaAlcance(cambioPreview.tarifa_nueva.alcance) }}</template></small>
                  </div>
                </div>
                <p v-if="cargandoPreview" class="rate-note">{{ txt('Calculando el efecto en las sedes…', 'Checking the effect on branches…') }}</p>
                <template v-else-if="cambioPreview">
                  <p v-if="cambioPreview.pausar?.length" class="rate-note warn">
                    {{ txt('Se pausará en', 'Will be paused at') }}: <strong>{{ nombresSedes(cambioPreview.pausar) }}</strong>.
                    {{ txt('Quedará en Bitácoras › Cambio de membresía (no se elimina).', 'It moves to Logbook › Membership changes (not deleted).') }}
                  </p>
                  <p v-if="cambioPreview.recuperar?.length" class="rate-note ok">{{ txt('Se recuperará en', 'Will be restored at') }}: <strong>{{ nombresSedes(cambioPreview.recuperar) }}</strong>.</p>
                  <p v-if="cambioPreview.agregar?.length" class="rate-note ok">{{ txt('Se agregará acceso en', 'Access will be added at') }}: <strong>{{ nombresSedes(cambioPreview.agregar) }}</strong>.</p>
                  <p v-if="cambioPreview.cobro_global" class="rate-note">{{ txt('Un solo cobro global (mensualidad y recargos) para', 'One global charge (fee and surcharges) for') }}: {{ nombresSedes(cambioPreview.sedes_cubiertas) }}.</p>
                </template>
              </section>

              <!-- Personas de la promoción -->
              <section v-if="requiereGrupo" ref="groupSectionRef" class="group-section">
                <div class="group-head">
                  <div>
                    <strong>{{ txt('Personas de la promoción', 'Promotion members') }}</strong>
                    <small>{{ txt('Esta promoción aplica a ' + personasPromo + ' personas. Agrega a quienes la compartirán.', 'This promotion applies to ' + personasPromo + ' people. Add who will share it.') }}</small>
                  </div>
                  <span class="group-counter" :class="{ done: grupoCompleto }">{{ participantes.length }}/{{ personasPromo }}</span>
                </div>
                <div class="group-slots">
                  <article v-for="p in participantes" :key="p.inscripcionId" class="slot filled">
                    <img :src="p.foto" :alt="p.nombre" />
                    <div class="slot-text">
                      <strong>{{ p.nombre }}</strong>
                      <small>{{ p.titular ? txt('Titular', 'Holder') : txt('Acompañante', 'Companion') }}</small>
                    </div>
                    <button v-if="!p.titular" type="button" class="slot-remove" :aria-label="txt('Quitar', 'Remove')" @click="quitarAcompanante(p.inscripcionId)">×</button>
                  </article>
                  <div v-for="n in lugaresFaltan" :key="'empty' + n" class="slot empty">
                    <span class="slot-plus">+</span>
                    <div class="slot-text"><strong>{{ txt('Falta agregar persona', 'Add a person') }}</strong><small>{{ txt('Lugar', 'Slot') }} {{ participantes.length + n }}</small></div>
                  </div>
                </div>
                <div v-if="lugaresFaltan > 0" class="group-search">
                  <input ref="groupSearchRef" v-model="busquedaGrupo" class="pay-input" type="text" autocomplete="off" :placeholder="txt('Buscar cliente por nombre o ID…', 'Search client by name or ID…')" @input="buscarAcompanantes" />
                  <ul v-if="resultadosGrupo.length" class="group-results">
                    <li v-for="c in resultadosGrupo" :key="c.inscripcionId">
                      <button type="button" @click="agregarAcompanante(c)">
                        <img :src="c.foto" :alt="c.nombre" />
                        <span>{{ c.nombre }}</span>
                        <em>+ {{ txt('Agregar', 'Add') }}</em>
                      </button>
                    </li>
                  </ul>
                  <p v-else-if="buscandoGrupo" class="group-empty">{{ txt('Buscando…', 'Searching…') }}</p>
                  <p v-else-if="busquedaGrupo.trim().length >= 2" class="group-empty">{{ txt('Sin resultados.', 'No results.') }}</p>
                </div>
              </section>
            </article>

            <!-- 2. Método de pago -->
            <article class="pay-block">
              <header class="pay-block-head">
                <span class="pay-step" :class="{ listo: metodoListo }"><svg v-if="metodoListo" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg><template v-else>2</template></span>
                <div>
                  <h2>{{ txt('Cómo paga', 'How they pay') }}</h2>
                  <p>{{ txt('Elige el método y completa lo que pida.', 'Choose the method and fill in what it needs.') }}</p>
                </div>
              </header>
              <div class="method-grid" role="radiogroup" :aria-label="t('paymentTypeLabel')">
                <button
                  v-for="m in metodosPago"
                  :key="m.value"
                  type="button"
                  role="radio"
                  class="method-tile"
                  :class="{ active: tipoPago === m.value }"
                  :aria-checked="tipoPago === m.value"
                  @click="tipoPago = m.value"
                >
                  <span class="method-icon" aria-hidden="true">
                    <svg v-if="m.icon === 'cash'" viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></svg>
                    <svg v-else-if="m.icon === 'transfer'" viewBox="0 0 24 24"><path d="M3 10 12 4l9 6" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" /><path d="M3 21h18" /></svg>
                    <svg v-else-if="m.icon === 'online'" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M9 7h2v2H9zM13 7h2v2h-2zM9 11h2v2H9zM13 13h2v2" /><path d="M11 18h2" /></svg>
                    <svg v-else viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></svg>
                  </span>
                  <span class="method-text"><strong>{{ m.label }}</strong><small>{{ m.hint }}</small></span>
                  <span class="method-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg></span>
                </button>
              </div>
              <!-- Efectivo: recibido y cambio -->
              <div v-if="tipoPago === 'Efectivo' && cantidadRecibida > 0" class="cash-box">
                <div class="cash-head">
                  <label for="efectivo-recibido">{{ txt('Efectivo recibido', 'Cash received') }}</label>
                  <div class="cash-input">
                    <span>{{ simboloMoneda() }}</span>
                    <input id="efectivo-recibido" v-model="efectivoRecibido" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" />
                  </div>
                </div>
                <div class="quick-row bills" role="group" :aria-label="txt('Billetes rápidos', 'Quick bills')">
                  <button v-for="(b, i) in billetesRapidos" :key="b" type="button" class="quick" :class="{ on: efectivoRecibidoNum === b }" @click="efectivoRecibido = b">
                    <small>{{ i === 0 ? txt('Exacto', 'Exact') : txt('Billete', 'Bill') }}</small><strong>{{ formatoMoneda(b) }}</strong>
                  </button>
                </div>
                <div class="cash-result" :class="{ warn: faltaEfectivo > 0 }">
                  <span>{{ faltaEfectivo > 0 ? txt('Falta recibir', 'Still to receive') : txt('Cambio a entregar', 'Change to give') }}</span>
                  <strong>{{ formatoMoneda(faltaEfectivo > 0 ? faltaEfectivo : cambioEfectivo) }}</strong>
                </div>
              </div>
              <div v-if="requiereFolio" class="folio-group">
                <label for="folio-referencia">
                  {{ tipoPago === 'Tarjeta terminal' ? txt('Número de autorización', 'Authorization number') : t('folioReferenceLabel') }}
                  <span class="folio-badge required">{{ txt('OBLIGATORIO', 'REQUIRED') }}</span>
                </label>
                <input id="folio-referencia" v-model="folioReferencia" class="pay-input mono" type="text" autocomplete="off" maxlength="120" :placeholder="folioPlaceholder" />
              </div>
              <p v-if="folioAyuda" class="pay-note">{{ folioAyuda }}</p>
              <PagoStripeBox
                v-if="tipoPago === 'Tarjeta' || stripeQR"
                :lang="currentLang"
                :cuenta="stripeCuenta"
                :qr="stripeQR"
                :estado="stripeEstado"
                :es-propietario="esPropietario"
                :cargando="stripeLoading"
                @refrescar-cuenta="consultarStripeCuenta(false)"
                @conectar="conectarStripe"
                @comprobar="consultarEstadoStripe(false)"
                @ocultar="cancelarQR"
              />
            </article>
          </section>

          <!-- TICKET -->
          <aside class="pay-ticket" aria-live="polite">
            <article v-if="!ultimoPago" class="ticket">
              <div class="ticket-talon">
                <header class="ticket-head">
                  <span>{{ txt('Se cobra ahora', 'Charging now') }}</span>
                  <span class="ticket-state" :class="{ ready: !isButtonDisabled }"><i></i>{{ isButtonDisabled ? txt('Incompleto', 'Incomplete') : txt('Listo', 'Ready') }}</span>
                </header>
                <strong class="ticket-monto">{{ montoMostrado }}</strong>
                <p class="ticket-who">{{ clienteActual || '—' }}</p>
              </div>
              <div class="ticket-cuerpo">
              <dl class="ticket-lines">
                <div><dt>{{ ofertaSeleccionada ? txt('Promoción', 'Promotion') : planActual }}</dt><dd>{{ formatoMoneda(ofertaSeleccionada ? totalAPagar : membresiaPorCobrar) }}</dd></div>
                <div v-if="recargosPendientes > 0" class="warn"><dt>{{ txt('Recargos', 'Surcharges') }}</dt><dd>+ {{ formatoMoneda(recargosPendientes) }}</dd></div>
                <div v-if="descuentosPendientes > 0" class="ok"><dt>{{ txt('Descuentos', 'Discounts') }}</dt><dd>− {{ formatoMoneda(descuentosPendientes) }}</dd></div>
                <div v-if="saldoAFavor > 0" class="ok"><dt>{{ txt('Saldo a favor', 'Credit balance') }}</dt><dd>− {{ formatoMoneda(saldoAFavor) }}</dd></div>
                <div v-if="requiereGrupo"><dt>{{ txt('Por persona', 'Per person') }} ({{ personasPromo }})</dt><dd>{{ formatoMoneda(precioPorPersonaPago) }}</dd></div>
                <div class="total"><dt>{{ txt('Total del periodo', 'Period total') }}</dt><dd>{{ totalMostrado }}</dd></div>
                <div><dt>{{ txt('Método', 'Method') }}</dt><dd>{{ metodoPagoLabel }}</dd></div>
                <div v-if="requiereFolio"><dt>{{ txt('Folio', 'Reference') }}</dt><dd class="mono">{{ folioResumen }}</dd></div>
                <div v-if="tipoPago === 'Efectivo' && efectivoRecibidoNum > 0"><dt>{{ txt('Recibido', 'Received') }}</dt><dd>{{ formatoMoneda(efectivoRecibidoNum) }}</dd></div>
                <div v-if="tipoPago === 'Efectivo' && cambioEfectivo > 0" class="ok"><dt>{{ txt('Cambio', 'Change') }}</dt><dd>{{ formatoMoneda(cambioEfectivo) }}</dd></div>
                <div><dt>{{ esPrimerPago ? txt('Primer corte', 'First due date') : txt('Nuevo corte', 'New due date') }}</dt><dd>{{ fechaCorta(fechaNuevoCorte) }}</dd></div>
              </dl>
              <p v-if="motivoBloqueo" class="ticket-hint">{{ motivoBloqueo }}</p>

              <div id="tutorial-step-2" class="ticket-actions">
                <div v-if="confirmando" class="ticket-confirm" role="alertdialog" :aria-label="txt('Confirmar cobro', 'Confirm charge')">
                  <p>{{ txt('¿Cobrar', 'Charge') }} <strong>{{ montoMostrado }}</strong> {{ txt('a', 'to') }} <strong>{{ clienteActual }}</strong> {{ txt('con', 'by') }} {{ metodoPagoLabel.toLowerCase() }}?</p>
                  <div>
                    <button type="button" class="btn-ghost" @click="confirmando = false">{{ txt('Revisar', 'Review') }}</button>
                    <button type="button" class="btn-pay small" :disabled="isButtonDisabled || saving" @click="confirmPayment">{{ saving ? txt('Registrando…', 'Saving…') : txt('Sí, cobrar', 'Yes, charge') }}</button>
                  </div>
                </div>
                <button v-else type="button" class="btn-pay" :disabled="isButtonDisabled" @click="tipoPago === 'Tarjeta' ? confirmPayment() : pedirConfirmacion()">
                  <span>{{ tipoPago === 'Tarjeta' ? txt('Generar cobro en línea', 'Create online payment') : txt('Cobrar', 'Charge') }}</span>
                  <strong>{{ montoMostrado }}</strong>
                </button>
              </div>
              </div>
            </article>

            <!-- Recibo inmediato -->
            <article v-else class="ticket receipt">
              <div class="ticket-talon">
              <span class="receipt-ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></svg></span>
              <h3>{{ txt('Pago registrado', 'Payment registered') }}</h3>
              <p class="receipt-amount">{{ formatoMoneda(ultimoPago.monto) }}</p>
              </div>
              <div class="ticket-cuerpo">
              <dl class="ticket-lines">
                <div><dt>{{ txt('Folio', 'Reference') }}</dt><dd class="mono">{{ ultimoPago.folio }}</dd></div>
                <div><dt>{{ txt('Fecha', 'Date') }}</dt><dd>{{ fechaCorta(ultimoPago.fecha) }}</dd></div>
                <div><dt>{{ txt('Socio', 'Member') }}</dt><dd>{{ ultimoPago.cliente }}</dd></div>
                <div><dt>{{ txt('Plan', 'Plan') }}</dt><dd>{{ ultimoPago.plan }}</dd></div>
                <div><dt>{{ txt('Método', 'Method') }}</dt><dd>{{ ultimoPago.metodo }}</dd></div>
                <div v-if="ultimoPago.recargo > 0" class="warn"><dt>{{ txt('Incluye recargo', 'Includes surcharge') }}</dt><dd>{{ formatoMoneda(ultimoPago.recargo) }}</dd></div>
                <div v-if="ultimoPago.cambio > 0" class="ok"><dt>{{ txt('Cambio entregado', 'Change given') }}</dt><dd>{{ formatoMoneda(ultimoPago.cambio) }}</dd></div>
                <div v-if="ultimoPago.nuevoCorte"><dt>{{ txt('Nuevo corte', 'New due date') }}</dt><dd>{{ fechaCorta(ultimoPago.nuevoCorte) }}</dd></div>
                <div v-if="ultimoPago.participantes?.length > 1"><dt>{{ txt('Personas', 'People') }}</dt><dd>{{ ultimoPago.participantes.join(' · ') }}</dd></div>
              </dl>
              <div class="ticket-actions">
                <button type="button" class="btn-pay" @click="downloadReceipt"><span>{{ txt('Ver y descargar recibo', 'View & download receipt') }}</span></button>
                <button type="button" class="btn-ghost wide" @click="nuevoCobro">{{ txt('Nuevo cobro', 'New charge') }}</button>
              </div>
              </div>
            </article>
          </aside>

          <PagoSocioExtras
            v-if="inscripcion"
            class="pay-extras"
            :lang="currentLang"
            :inscripcion="inscripcion"
            :estado="cliente.estado"
            @cambio="m => { toastRef?.notify(m, 'success'); cargarCliente(); }"
            @error="m => toastRef?.notify(m, 'error')"
          />
        </div>
      </div>
    </main>

    <!-- PROMOCIONES -->
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'promo'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <Promo role="dialog" aria-modal="true" :aria-label="tx('Promociones', 'Promotions')" :sede-id="obtenerSedeId()" @select-oferta="handleSelectOferta" @close="activeModal = null" />
      </div>
    </transition></Teleport>
    <!-- CAMBIAR TARIFA / MENSUALIDAD -->
    <Teleport to="body"><transition name="pop">
      <div v-if="activeModal === 'tarifa'" class="modal-wrapper ff-layer" @click.self="activeModal = null">
        <PagoTarifaModal role="dialog" aria-modal="true" :aria-label="tx('Cambiar tarifa', 'Change rate')"
          :lang="currentLang"
          :cargando="cargandoTarifas"
          :tarifas="tarifasDisponibles"
          :actual-id="inscripcion?.ID_Precio"
          :elegida-id="tarifaNueva?.ID_Precio"
          @close="activeModal = null"
          @elegir="elegirTarifa"
        />
      </div>
    </transition></Teleport>
    <!-- CREDENCIAL Y BIOMETRÍA -->
    <CredencialDialogo v-if="verCredencial && inscripcion" :endpoint="`/api/gym/clientes/${inscripcion.ID_Inscripto}/credencial`" :titulo="txt('Credencial del socio', 'Member badge')" @cerrar="verCredencial = false" />
    <FfDialogo v-if="verBiometria && inscripcion" :titulo="txt('Biometría de acceso', 'Access biometrics')" :subtitulo="clienteActual" ancho="sm" @cerrar="verBiometria = false">
      <BiometriaSocioPanel :id-inscripto="Number(inscripcion.ID_Inscripto)" :nombre="clienteActual" />
    </FfDialogo>
    <!-- RECIBO -->
    <ReciboPago
      ref="reciboRef"
      :visible="reciboVisible"
      :pago="ultimoPago"
      :locale="reciboLocale"
      @close="reciboVisible = false"
      @notify="handleReciboNotify"
    />
  </component>
</template>

<style scoped>
* { box-sizing: border-box; }
/* Variables del tema activo (las usan también PagoClienteCard, PagoStripeBox y los modales). */
.payment-page, .modal-wrapper {
  --accent: var(--color-highlight, #d4d4d4);
  --card: var(--bg-cards, #111317);
  --text: var(--color-texto-general, #f5f7fa);
  --title: var(--color-titulos, #ffffff);
  --button: var(--color-botones, #d4d4d4);
  --button-text: var(--color-texto-botones, #0a0a0a);
  --muted: color-mix(in srgb, var(--text) 68%, transparent);
  --muted-2: color-mix(in srgb, var(--text) 45%, transparent);
  --line: color-mix(in srgb, var(--text) 11%, transparent);
  --line-strong: color-mix(in srgb, var(--text) 20%, transparent);
  --input-bg: color-mix(in srgb, var(--card) 86%, black);
  --ok: var(--ui-success);
  --ok-text: color-mix(in srgb, var(--ui-success) 70%, #fff);
  --bad: var(--ui-danger);
  --bad-text: color-mix(in srgb, var(--ui-danger) 65%, #fff);
  --warn: var(--ui-warning);
  --warn-text: color-mix(in srgb, var(--ui-warning) 80%, #fff);
  --group: var(--ff-tono-coral);
  --group-text: var(--ui-danger);
  --font-display: var(--ff-font-heading, 'Oswald', 'Arial Narrow', sans-serif);
  --font-heading: var(--ff-font-heading, 'Oswald', 'Arial Narrow', sans-serif);
  --font-body: var(--ff-font-body, 'Inter', system-ui, sans-serif);
  --font-mono: var(--ff-font-mono, ui-monospace, Consolas, monospace);
}
.payment-page {
  width: 100%;
  padding: 28px 32px calc(48px + env(safe-area-inset-bottom, 0px));
  color: var(--text);
  font-family: var(--font-body);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  overflow-x: clip;
}
.payment-container { width: 100%; max-width: 1400px; margin: 0 auto; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }

/* ---------- Encabezado y buscador ---------- */
.pay-top { position: relative; z-index: 20; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: end; gap: 16px 36px; margin-bottom: 20px; }
.pay-top > .ff-enc { flex-wrap: nowrap; }
.pay-search { position: relative; min-width: 0; }
.pay-search-bar { display: flex; align-items: center; gap: 8px; min-height: 56px; padding: 5px 5px 5px 16px; border: 1px solid var(--line-strong); border-radius: var(--ui-radius); background: var(--card); transition: border-color 0.18s ease, box-shadow 0.18s ease; }
.pay-search-bar:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.pay-search-ico { width: 19px; height: 19px; flex: none; fill: none; stroke: var(--muted); stroke-width: 2; stroke-linecap: round; }
.pay-search-bar input { flex: 1; min-width: 0; height: 42px; padding: 0 6px; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 0.95rem; }
.pay-search-bar input::placeholder { color: var(--muted); }
.client-suggestions { position: absolute; top: calc(100% + 8px); left: 0; right: 0; z-index: 50; max-height: 320px; overflow-y: auto; padding: 6px; border: 1px solid var(--line-strong); border-radius: 14px; background: var(--card); box-shadow: 0 18px 42px rgba(0, 0, 0, 0.45); }
.client-suggestion { width: 100%; min-height: 50px; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 0; border-radius: 10px; background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.client-suggestion:hover, .client-suggestion:focus-visible { background: color-mix(in srgb, var(--accent) 10%, transparent); outline: none; }
.suggestion-avatar { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: 10px; background: color-mix(in srgb, var(--accent) 15%, transparent); color: var(--accent); font-size: 0.85rem; font-weight: 700; }
.suggestion-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
.suggestion-info strong { overflow: hidden; font-size: 0.86rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.suggestion-info small { overflow: hidden; color: var(--muted); font-size: 0.74rem; text-overflow: ellipsis; white-space: nowrap; }
.suggestion-id { flex: none; color: var(--muted); font-family: var(--font-mono); font-size: 0.76rem; }
.suggestion-empty { margin: 0; padding: 12px; color: var(--muted); font-size: 0.84rem; }
.pay-status, .pay-alert { margin: 0 0 14px; padding: 12px 16px; border-radius: 12px; font-size: 0.9rem; }
.pay-status { border: 1px solid var(--line); background: var(--card); color: var(--muted); }
.pay-alert { border: 1px solid color-mix(in srgb, var(--ui-danger) 30%, transparent); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); color: var(--bad-text); }

/* ---------- Distribución: franja del socio arriba; cobro y ticket lado a lado; historial al final ---------- */
.pay-grid { display: grid; grid-template-columns: minmax(0, 1fr) 372px; grid-template-areas: 'socio socio' 'main ticket' 'extras ticket'; grid-template-rows: auto auto 1fr; gap: 18px 22px; align-items: start; }
.pay-socio { grid-area: socio; }
.pay-main { grid-area: main; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
.pay-ticket { grid-area: ticket; position: sticky; top: calc(var(--sh-bar-h, 68px) + 16px); min-width: 0; }
.pay-extras { grid-area: extras; }

/* ---------- Bloques del cobro ---------- */
.pay-block { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 22px; border: 1px solid var(--line); border-radius: var(--ui-radius-lg); background: var(--card); }
.pay-block-head { display: flex; align-items: center; gap: 12px; min-width: 0; flex-wrap: wrap; }
.pay-block-head > div:not(.pay-block-actions) { flex: 1; min-width: 160px; }
.pay-block-head h2 { margin: 0; color: var(--title); font-family: var(--font-heading); font-size: 1.25rem; font-weight: 600; line-height: 1.2; }
.pay-block-head p { margin: 2px 0 0; color: var(--muted); font-size: 0.82rem; overflow-wrap: anywhere; }
.pay-step { width: 38px; height: 38px; flex: none; display: grid; place-items: center; border: 2px solid var(--line-strong); border-radius: 50%; color: var(--title); font-family: var(--font-heading); font-size: 1.05rem; font-weight: 600; transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease; }
.pay-step.listo { border-color: var(--ui-success); background: var(--ui-success); color: var(--card); }
.pay-step svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.pay-block-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.chip-btn { min-height: 42px; display: inline-flex; align-items: center; gap: 7px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 999px; background: transparent; color: var(--text); font: inherit; font-size: 0.8rem; font-weight: 600; white-space: nowrap; cursor: pointer; transition: border-color 0.16s ease, background 0.16s ease; }
.chip-btn svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.chip-btn:hover:not(:disabled) { border-color: var(--accent); }
.chip-btn.accent { border-color: color-mix(in srgb, var(--accent) 50%, transparent); background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--accent); }
.chip-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.chip-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

/* Riel de vigencia */
.riel { display: grid; grid-template-columns: auto minmax(70px, 1fr) auto; align-items: end; gap: 4px 16px; padding-top: 18px; border-top: 1px solid var(--line); }
.riel-punto { min-width: 0; }
.riel-punto span { display: block; color: var(--muted); font-size: 0.78rem; }
.riel-punto strong { display: block; margin-top: 2px; color: var(--text); font-family: var(--font-heading); font-size: 1.3rem; font-weight: 500; line-height: 1.2; }
.riel-punto.nuevo { text-align: right; }
.riel-punto.nuevo strong { color: var(--ui-success); font-size: 1.6rem; }
.riel-linea { position: relative; align-self: center; height: 4px; border-radius: 4px; background: linear-gradient(90deg, var(--line-strong), var(--ui-success)); }
.riel-linea::before, .riel-linea::after { content: ''; position: absolute; top: 50%; width: 14px; height: 14px; border: 3px solid var(--card); border-radius: 50%; background: var(--muted); transform: translateY(-50%); }
.riel-linea::before { left: -4px; }
.riel-linea::after { right: -4px; background: var(--ui-success); }
.riel-linea em { position: absolute; left: 50%; bottom: 9px; transform: translateX(-50%); color: var(--title); font-size: 0.78rem; font-style: normal; font-weight: 600; white-space: nowrap; }
.riel small { grid-column: 1 / -1; color: var(--muted); font-size: 0.78rem; line-height: 1.4; }
.riel.quieto .riel-punto.nuevo strong { color: var(--text); }
.riel.quieto .riel-linea { background: var(--line-strong); }
.riel.quieto .riel-linea::after { background: var(--muted); }
.cut-arrow { display: grid; place-items: center; color: var(--muted-2); }
.cut-arrow svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pay-tags { display: flex; flex-wrap: wrap; gap: 8px; }
.tag { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); border-radius: 999px; color: var(--accent); font-size: 0.76rem; font-weight: 600; }
.tag.ok { border-color: color-mix(in srgb, var(--ui-success) 40%, transparent); color: var(--ok-text); background: color-mix(in srgb, var(--ui-success) 8%, transparent); }
.tag-x { width: 20px; height: 20px; display: grid; place-items: center; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--text) 10%, transparent); color: inherit; font-size: 0.9rem; line-height: 1; cursor: pointer; }

.rate-change { padding: 14px 16px; border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); border-radius: 14px; background: color-mix(in srgb, var(--accent) 6%, transparent); }
.rate-change-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.section-kicker { color: var(--accent); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; }
.rate-change-plans { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; }
.rate-plan { display: grid; gap: 2px; min-width: 0; }
.rate-plan span { color: var(--muted-2); font-size: 0.7rem; letter-spacing: 0.06em; text-transform: uppercase; }
.rate-plan strong { color: var(--title); font-size: 0.95rem; overflow-wrap: anywhere; }
.rate-plan small { color: var(--muted); font-size: 0.78rem; }
.rate-plan.old strong { color: var(--muted); text-decoration: line-through; }
.rate-plan.new strong { color: var(--accent); }
.rate-note { margin: 10px 0 0; color: var(--muted); font-size: 0.82rem; line-height: 1.45; }
.rate-note.warn { color: var(--warn-text); }
.rate-note.ok { color: var(--ok-text); }
.promo-remove { padding: 3px 10px; border: 1px solid var(--line-strong); border-radius: 999px; background: transparent; color: var(--muted); font: inherit; font-size: 0.74rem; cursor: pointer; }

.group-section { display: grid; gap: 12px; padding-top: 14px; border-top: 1px dashed color-mix(in srgb, var(--ff-tono-coral) 35%, transparent); }
.group-head { display: flex; align-items: center; gap: 12px; }
.group-head > div { flex: 1; min-width: 0; }
.group-head strong { display: block; color: var(--title); font-size: 0.95rem; }
.group-head small { color: var(--muted); font-size: 0.8rem; }
.group-counter { flex: none; padding: 4px 12px; border-radius: 999px; background: color-mix(in srgb, var(--ui-warning) 12%, transparent); color: var(--warn-text); font-family: var(--font-mono); font-size: 0.84rem; font-weight: 700; }
.group-counter.done { background: color-mix(in srgb, var(--ui-success) 12%, transparent); color: var(--ok-text); }
.group-slots { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
.slot { min-width: 0; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; background: var(--input-bg); }
.slot.filled { border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); }
.slot.empty { border: 1px dashed var(--line-strong); color: var(--muted); }
.slot img { width: 38px; height: 38px; flex: none; border-radius: 10px; object-fit: cover; }
.slot-text { min-width: 0; flex: 1; }
.slot-text strong { display: block; overflow: hidden; color: var(--title); font-size: 0.86rem; text-overflow: ellipsis; white-space: nowrap; }
.slot-text small { color: var(--muted); font-size: 0.74rem; }
.slot.empty .slot-text strong { color: var(--muted); font-weight: 500; }
.slot-plus { width: 38px; height: 38px; flex: none; display: grid; place-items: center; border: 1px dashed var(--line-strong); border-radius: 10px; }
.slot-remove { width: 30px; height: 30px; flex: none; border: 1px solid var(--line); border-radius: 8px; background: transparent; color: var(--muted); font-size: 1.05rem; cursor: pointer; }
.group-search { position: relative; }
.group-results { position: absolute; z-index: 20; left: 0; right: 0; top: calc(100% + 6px); margin: 0; padding: 6px; list-style: none; max-height: 260px; overflow-y: auto; border: 1px solid var(--line-strong); border-radius: 12px; background: var(--card); box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.7); }
.group-results button { width: 100%; min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 0; border-radius: 9px; background: transparent; color: var(--text); font: inherit; font-size: 0.88rem; text-align: left; cursor: pointer; }
.group-results button:hover { background: color-mix(in srgb, var(--accent) 10%, transparent); }
.group-results img { width: 30px; height: 30px; border-radius: 8px; object-fit: cover; }
.group-results span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.group-results em { color: var(--accent); font-size: 0.76rem; font-style: normal; font-weight: 700; }
.group-empty { margin: 8px 2px 0; color: var(--muted); font-size: 0.82rem; }

.pay-input { width: 100%; min-width: 0; height: 48px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 12px; outline: none; background: var(--input-bg); color: var(--text); font: inherit; font-size: 0.95rem; }
.pay-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.pay-input::placeholder { color: var(--muted-2); }
.pay-note { margin: 0; color: var(--muted); font-size: 0.8rem; line-height: 1.45; }

/* Métodos de pago */
.method-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.method-tile { position: relative; min-width: 0; display: grid; justify-items: start; align-content: start; gap: 14px; padding: 16px; border: 1px solid var(--line-strong); border-radius: var(--ui-radius); background: var(--input-bg); color: var(--text); font: inherit; text-align: left; cursor: pointer; transition: border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease; }
.method-tile:hover { border-color: color-mix(in srgb, var(--accent) 55%, var(--line-strong)); }
.method-tile:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.method-tile.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 13%, var(--input-bg)); box-shadow: inset 0 0 0 1px var(--accent); }
.method-icon { display: grid; color: var(--accent); transition: color 0.16s ease, background 0.16s ease; }
.method-icon svg { width: 28px; height: 28px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.method-text { min-width: 0; }
.method-text strong { display: block; color: var(--title); font-size: 0.94rem; line-height: 1.25; }
.method-text small { display: block; margin-top: 2px; color: var(--muted); font-size: 0.74rem; line-height: 1.3; }
.method-check { position: absolute; top: 10px; right: 10px; width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; background: var(--accent); color: var(--card); opacity: 0; transform: scale(0.6); transition: opacity 0.16s ease, transform 0.16s ease; }
.method-check svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }
.method-tile.active .method-check { opacity: 1; transform: scale(1); }
.folio-group { display: grid; gap: 7px; }
.folio-group label { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; color: var(--muted); font-size: 0.84rem; font-weight: 600; }
.folio-badge { padding: 2px 8px; border-radius: 999px; font-size: 0.66rem; font-weight: 700; letter-spacing: 0.06em; }
.folio-badge.required { color: var(--warn-text); background: color-mix(in srgb, var(--ui-warning) 12%, transparent); }

/* Monto */
.amount-box { display: flex; align-items: center; min-height: 88px; padding: 0 22px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); border-radius: var(--ui-radius); background: var(--input-bg); transition: border-color 0.16s ease, box-shadow 0.16s ease; }
.amount-box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.amount-symbol { color: var(--accent); font-family: var(--font-heading); font-size: 2rem; font-weight: 500; }
.amount-box input { flex: 1 1 0; width: 0; min-width: 0; padding: 0 10px; border: 0; outline: 0; background: transparent; color: var(--title); font-family: var(--font-heading); font-size: 3rem; font-weight: 600; font-variant-numeric: tabular-nums; -moz-appearance: textfield; appearance: textfield; }
.amount-box input::-webkit-inner-spin-button, .amount-box input::-webkit-outer-spin-button, .cash-input input::-webkit-inner-spin-button, .cash-input input::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
/* Los campos del sistema van a 16 px (:not(#ff)); el monto es la cifra principal y siempre va grande, también en el teléfono. */
.payment-page .amount-box input:not(#ff):not(#emb) { height: auto; font-family: var(--font-heading); font-size: 3rem; line-height: 1.15; }
.amount-mxn { color: var(--muted); font-size: 0.86rem; font-weight: 600; }
.quick-row { display: flex; flex-wrap: wrap; gap: 8px; }
.quick { min-width: 0; display: grid; gap: 1px; padding: 8px 14px; border: 1px solid var(--line-strong); border-radius: var(--ui-radius); background: transparent; color: var(--title); font: inherit; text-align: left; cursor: pointer; transition: border-color 0.16s ease, background 0.16s ease; }
.quick small { color: var(--muted); font-size: 0.74rem; font-weight: 500; }
.quick strong { font-size: 0.92rem; font-variant-numeric: tabular-nums; }
.quick:hover:not(:disabled) { border-color: var(--accent); }
.quick.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
.quick:disabled { opacity: 0.4; cursor: not-allowed; }
.quick:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.amount-state { margin: -6px 0 0; color: var(--muted); font-size: 0.88rem; }
.amount-state.ok { color: var(--ok-text); }
.amount-state.warn { color: var(--warn-text); }
.cash-box { display: grid; gap: 14px; padding-top: 18px; border-top: 1px solid var(--line); }
.cash-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.cash-head label { color: var(--title); font-size: 0.9rem; font-weight: 600; }
.cash-input { display: flex; align-items: center; gap: 6px; width: min(220px, 100%); height: 46px; padding: 0 12px; border: 1px solid var(--line-strong); border-radius: 12px; background: var(--input-bg); }
.cash-input:focus-within { border-color: var(--accent); }
.cash-input span { color: var(--muted); font-family: var(--font-mono); font-weight: 700; }
.cash-input input { flex: 1 1 0; width: 0; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--title); font-size: 1.1rem; font-weight: 700; -moz-appearance: textfield; appearance: textfield; }
.cash-result { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-radius: 12px; background: color-mix(in srgb, var(--ui-success) 10%, transparent); color: var(--ok-text); }
.cash-result.warn { background: color-mix(in srgb, var(--ui-warning) 10%, transparent); color: var(--warn-text); }
.cash-result span { font-size: 0.86rem; font-weight: 600; }
.cash-result strong { font-family: var(--font-heading); font-size: 1.9rem; font-weight: 600; line-height: 1.1; font-variant-numeric: tabular-nums; }

/* ---------- Ticket: talón con el importe y cuerpo con el detalle, separados por el corte con muescas ---------- */
.ticket { --papel: color-mix(in srgb, var(--title) 9%, var(--card)); --muesca: 11px; display: grid; filter: drop-shadow(0 18px 26px rgba(0, 0, 0, 0.32)); }
.ticket-talon, .ticket-cuerpo { display: grid; min-width: 0; padding: 22px 24px; background: var(--papel); }
.ticket-talon { gap: 6px; border-radius: var(--ui-radius-lg) var(--ui-radius-lg) 0 0; background: linear-gradient(150deg, color-mix(in srgb, var(--button) 34%, var(--papel)), var(--papel) 75%);
  -webkit-mask: radial-gradient(circle var(--muesca) at 0 100%, transparent 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle var(--muesca) at 100% 100%, transparent 97%, #000) right / 51% 100% no-repeat;
  mask: radial-gradient(circle var(--muesca) at 0 100%, transparent 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle var(--muesca) at 100% 100%, transparent 97%, #000) right / 51% 100% no-repeat; }
.ticket-cuerpo { position: relative; gap: 14px; border-radius: 0 0 var(--ui-radius-lg) var(--ui-radius-lg);
  -webkit-mask: radial-gradient(circle var(--muesca) at 0 0, transparent 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle var(--muesca) at 100% 0, transparent 97%, #000) right / 51% 100% no-repeat;
  mask: radial-gradient(circle var(--muesca) at 0 0, transparent 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle var(--muesca) at 100% 0, transparent 97%, #000) right / 51% 100% no-repeat; }
.ticket-cuerpo::before { content: ''; position: absolute; top: -1px; left: 20px; right: 20px; border-top: 2px dashed color-mix(in srgb, var(--title) 26%, transparent); }
.ticket-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--text); font-size: 0.86rem; font-weight: 600; }
.ticket-monto { color: var(--title); font-family: var(--font-heading); font-size: clamp(2.6rem, 2.1rem + 1.4vw, 3.4rem); font-weight: 600; line-height: 1.05; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ticket-state { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; background: color-mix(in srgb, var(--ui-warning) 12%, transparent); color: var(--warn-text); font-size: 0.76rem; font-weight: 600; }
.ticket-state i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ticket-state.ready { background: color-mix(in srgb, var(--ui-success) 12%, transparent); color: var(--ok-text); }
.ticket-who { margin: 0; color: var(--text); font-size: 0.92rem; font-weight: 500; overflow-wrap: anywhere; }
.ticket-lines { display: grid; margin: 0; }
.ticket-lines > div { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 6px 0; min-width: 0; }
.ticket-lines > .total { margin: 6px 0; padding: 12px 0; border-block: 1px solid var(--line-strong); }
.ticket-lines > .total dt { color: var(--title); font-weight: 600; }
.ticket-lines > .total dd { color: var(--title); font-size: 1.1rem; font-weight: 700; }
.ticket-lines dt { min-width: 0; color: var(--muted); font-size: 0.82rem; overflow-wrap: anywhere; }
.ticket-lines dd { flex: none; max-width: 60%; margin: 0; color: var(--text); font-size: 0.88rem; font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; overflow-wrap: anywhere; }
.ticket-lines dd.mono { font-family: var(--font-mono); font-size: 0.82rem; }
.ticket-lines .warn dd, .ticket-lines .warn dt { color: var(--warn-text); }
.ticket-lines .ok dd, .ticket-lines .ok dt { color: var(--ok-text); }
.ticket-hint { margin: 0; padding: 9px 12px; border-radius: 10px; background: color-mix(in srgb, var(--ui-warning) 9%, transparent); color: var(--warn-text); font-size: 0.8rem; line-height: 1.4; }
.ticket-actions { display: grid; gap: 8px; }
.btn-pay { width: 100%; min-height: 60px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 20px; border: 0; border-radius: var(--ui-radius); background: var(--button); color: var(--button-text); font: inherit; font-size: 1.05rem; font-weight: 700; cursor: pointer; transition: filter 0.16s ease, background-color 0.16s ease; }
.btn-pay strong { font-size: 1.15rem; font-variant-numeric: tabular-nums; }
.btn-pay span:only-child { margin: 0 auto; }
.btn-pay:hover:not(:disabled) { filter: brightness(1.08); }
.btn-pay:disabled { background: color-mix(in srgb, var(--text) 14%, var(--card)); color: var(--muted); cursor: not-allowed; }
.btn-pay:focus-visible, .btn-ghost:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.btn-pay.small { min-height: 46px; justify-content: center; font-size: 0.92rem; }
.btn-ghost { min-height: 46px; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: 12px; background: transparent; color: var(--text); font: inherit; font-size: 0.88rem; font-weight: 600; cursor: pointer; }
.btn-ghost.wide { width: 100%; }
.ticket-confirm { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--accent); border-radius: 14px; background: color-mix(in srgb, var(--accent) 8%, transparent); }
.ticket-confirm p { margin: 0; color: var(--text); font-size: 0.88rem; line-height: 1.45; overflow-wrap: anywhere; }
.ticket-confirm div { display: grid; grid-template-columns: auto 1fr; gap: 8px; }
.receipt { text-align: center; }
.receipt .ticket-talon { gap: 10px; background: linear-gradient(150deg, color-mix(in srgb, var(--ui-success) 26%, var(--papel)), var(--papel) 80%); }
.receipt-ok { justify-self: center; width: 52px; height: 52px; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--ui-success) 16%, transparent); color: var(--ok); }
.receipt-ok svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.receipt h3 { margin: 0; color: var(--ok-text); font-family: var(--font-heading); font-size: 1.25rem; }
.receipt-amount { margin: 0; color: var(--title); font-family: var(--font-heading); font-size: 3rem; font-weight: 600; line-height: 1.05; font-variant-numeric: tabular-nums; }
.receipt .ticket-lines { text-align: left; }

/* ---------- Modales ---------- */
.modal-wrapper { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; padding: 16px; overflow-y: auto; background: rgba(0, 0, 0, 0.82); }
.pop-enter-active, .pop-leave-active { transition: opacity 0.18s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
:deep(.notification-container), :deep(.toast-container) { width: calc(100% - 32px) !important; max-width: 480px !important; left: 50% !important; right: auto !important; margin: 0 auto !important; box-sizing: border-box !important; transform: translateX(-50%) !important; }

/* ---------- Responsivo (sin barras flotantes: el botón de cobro siempre queda en el flujo) ---------- */
@media (max-width: 1240px) {
  .pay-grid { grid-template-columns: minmax(0, 1fr) 340px; }
  .method-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .method-tile { grid-template-columns: auto minmax(0, 1fr); align-items: center; padding-right: 36px; }
}
@media (max-width: 980px) {
  .payment-page { padding: 20px 20px calc(36px + env(safe-area-inset-bottom, 0px)); }
  .pay-top { grid-template-columns: minmax(0, 1fr); }
  .pay-grid { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'socio' 'main' 'ticket' 'extras'; grid-template-rows: none; gap: 16px; }
  .pay-ticket { position: static; }
}
@media (max-width: 640px) {
  .payment-page { padding: 16px 12px calc(40px + env(safe-area-inset-bottom, 0px)); scroll-padding-bottom: calc(var(--ff-bottom-clear, 0px) + 24px); }
  .pay-search-bar { flex-wrap: wrap; padding: 5px; }
  .pay-search-ico { margin-left: 10px; }
  .pay-block { padding: 16px; gap: 16px; }
  .pay-block-actions { width: 100%; }
  .chip-btn { flex: 1; justify-content: center; }
  .rate-change-plans { grid-template-columns: 1fr; }
  .cut-arrow { transform: rotate(90deg); }
  .method-grid { gap: 8px; }
  .method-tile { grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 14px 12px; }
  .amount-box { min-height: 74px; padding: 0 16px; }
  .payment-page .amount-box input:not(#ff):not(#emb) { font-size: 2.5rem; }
  .quick { flex: 1 1 0; padding: 8px 10px; }
  .quick-row.bills .quick { flex: 1 1 calc(33% - 8px); }
  .cash-input { width: 100%; }
  .riel { gap: 4px 12px; grid-template-columns: auto minmax(48px, 1fr) auto; }
  .riel-punto strong { font-size: 1.1rem; }
  .riel-punto.nuevo strong { font-size: 1.25rem; }
  .riel-linea em { font-size: 0.72rem; }
  .ticket-talon, .ticket-cuerpo { padding: 18px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}
</style>
