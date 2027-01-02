<script setup>
import { monedaActual, regionActual, simboloMoneda } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfCantidad from '@/components/ui/FfCantidad.vue';
import FfField from '@/components/ui/FfField.vue';
import FfOpciones from '@/components/ui/FfOpciones.vue';
import TarjetaTarifa from './TarjetaTarifa.vue';
import { textoSeguro } from '@/utils/erroresApi';
import AppPagination from '@/components/ui/AppPagination.vue';
import { usePagination } from '@/composables/usePagination';
import { ref, reactive, computed, onMounted, onUnmounted, watch, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
};

const route = useRoute();
const roleKey = computed(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return HEADINGS[r] ? r : 'GYM_ACCOUNT';
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());
const tx = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

const localTranslations = {
  es: {
    commercialTitle: 'PROMOCIONES Y', commercialHighlight: 'TARIFAS',
    commercialSubtitle: 'Administra promociones, membresías y precios del gimnasio desde un solo lugar.',
    activePromotions: 'Promociones activas', monthlyPrice: 'Mensualidad', weeklyPrice: 'Costo semanal',
    dailyPrice: 'Visita por día', averagePromo: 'Promedio promociones',
    promotionsSection: 'Promociones', promotionsDescription: 'Ofertas y paquetes disponibles para tus clientes.',
    pricesSection: 'Tarifas del sistema', pricesDescription: 'Precios base utilizados en membresías, visitas y servicios.',
    newPromotion: 'Nueva promoción', months: 'meses', month: 'mes', edit: 'Editar', delete: 'Eliminar',
    configured: 'Configurado', active: 'Activa', price: 'Precio', duration: 'Duración',
    noPromotions: 'No tienes promociones registradas.', noPromotionsSub: 'Crea tu primera promoción para comenzar.',
    addPromotion: 'Crear promoción', personsLabel: 'Cantidad de personas', person: 'persona', persons: 'personas',
    perPerson: 'Por persona', totalPrice: 'Precio total', perMonth: 'Por mes', summary: 'Resumen de la promoción',
    notSet: 'Sin definir'
  },
  en: {
    commercialTitle: 'PROMOTIONS &', commercialHighlight: 'PRICING',
    commercialSubtitle: 'Manage gym promotions, memberships and pricing from one place.',
    activePromotions: 'Active promotions', monthlyPrice: 'Monthly fee', weeklyPrice: 'Weekly fee',
    dailyPrice: 'Day visit', averagePromo: 'Promotion average',
    promotionsSection: 'Promotions', promotionsDescription: 'Offers and packages available to your customers.',
    pricesSection: 'System pricing', pricesDescription: 'Base prices used for memberships, visits and services.',
    newPromotion: 'New promotion', months: 'months', month: 'month', edit: 'Edit', delete: 'Delete',
    configured: 'Configured', active: 'Active', price: 'Price', duration: 'Duration',
    noPromotions: 'No promotions registered.', noPromotionsSub: 'Create your first promotion to get started.',
    addPromotion: 'Create promotion', personsLabel: 'Number of people', person: 'person', persons: 'people',
    perPerson: 'Per person', totalPrice: 'Total price', perMonth: 'Per month', summary: 'Promotion summary',
    notSet: 'Not set'
  }
};

const t = (key) =>
  localTranslations[currentLang.value]?.[key] ||
  traducciones[currentLang.value]?.[key] ||
  localTranslations.es[key] ||
  traducciones.es?.[key] ||
  key;

const toastRef = ref(null);
const registros = ref([]);
const loading = ref(false);
const saving = ref(false);
const aplicarTodas = ref(false);
// Alcance por sucursal (solo propietario): una, varias o todas; y si el cliente queda inscrito en todas ellas.
const esPropietario = computed(() => roleKey.value === 'GYM_ACCOUNT');
const alcance = ref('una');
const sedesSel = ref([]);
const accesoMulti = ref(false);
const sedesDisponibles = computed(() => {
  try {
    const account = JSON.parse(sessionStorage.getItem('gym_account') || '{}');
    const lista = (account.usuario || account).sedes || [];
    return lista.map((s) => ({ id: Number(s.ID_Sede), nombre: s.Sede_Colonia || `Sucursal ${s.ID_Sede}` }));
  } catch { return []; }
});
const nombreSede = (id) => sedesDisponibles.value.find((s) => s.id === Number(id))?.nombre || `#${id}`;
const resetAlcance = (p = null) => {
  const actual = Number(selectedSede.value);
  const grupo = (p?.sedesGrupo || []).map(Number);
  const todas = sedesDisponibles.value.map((s) => s.id);
  if (grupo.length > 1) {
    alcance.value = todas.length > 0 && todas.every((id) => grupo.includes(id)) ? 'todas' : 'varias';
    sedesSel.value = [...grupo];
  } else {
    alcance.value = 'una';
    sedesSel.value = [actual];
  }
  accesoMulti.value = !!p?.accesoMultisede;
};
const elegirAlcance = (v) => {
  alcance.value = v;
  const actual = Number(selectedSede.value);
  if (v === 'una') { sedesSel.value = [actual]; accesoMulti.value = false; }
  else if (v === 'todas') sedesSel.value = sedesDisponibles.value.map((s) => s.id);
  else if (!sedesSel.value.length) sedesSel.value = [actual];
};
const alternarSede = (id) => {
  const n = Number(id);
  sedesSel.value = sedesSel.value.includes(n) ? sedesSel.value.filter((x) => x !== n) : [...sedesSel.value, n];
};
const textoAlcance = (sedes, acceso) => {
  if (!sedes || sedes.length < 2) return '';
  const base = sedes.length === sedesDisponibles.value.length && sedesDisponibles.value.length > 1
    ? 'Todas las sedes' : `${sedes.length} sedes`;
  return acceso ? `${base} · acceso multisede` : base;
};
const copiando = ref(false);
const selectedSede = ref(sessionStorage.getItem('selected_sede_id') || '');
const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const api = `${base}${base.endsWith('/api') ? '' : '/api'}/gym/precios`;
const notify = (message, type = 'info') => toastRef.value?.notify?.(message, type);

const request = async (path = '', options = {}) => {
  const token = sessionStorage.getItem('auth_token');
  if (!token) throw new Error('Inicia sesión nuevamente.');
  const response = await fetch(api + path, {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || Object.values(data.errors || {}).flat().join(' ') || `Error ${response.status}`);
  }
  return data;
};

const PERIODOS = ['Diario', 'Semanal', 'Quincenal', 'Mensual'];
const periodoLabel = (p) => ({
  Diario: currentLang.value === 'en' ? 'Day visit' : 'Visita (1 día)',
  Semanal: currentLang.value === 'en' ? 'Weekly' : 'Semanal',
  Quincenal: currentLang.value === 'en' ? 'Biweekly' : 'Quincenal',
  Mensual: currentLang.value === 'en' ? 'Monthly' : 'Mensual'
})[p] || p;

const duracionTexto = (x) => {
  if (x.Periodo === 'Diario') return currentLang.value === 'en' ? '1 day' : '1 día';
  if (x.Periodo === 'Semanal') return currentLang.value === 'en' ? '1 week' : '1 semana';
  if (x.Periodo === 'Quincenal') return currentLang.value === 'en' ? '1 fortnight' : '1 quincena';
  if (x.Cantidad_Meses) return `${x.Cantidad_Meses} ${Number(x.Cantidad_Meses) === 1 ? t('month') : t('months')}`;
  return '';
};

const preciosSistema = computed(() =>
  registros.value
    .filter((x) => x.Periodo !== 'Promocion')
    .map((x) => ({
      id: x.ID_Precio,
      concepto: x.Nombre_Paquete,
      monto: Number(x.Precio),
      duracion: duracionTexto(x),
      periodo: x.Periodo,
      meses: x.Cantidad_Meses,
      estado: x.Estado_Paquete,
      codigo: x.Codigo_Paquete || '',
      fija: !!x.Reserva_Fija,
      clases: x.Clases_Incluidas === true ? 'si' : x.Clases_Incluidas === false ? 'no' : 'auto',
      limitePases: Number(x.Limite_Pases) > 0 ? Number(x.Limite_Pases) : null,
      periodoPases: x.Periodo_Pases || 'ciclo',
      sedesGrupo: x.Sedes_Grupo || [],
      accesoMultisede: !!x.Acceso_Multisede
    }))
    .sort((a, b) => PERIODOS.indexOf(a.periodo) - PERIODOS.indexOf(b.periodo))
);

const promociones = computed(() =>
  registros.value
    .filter((x) => x.Periodo === 'Promocion')
    .map((x) => ({
      id: x.ID_Precio,
      nombre: x.Nombre_Paquete,
      meses: Number(x.Cantidad_Meses || 1),
      personas: Math.max(1, Number(x.Cantidad_Personas || 1)),
      precio: Number(x.Precio),
      sedesGrupo: x.Sedes_Grupo || [],
      accesoMultisede: false
    }))
);

const { page: promoPage, pageSize: promoPageSize, items: promoItems } = usePagination(promociones);
const { page: pricePage, pageSize: pricePageSize, items: priceItems } = usePagination(preciosSistema);


const formatCurrency = (value) =>
  new Intl.NumberFormat(regionActual(), {
    style: 'currency', currency: monedaActual(), currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2
  }).format(Number(value || 0));

const precioPorMes = (p) => Number(p.precio || 0) / Math.max(1, Number(p.meses || 1)) / Math.max(1, Number(p.personas || 1));

const textoClases = (id) => ({
  si: { es: 'El socio reserva clases semanales sin costo. Los eventos con precio de entrada se cobran siempre.', en: 'Members book weekly classes for free. Events with an entry price are always charged.' },
  no: { es: 'Cada clase se paga: precio de la clase o, si no tiene, tu tarifa de visita (Diario). El socio paga en línea o en recepción.', en: 'Each class is paid: the class price or, if none, your visit (daily) rate. Members pay online or at the front desk.' }
}[id] || { es: 'Lugar fijo: incluidas. Visita (Diario): con cuota. Otras tarifas: incluidas, salvo clases con precio propio.', en: 'Fixed seat: included. Visit (daily): paid. Other rates: included, except classes with their own price.' });

// Con "Incluidas": reservas sin costo ilimitadas o un número de pases por período.
const PERIODOS_PASES = [
  { id: 'ciclo', es: 'Por ciclo de la tarifa', en: 'Per rate cycle', corto: { es: 'por ciclo', en: 'per cycle' } },
  { id: 'semana', es: 'Por semana', en: 'Per week', corto: { es: 'por semana', en: 'per week' } },
  { id: 'mes', es: 'Por mes', en: 'Per month', corto: { es: 'por mes', en: 'per month' } }
];
const periodoPasesCorto = (id) => {
  const p = PERIODOS_PASES.find((x) => x.id === id) || PERIODOS_PASES[0];
  return tx(p.corto.es, p.corto.en);
};
// Duración del ciclo de la tarifa en texto, para explicar cuándo se renuevan los pases.
const cicloTexto = (f) => {
  if (f.periodo === 'Diario') return tx('1 día', '1 day');
  if (f.periodo === 'Semanal') return tx('1 semana', '1 week');
  if (f.periodo === 'Quincenal') return tx('1 quincena', '1 fortnight');
  const m = Math.max(1, Number(f.meses) || 1);
  return `${m} ${m === 1 ? t('month') : t('months')}`;
};
const resumenPases = computed(() => {
  const f = modalConfig.form;
  if (f.pasesModo !== 'limite') {
    return tx('Sin límite: el socio reserva todas las clases que quiera mientras su membresía esté vigente.', 'Unlimited: members book as many classes as they want while their membership is active.');
  }
  const n = Math.max(1, Number(f.limitePases) || 1);
  const cuando = f.periodoPases === 'semana' ? tx('cada semana (lunes a domingo)', 'every week (Monday to Sunday)')
    : f.periodoPases === 'mes' ? tx('cada mes calendario', 'every calendar month')
      : tx(`en cada ciclo de su tarifa (${cicloTexto(f)}, contado hasta su vencimiento)`, `in each rate cycle (${cicloTexto(f)}, counted up to its expiry)`);
  return tx(
    `Hasta ${n} ${n === 1 ? 'reserva' : 'reservas'} sin costo ${cuando}. Al agotarlas, cada reserva se cobra con la cuota de la clase o tu tarifa de visita. Si cancela a tiempo, recupera el pase.`,
    `Up to ${n} free ${n === 1 ? 'booking' : 'bookings'} ${cuando}. Once used up, each booking is charged the class fee or your visit rate. Cancelling in time returns the pass.`
  );
});
// Texto corto de clases para la tarjeta de la tarifa.
const chipClases = (p) => {
  if (p.clases === 'no') return tx('Clases con cuota', 'Paid classes');
  if (p.clases !== 'si') return '';
  return p.limitePases
    ? tx(`${p.limitePases} ${p.limitePases === 1 ? 'pase' : 'pases'} ${periodoPasesCorto(p.periodoPases)}`, `${p.limitePases} ${p.limitePases === 1 ? 'pass' : 'passes'} ${periodoPasesCorto(p.periodoPases)}`)
    : tx('Clases ilimitadas', 'Unlimited classes');
};

const formVacio = (periodo = 'Mensual') => ({
  id: null, nombre: '', meses: 1, personas: 1, precio: '', concepto: '', monto: '', duracion: '', periodo, codigo: '', fija: false, clases: 'auto',
  pasesModo: 'ilimitadas', limitePases: 8, periodoPases: 'ciclo'
});
const modalConfig = reactive({ isOpen: false, type: 'precio', title: '', isNew: true, form: formVacio() });
const deleteModalConfig = reactive({ isOpen: false, idItemToDelete: null, tipo: 'promo', nombre: '', sedesGrupo: [], todasSedes: false });
// La tarifa pertenece a un grupo de varias sucursales (solo el propietario puede retirarla en todas).
const deleteEnGrupo = computed(() => esPropietario.value && deleteModalConfig.sedesGrupo.length > 1);
const eliminando = ref(false);

const obtenerPrecios = async () => {
  if (!selectedSede.value) { registros.value = []; return; }
  loading.value = true;
  try {
    const data = await request(`?sede_id=${encodeURIComponent(selectedSede.value)}`);
    registros.value = Array.isArray(data) ? data : data.data || [];
  } catch (e) {
    notify(textoSeguro(e), 'error');
  } finally {
    loading.value = false;
  }
};

// Lo que se lee en la tarjeta: la misma vista sirve para la lista y para la muestra del formulario.
const periodoCorto = (p) => (p === 'Diario' ? tx('Por visita', 'Per visit') : periodoLabel(p));
const detalleClases = (x) => {
  if (x.clases === 'si') return chipClases(x);
  const conCuota = x.clases === 'no' || (x.periodo === 'Diario' && !x.fija);
  return conCuota ? tx('Las clases se pagan aparte', 'Classes are paid separately') : tx('Clases incluidas', 'Classes included');
};
const vistaTarifa = (x) => ({
  nombre: x.concepto,
  precio: formatCurrency(x.monto),
  tipo: periodoCorto(x.periodo),
  por: x.duracion && x.periodo !== 'Diario' ? tx(`por ${x.duracion}`, `per ${x.duracion}`) : '',
  codigo: x.codigo ? x.codigo.toUpperCase() : '',
  detalles: [
    detalleClases(x),
    x.fija ? tx('Lugar fijo en clases', 'Fixed class seat') : '',
    textoAlcance(x.sedesGrupo, x.accesoMultisede),
  ].filter(Boolean),
});
const vistaPromo = (p) => {
  const meses = Math.max(1, Number(p.meses) || 1);
  const personas = Math.max(1, Number(p.personas) || 1);
  const alMes = formatCurrency(precioPorMes({ ...p, meses, personas }));
  return {
    nombre: p.nombre,
    precio: formatCurrency(p.precio),
    tipo: tx('Promoción', 'Promotion'),
    por: tx('en total', 'in total'),
    destacada: true,
    nota: meses > 1 || personas > 1
      ? (personas > 1 ? tx(`Sale en ${alMes} al mes por persona`, `${alMes} a month per person`) : tx(`Sale en ${alMes} al mes`, `${alMes} a month`))
      : '',
    detalles: [
      `${meses} ${meses === 1 ? t('month') : t('months')}`,
      `${personas} ${personas === 1 ? t('person') : t('persons')}`,
      textoAlcance(p.sedesGrupo, false),
    ].filter(Boolean),
  };
};
const muestra = computed(() => {
  const f = modalConfig.form;
  const sedesGrupo = alcance.value === 'una' ? [] : sedesSel.value;
  if (modalConfig.type === 'promo') {
    return vistaPromo({ nombre: f.nombre || tx('Nombre de la promoción', 'Promotion name'), meses: f.meses, personas: f.personas, precio: f.precio, sedesGrupo });
  }
  return vistaTarifa({
    concepto: f.concepto || tx('Nombre de la tarifa', 'Rate name'), monto: f.monto, periodo: f.periodo, codigo: f.codigo, fija: f.fija, clases: f.clases,
    duracion: cicloTexto(f), limitePases: f.pasesModo === 'limite' ? Number(f.limitePases) || 1 : null, periodoPases: f.periodoPases, sedesGrupo, accesoMultisede: accesoMulti.value,
  });
});
const opcionesClases = computed(() => [
  { valor: 'auto', texto: tx('Automático', 'Automatic'), detalle: tx('Incluidas, salvo en visitas y clases con precio propio.', 'Included, except for visits and classes with their own price.') },
  { valor: 'si', texto: tx('Incluidas', 'Included'), detalle: tx('El socio reserva sin pagar más.', 'Members book at no extra cost.') },
  { valor: 'no', texto: tx('Se pagan aparte', 'Paid separately'), detalle: tx('Cada clase se cobra.', 'Every class is charged.') },
]);


const abrirModalAgregarPromo = () => {
  resetAlcance();
  Object.assign(modalConfig, { isOpen: true, type: 'promo', title: 'Nueva promoción', isNew: true, form: formVacio('Promocion') });
};
const abrirModalEditarPromocion = (p) => {
  resetAlcance(p);
  Object.assign(modalConfig, {
    isOpen: true, type: 'promo', title: `Editar: ${p.nombre}`, isNew: false,
    form: { ...formVacio('Promocion'), id: p.id, nombre: p.nombre, meses: p.meses, personas: p.personas || 1, precio: p.precio }
  });
};
const abrirModalAgregarPrecio = (periodo = 'Mensual') => {
  resetAlcance();
  Object.assign(modalConfig, {
    isOpen: true, type: 'precio', title: periodo === 'Diario' ? 'Agregar tarifa de visita' : 'Agregar tarifa', isNew: true,
    form: formVacio(periodo)
  });
};
const abrirModalEditarPrecio = (p) => {
  resetAlcance(p);
  Object.assign(modalConfig, {
    isOpen: true, type: 'precio', title: `Editar: ${p.concepto}`, isNew: false,
    form: { ...formVacio(p.periodo), id: p.id, meses: p.meses || 1, concepto: p.concepto, monto: p.monto, duracion: p.duracion, codigo: p.codigo || '', fija: !!p.fija, clases: p.clases || 'auto',
      pasesModo: p.limitePases ? 'limite' : 'ilimitadas', limitePases: p.limitePases || 8, periodoPases: p.periodoPases || 'ciclo' }
  });
};



const cerrarModal = () => {
  if (!saving.value) modalConfig.isOpen = false;
  aplicarTodas.value = false;
};

const guardarDatos = async () => {
  if (saving.value) return;
  if (!selectedSede.value) { notify('Selecciona una sucursal.', 'error'); return; }
  const f = modalConfig.form;
  const promo = modalConfig.type === 'promo';
  const periodo = promo ? 'Promocion' : f.periodo;
  const payload = {
    sede_id: Number(selectedSede.value),
    Nombre_Paquete: String(promo ? f.nombre : f.concepto).trim(),
    Precio: Number(promo ? f.precio : f.monto),
    Periodo: periodo,
    Cantidad_Meses: periodo === 'Semanal' || periodo === 'Diario'
      ? null
      : Number(promo ? f.meses : (periodo === 'Mensual' ? f.meses : 1)),
    Cantidad_Personas: promo ? Math.max(1, Math.floor(Number(f.personas)) || 1) : null,
    Estado_Paquete: 'Activo',
    aplicar_todas: aplicarTodas.value,
    // Clases semanales: código que se anota en la lista y si la tarifa puede tener lugar fijo.
    codigo_paquete: promo ? '' : String(f.codigo || '').trim().toUpperCase(),
    reserva_fija: !promo && !!f.fija,
    // Reservas del socio desde la app: si la tarifa incluye clases y eventos sin costo.
    clases_incluidas: promo ? 'auto' : (f.clases || 'auto'),
    // Con "Incluidas": límite de pases (null = ilimitadas) y período en que se cuentan.
    limite_pases: !promo && f.clases === 'si' && f.pasesModo === 'limite' ? Math.floor(Number(f.limitePases)) : null,
    periodo_pases: !promo && f.clases === 'si' && f.pasesModo === 'limite' ? (f.periodoPases || 'ciclo') : null
  };
  if (payload.limite_pases !== null && !(payload.limite_pases >= 1 && payload.limite_pases <= 999)) {
    notify(tx('Indica cuántos pases incluye la tarifa (de 1 a 999).', 'Set how many passes the rate includes (1 to 999).'), 'error');
    return;
  }
  if (esPropietario.value) {
    if (alcance.value === 'varias' && !sedesSel.value.length) { notify('Selecciona al menos una sucursal.', 'error'); return; }
    payload.alcance = alcance.value;
    if (alcance.value === 'varias') payload.sedes = sedesSel.value;
    payload.acceso_multisede = !promo && alcance.value !== 'una' && accesoMulti.value;
    if (payload.acceso_multisede && alcance.value === 'varias' && sedesSel.value.length < 2) {
      notify('Para dar acceso en varias sucursales selecciona dos o más.', 'error'); return;
    }
  }
  if (!payload.Nombre_Paquete || !Number.isFinite(payload.Precio) || payload.Precio < 0) {
    notify('Ingresa un nombre y precio válido.', 'error');
    return;
  }
  saving.value = true;
  try {
    await request(modalConfig.isNew ? '' : `/${f.id}`, {
      method: modalConfig.isNew ? 'POST' : 'PUT',
      body: JSON.stringify(payload)
    });
    const eraNuevo = modalConfig.isNew;
    modalConfig.isOpen = false;
    aplicarTodas.value = false;
    await obtenerPrecios();
    notify(eraNuevo ? 'Tarifa registrada correctamente.' : 'Tarifa actualizada correctamente.', 'success');
  } catch (e) {
    notify(textoSeguro(e), 'error');
  } finally {
    saving.value = false;
  }
};

const copyModalOpen = ref(false);
const abrirModalCopiar = () => {
  if (!selectedSede.value) return notify('Selecciona una sucursal.', 'error');
  copyModalOpen.value = true;
};
const cerrarModalCopiar = () => { if (!copiando.value) copyModalOpen.value = false; };
const copiarConfiguracion = async () => {
  if (copiando.value) return;
  if (!selectedSede.value) return notify('Selecciona una sucursal.', 'error');
  copiando.value = true;
  try {
    const r = await request('/copiar-sedes', { method: 'POST', body: JSON.stringify({ sede_id: Number(selectedSede.value) }) });
    copyModalOpen.value = false;
    notify(r.message || 'Configuración copiada a todas las sucursales.', 'success');
  } catch (e) {
    notify(textoSeguro(e), 'error');
  } finally {
    copiando.value = false;
  }
};

const abrirEliminar = (tipo, item) => Object.assign(deleteModalConfig, {
  isOpen: true, idItemToDelete: item.id, tipo,
  nombre: tipo === 'promo' ? item.nombre : item.concepto,
  sedesGrupo: (item.sedesGrupo || []).map(Number),
  todasSedes: esPropietario.value && (item.sedesGrupo || []).length > 1
});
const confirmarEliminarPromocion = (p) => abrirEliminar('promo', p);
const confirmarEliminarPrecio = (p) => abrirEliminar('precio', p);
const cerrarEliminar = () => { if (!eliminando.value) deleteModalConfig.isOpen = false; };
const ejecutarEliminacion = async () => {
  if (eliminando.value) return;
  eliminando.value = true;
  try {
    const todas = deleteEnGrupo.value && deleteModalConfig.todasSedes ? '&todas_sedes=1' : '';
    const r = await request(`/${deleteModalConfig.idItemToDelete}?sede_id=${encodeURIComponent(selectedSede.value)}${todas}`, { method: 'DELETE' });
    const eraPromo = deleteModalConfig.tipo === 'promo';
    deleteModalConfig.isOpen = false;
    await obtenerPrecios();
    notify(r.message || (eraPromo ? 'Promoción eliminada correctamente.' : 'Tarifa eliminada correctamente.'), 'success');
  } catch (e) {
    notify(textoSeguro(e), 'error');
  } finally {
    eliminando.value = false;
  }
};

const handleLangChange = (e) => {
  const nuevo = e?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};
const handleBranchChange = () => {
  selectedSede.value = sessionStorage.getItem('selected_sede_id') || '';
  void obtenerPrecios();
};

onMounted(() => {
  currentLang.value = leerIdiomaRol();
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('sahwa:branch-changed', handleBranchChange);
  if (!selectedSede.value) {
    try {
      const account = JSON.parse(sessionStorage.getItem('gym_account') || '{}');
      selectedSede.value = String((account.usuario || account).sedes?.[0]?.ID_Sede || '');
      if (selectedSede.value) sessionStorage.setItem('selected_sede_id', selectedSede.value);
    } catch { /* sin sede en sesión */ }
  }
  void obtenerPrecios();
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('sahwa:branch-changed', handleBranchChange);
});
</script>

<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="commercial-page">
      <FfEncabezado
        id="tutorial-step-0"
        icono="etiqueta"
        :ruta="$tx('Administración / Precios', 'Administration / Pricing')"
        :titulo="t('commercialTitle')"
        :acento="t('commercialHighlight')"
        :detalle="$tx('Tarifas, visitas y promociones de esta sede.', 'Plans, day passes and promotions for this branch.')"
      >
        <FfButton @click="abrirModalAgregarPromo">
          <template #icono><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></template>
          {{ t('newPromotion') }}
        </FfButton>
      </FfEncabezado>

      <!-- TARIFAS: lo que se cobra todos los días, primero y con el precio grande. -->
      <section class="pr-seccion" id="tutorial-step-2">
        <header class="pr-cab">
          <div>
            <h2>{{ t('pricesSection') }}<span v-if="preciosSistema.length">{{ preciosSistema.length }}</span></h2>
            <p>{{ tx('Lo que paga un socio por visita, semana, quincena o mes.', 'What a member pays per visit, week, fortnight or month.') }}</p>
          </div>
          <FfButton variante="secundario" tamano="sm" @click="abrirModalAgregarPrecio()">{{ tx('Agregar tarifa', 'Add rate') }}</FfButton>
        </header>
        <EstadoVista v-if="loading" estado="cargando" compacto :titulo="tx('Cargando tarifas…', 'Loading rates…')" />
        <EstadoVista
          v-else-if="!preciosSistema.length"
          estado="vacio"
          compacto
          :titulo="tx('No hay tarifas registradas en esta sucursal.', 'No rates registered for this branch.')"
          :detalle="tx('Agrega una tarifa de visita, semanal o mensual para comenzar.', 'Add a visit, weekly or monthly rate to get started.')"
        />
        <template v-else>
          <AppPagination v-if="preciosSistema.length > 12" v-model:page="pricePage" v-model:page-size="pricePageSize" :total="preciosSistema.length" :lang="currentLang" :scroll-top="false" />
          <ul class="pr-lista">
            <li v-for="precio in priceItems" :key="precio.id">
              <TarjetaTarifa v-bind="vistaTarifa(precio)">
                <button type="button" class="pr-editar" :aria-label="`${t('edit')}: ${precio.concepto}`" @click="abrirModalEditarPrecio(precio)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg><span>{{ t('edit') }}</span></button>
                <button type="button" class="pr-borrar" :aria-label="`${t('delete')}: ${precio.concepto}`" :disabled="eliminando && deleteModalConfig.idItemToDelete === precio.id" @click="confirmarEliminarPrecio(precio)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button>
              </TarjetaTarifa>
            </li>
          </ul>
        </template>
      </section>

      <section class="pr-seccion" id="tutorial-step-1">
        <header class="pr-cab">
          <div>
            <h2>{{ t('promotionsSection') }}<span v-if="promociones.length">{{ promociones.length }}</span></h2>
            <p>{{ tx('Paquetes de varios meses o para compartir.', 'Multi-month or shared packages.') }}</p>
          </div>
        </header>
        <EstadoVista v-if="!loading && !promociones.length" estado="vacio" compacto :titulo="t('noPromotions')" :detalle="t('noPromotionsSub')">
          <FfButton variante="secundario" tamano="sm" @click="abrirModalAgregarPromo">{{ t('addPromotion') }}</FfButton>
        </EstadoVista>
        <template v-else>
          <AppPagination v-if="promociones.length > 12" v-model:page="promoPage" v-model:page-size="promoPageSize" :total="promociones.length" :lang="currentLang" :scroll-top="false" />
          <ul class="pr-lista">
            <li v-for="promo in promoItems" :key="promo.id">
              <TarjetaTarifa v-bind="vistaPromo(promo)">
                <button type="button" class="pr-editar" :aria-label="`${t('edit')}: ${promo.nombre}`" @click="abrirModalEditarPromocion(promo)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg><span>{{ t('edit') }}</span></button>
                <button type="button" class="pr-borrar" :aria-label="`${t('delete')}: ${promo.nombre}`" @click="confirmarEliminarPromocion(promo)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button>
              </TarjetaTarifa>
            </li>
          </ul>
        </template>
      </section>

      <aside class="pr-copiar">
        <p><strong>{{ tx('Cada sucursal tiene sus precios.', 'Each branch has its own prices.') }}</strong> {{ tx('Si quieres los mismos en todas, cópialos desde aquí.', 'To use the same ones everywhere, copy them from here.') }}</p>
        <FfButton variante="secundario" tamano="sm" :disabled="copiando || loading" @click="abrirModalCopiar">{{ tx('Copiar a todas las sedes', 'Copy to all branches') }}</FfButton>
      </aside>
    </main>

    <Teleport to="body"><transition name="pop">
      <div v-if="modalConfig.isOpen" class="modal-wrapper ff-layer" @click.self="cerrarModal">
        <div class="custom-modal-card ffm modal-wide pricing-modal" role="dialog" aria-modal="true" aria-labelledby="pricing-modal-title">
          <header class="ffm-head">
            <div class="ffm-icon">
              <svg v-if="modalConfig.type === 'promo'" viewBox="0 0 24 24"><path d="M20.59 13.41 12 22l-9-9V3h10l7.59 7.59a2 2 0 0 1 0 2.82Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>
              <svg v-else viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7 15h3"/></svg>
            </div>
            <div class="ffm-titles">
              <h3 id="pricing-modal-title">{{ modalConfig.title }}</h3>
              <p class="ffm-sub">{{ modalConfig.type === 'promo' ? tx('Un paquete con precio especial.', 'A package with a special price.') : tx('Lo que paga el socio y lo que incluye.', 'What members pay and what is included.') }}</p>
            </div>
            <button type="button" class="ffm-close" :aria-label="tx('Cerrar', 'Close')" :disabled="saving" @click="cerrarModal">×</button>
          </header>
          <form id="pricing-modal-form" class="ffm-body pm" @submit.prevent="guardarDatos">
            <!-- Celular: la muestra se resume en un renglón que acompaña al bajar -->
            <div class="pm-resumen" aria-live="polite">
              <span><strong>{{ muestra.nombre }}</strong><small>{{ [muestra.tipo, ...muestra.detalles.slice(0, 2)].join(' · ') }}</small></span>
              <b>{{ muestra.precio }}</b>
            </div>
            <aside class="pm-muestra">
              <span>{{ tx('Así se verá', 'Preview') }}</span>
              <TarjetaTarifa v-bind="muestra" />
            </aside>

            <div class="pm-campos">
              <template v-if="modalConfig.type === 'promo'">
                <section class="pm-bloque">
                  <FfField id="pm-nombre" v-model="modalConfig.form.nombre" :label="tx('Nombre de la promoción', 'Promotion name')" :placeholder="t('promoNamePlaceholder')" required />
                  <label class="pm-precio" for="pm-precio">
                    <span>{{ tx('Precio total del paquete', 'Total package price') }}</span>
                    <div class="ff-field-box"><b>{{ simboloMoneda() }}</b><input id="pm-precio" v-model="modalConfig.form.precio" type="number" inputmode="decimal" placeholder="0" min="0" step="0.01" required /><em>MXN</em></div>
                  </label>
                </section>
                <section class="pm-bloque">
                  <FfCantidad v-model="modalConfig.form.meses" :titulo="tx('¿Cuántos meses dura?', 'How many months?')" :rapidos="[1, 3, 6, 12]" :texto="(n) => `${n} ${n === 1 ? t('month') : t('months')}`" />
                </section>
                <section class="pm-bloque">
                  <FfCantidad v-model="modalConfig.form.personas" :titulo="tx('¿Para cuántas personas?', 'For how many people?')" :max="20" :rapidos="[1, 2, 3, 4]" />
                  <p class="pm-nota">{{ tx('El precio se reparte entre todas las personas.', 'The price is split between everyone.') }}</p>
                </section>
              </template>

              <template v-else>
                <section class="pm-bloque">
                  <h4>{{ tx('¿Cada cuánto se paga?', 'How often is it paid?') }}</h4>
                  <FfOpciones v-model="modalConfig.form.periodo" :etiqueta="tx('Tipo de tarifa', 'Rate type')" :opciones="PERIODOS.map((p) => ({ valor: p, texto: periodoCorto(p) }))" />
                  <p v-if="modalConfig.form.periodo === 'Diario'" class="pm-nota">{{ tx('Se cobra por entrar un día, sin membresía.', 'Charged for a single-day entry, no membership.') }}</p>
                  <FfCantidad v-if="modalConfig.form.periodo === 'Mensual'" v-model="modalConfig.form.meses" :titulo="tx('Meses que cubre', 'Months covered')" />
                </section>

                <section class="pm-bloque">
                  <div class="pm-nombre">
                    <FfField id="pm-concepto" v-model="modalConfig.form.concepto" :label="tx('Nombre', 'Name')" :maxlength="120" :placeholder="modalConfig.form.periodo === 'Diario' ? tx('Ej. Visita de un día', 'E.g. One-day visit') : t('conceptPlaceholder')" required />
                    <FfField id="pm-codigo" v-model="modalConfig.form.codigo" class="pm-siglas" :label="tx('Siglas', 'Initials')" :maxlength="6" :placeholder="tx('Ej. FA', 'E.g. FA')" />
                  </div>
                  <label class="pm-precio" for="pm-monto">
                    <span>{{ tx('Precio', 'Price') }}</span>
                    <div class="ff-field-box"><b>{{ simboloMoneda() }}</b><input id="pm-monto" v-model="modalConfig.form.monto" type="number" inputmode="decimal" placeholder="0" min="0" step="0.01" required /><em>MXN</em></div>
                  </label>
                  <p class="pm-nota">{{ tx('Las siglas aparecen junto al nombre del socio en la lista de cada clase. Puedes dejarlas vacías.', 'The initials appear next to the member name in each class list. You can leave them empty.') }}</p>
                </section>

                <section class="pm-bloque">
                  <h4>{{ tx('¿Incluye clases?', 'Are classes included?') }}</h4>
                  <FfOpciones v-model="modalConfig.form.clases" :etiqueta="tx('Clases al reservar desde la app', 'Classes booked from the app')" :opciones="opcionesClases" />
                  <p v-if="modalConfig.form.clases !== 'auto'" class="pm-nota">{{ tx(textoClases(modalConfig.form.clases).es, textoClases(modalConfig.form.clases).en) }}</p>

                  <!-- Solo con "Incluidas": sin límite o un número de pases por período. -->
                  <div v-if="modalConfig.form.clases === 'si'" class="pm-pases">
                    <FfOpciones v-model="modalConfig.form.pasesModo" :etiqueta="tx('Pases incluidos', 'Included passes')" :opciones="[{ valor: 'ilimitadas', texto: tx('Sin límite', 'Unlimited') }, { valor: 'limite', texto: tx('Un número de pases', 'A number of passes') }]" />
                    <template v-if="modalConfig.form.pasesModo === 'limite'">
                      <FfCantidad v-model="modalConfig.form.limitePases" :titulo="tx('¿Cuántos pases?', 'How many passes?')" :max="999" :rapidos="[4, 8, 12, 16, 20]" />
                      <FfOpciones v-model="modalConfig.form.periodoPases" :etiqueta="tx('Cada cuánto se renuevan los pases', 'How often passes renew')" :opciones="PERIODOS_PASES.map((op) => ({ valor: op.id, texto: tx(op.es, op.en) }))" />
                    </template>
                    <p class="pm-nota">{{ resumenPases }}</p>
                  </div>

                  <label class="aj-fila aj-interruptor">
                    <span>
                      <strong class="aj-titulo">{{ tx('Puede tener lugar fijo', 'Can have a fixed seat') }}</strong>
                      <small class="aj-nota">{{ tx('Su lugar en la clase se guarda cada semana y no se cobra aparte, mientras la membresía esté vigente.', 'The class seat is kept every week at no extra charge while the membership is active.') }}</small>
                    </span>
                    <input v-model="modalConfig.form.fija" type="checkbox" role="switch" />
                    <i aria-hidden="true"></i>
                  </label>
                </section>
              </template>

              <section v-if="esPropietario && sedesDisponibles.length > 1" class="pm-bloque">
                <h4>{{ tx('¿En qué sucursales?', 'In which branches?') }}</h4>
                <FfOpciones
                  :model-value="alcance"
                  :etiqueta="tx('Aplica en sucursales', 'Applies to branches')"
                  :opciones="[{ valor: 'una', texto: tx('Solo esta', 'This one') }, { valor: 'varias', texto: tx('Elegir', 'Choose') }, { valor: 'todas', texto: tx('Todas', 'All') }]"
                  @cambio="elegirAlcance"
                />
                <div v-if="alcance === 'varias'" class="pm-sedes">
                  <label v-for="s in sedesDisponibles" :key="s.id"><input type="checkbox" :checked="sedesSel.includes(s.id)" @change="alternarSede(s.id)" /><span>{{ s.nombre }}</span></label>
                </div>
                <label v-if="modalConfig.type === 'precio' && alcance !== 'una'" class="aj-fila aj-interruptor">
                  <span>
                    <strong class="aj-titulo">{{ tx('El socio puede entrar en todas ellas', 'The member can enter all of them') }}</strong>
                    <small class="aj-nota">{{ tx('Una sola membresía, válida en cada sucursal elegida. Los cobros se guardan por sucursal.', 'One membership, valid in every selected branch. Payments are kept per branch.') }}</small>
                  </span>
                  <input v-model="accesoMulti" type="checkbox" role="switch" />
                  <i aria-hidden="true"></i>
                </label>
              </section>
            </div>
          </form>
          <footer class="ffm-foot">
            <button type="button" class="btn-secondary" :disabled="saving" @click="cerrarModal">{{ t('btnCancel') }}</button>
            <button type="submit" form="pricing-modal-form" class="btn-primary" :disabled="saving">
              <span v-if="saving" class="btn-spinner"></span>
              {{ t('btnSave') }}
            </button>
          </footer>
        </div>
      </div>
    </transition></Teleport>

    <Teleport to="body"><transition name="pop">
      <div v-if="copyModalOpen" class="modal-wrapper ff-layer" @click.self="cerrarModalCopiar">
        <div class="custom-modal-card copy-modal ffm" role="dialog" aria-modal="true" aria-labelledby="copy-modal-title">
          <header class="ffm-head">
            <div class="ffm-icon">
              <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </div>
            <div class="ffm-titles">
              <h3 id="copy-modal-title">{{ tx('Copiar a todas las sucursales', 'Copy to all branches') }}</h3>
              <p class="ffm-sub">{{ tx('Vas a replicar la configuración comercial de esta sede en el resto de tus sucursales.', 'You are about to replicate this branch\'s pricing setup across your other branches.') }}</p>
            </div>
            <button type="button" class="ffm-close" :aria-label="tx('Cerrar', 'Close')" :disabled="copiando" @click="cerrarModalCopiar">×</button>
          </header>
          <div class="ffm-body">
          <ul class="copy-steps">
            <li><span class="step-dot">1</span><div><strong>{{ tx('Se copian', 'Copied') }}</strong><small>{{ tx('Las tarifas (incluida la visita por día) y promociones activas de esta sede.', 'This branch\'s rates (including day visits) and active promotions.') }}</small></div></li>
            <li><span class="step-dot">2</span><div><strong>{{ tx('Se actualizan', 'Updated') }}</strong><small>{{ tx('Las configuraciones que ya tengan el mismo nombre en otra sucursal.', 'Settings with the same name in another branch.') }}</small></div></li>
            <li><span class="step-dot">3</span><div><strong>{{ tx('Se conservan', 'Kept') }}</strong><small>{{ tx('Los precios con otros nombres no se modifican.', 'Prices with other names are not changed.') }}</small></div></li>
          </ul>
          </div>
          <div class="ffm-foot">
            <button type="button" class="btn-secondary" :disabled="copiando" @click="cerrarModalCopiar">{{ tx('Cancelar', 'Cancel') }}</button>
            <button type="button" class="btn-primary copy-confirm" :disabled="copiando" @click="copiarConfiguracion">
              <span v-if="copiando" class="btn-spinner"></span>
              {{ copiando ? tx('Copiando...', 'Copying...') : tx('Copiar configuración', 'Copy settings') }}
            </button>
          </div>
        </div>
      </div>
    </transition></Teleport>

    <Teleport to="body"><transition name="pop">
      <div v-if="deleteModalConfig.isOpen" class="modal-wrapper ff-layer" @click.self="cerrarEliminar" @keydown.esc="cerrarEliminar">
        <div class="custom-modal-card delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="pm-del-title">
          <div class="warning-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="22" height="22" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>
          </div>
          <h3 id="pm-del-title">{{ deleteModalConfig.tipo === 'promo' ? t('deleteModalTitle') : tx('¿Eliminar tarifa?', 'Delete rate?') }}</h3>
          <p class="delete-name">{{ deleteModalConfig.nombre }}</p>
          <p class="delete-msg">{{ deleteModalConfig.tipo === 'promo' ? t('deletePromoMsg')
            : tx('Dejará de aparecer para nuevos registros y pagos. Si algún cliente ya la tiene, se conserva en su historial y su membresía no cambia.',
                 'It will no longer be offered for new sign-ups or payments. Clients who already have it keep it in their history and their membership does not change.') }}</p>
          <div v-if="deleteEnGrupo" class="delete-scope">
            <strong>{{ tx(`Aplica en ${deleteModalConfig.sedesGrupo.length} sucursales`, `Applies to ${deleteModalConfig.sedesGrupo.length} branches`) }}</strong>
            <label class="scope-item">
              <input type="checkbox" v-model="deleteModalConfig.todasSedes" :disabled="eliminando" />
              <span>{{ tx('Eliminarla también en las demás sucursales', 'Also delete it in the other branches') }}</span>
            </label>
            <small v-if="!deleteModalConfig.todasSedes" class="field-hint">{{ tx('Solo se quitará de la sucursal actual.', 'It will only be removed from the current branch.') }}</small>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-secondary" :disabled="eliminando" @click="cerrarEliminar">{{ t('btnCancel') }}</button>
            <button type="button" class="btn-danger" :disabled="eliminando" @click="ejecutarEliminacion">{{ eliminando ? (currentLang === 'en' ? 'Processing...' : 'Procesando...') : t('btnConfirm') }}</button>
          </div>
        </div>
      </div>
    </transition></Teleport>
  </component>
</template>

<style scoped src="../../ajustes/ajustes.css"></style>
<style scoped>
* { box-sizing: border-box; }
.commercial-page, .modal-wrapper {
  --accent: var(--color-highlight, #d4d4d4);
  --panel: var(--bg-cards, #121416);
  --input: var(--bg-input, #0c0e10);
  --text: var(--color-texto-general, #e5e7eb);
  --title: var(--color-titulos, #ffffff);
  --muted: color-mix(in srgb, var(--text) 62%, transparent);
  --line: color-mix(in srgb, var(--text) 15%, transparent);
  --line-soft: color-mix(in srgb, var(--text) 9%, transparent);
  --green: var(--ui-success);
  --violet: var(--ff-tono-coral);
  --orange: color-mix(in srgb, var(--ff-tono-naranja) 80%, #000);
  --cyan: var(--ui-accent);
  --red: var(--ui-danger);
}
.commercial-page {
  width: 100%;
  max-width: 1450px;
  margin: 0 auto;
  padding: 30px 32px 56px;
  color: var(--text);
  font-family: var(--ff-font-body);
  -webkit-font-smoothing: antialiased;
}
.modal-wrapper {
  position: fixed; z-index: 9999; inset: 0; display: flex; align-items: center;
  justify-content: center; padding: 16px; background: rgba(0, 0, 0, .72);
  backdrop-filter: blur(4px); font-family: var(--ff-font-body);
}
.custom-modal-card {
  position: relative; width: 100%; max-width: 430px; max-height: calc(100dvh - 32px);
  overflow-y: auto; padding: 28px 26px 24px; border: 1px solid var(--line);
  border-radius: 16px; background: var(--panel); color: var(--text);
  box-shadow: 0 28px 70px rgba(0, 0, 0, .55);
}
.custom-modal-card::before {
  content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: linear-gradient(90deg, transparent, var(--accent), transparent);
}
.warning-icon {
  width: 48px; height: 48px; display: flex; align-items: center; justify-content: center;
  margin: 0 auto 14px; border: 1px solid; border-radius: 13px;
}
.custom-modal-card > h3 {
  margin: 0 0 22px; color: var(--title); font-family: var(--ff-font-heading);
  font-size: 1.1rem; font-weight: 600; letter-spacing: .02em; text-align: center;
}
.scope-item { display: flex; gap: 8px; align-items: flex-start; font-size: .8rem; cursor: pointer; }
.scope-item input { margin-top: 3px; }
.field-hint { color: var(--muted); font-size: .64rem; line-height: 1.4; }
@media (max-width: 560px) { .period-tabs.cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.modal-actions { display: flex; gap: 10px; margin-top: 22px; }
.btn-primary, .btn-secondary, .btn-danger {
  flex: 1; min-height: 46px; border-radius: 10px; font-family: var(--ff-font-body);
  font-size: .76rem; font-weight: 700; cursor: pointer;
  transition: background .16s ease, border-color .16s ease, filter .16s ease, transform .16s ease;
}
.btn-primary {
  border: 1px solid var(--accent); background: var(--color-botones, var(--accent));
  color: var(--color-texto-botones, #0a0a0a);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--accent) 20%, transparent);
}
.btn-primary:hover { filter: brightness(1.08); transform: translateY(-1px); }
.btn-secondary { border: 1px solid var(--line); background: transparent; color: var(--text); }
.btn-secondary:hover { background: color-mix(in srgb, var(--text) 6%, transparent); }
.btn-danger {
  border: 1px solid color-mix(in srgb, var(--ui-danger) 70%, #000); background: color-mix(in srgb, var(--ui-danger) 70%, #000); color: #fff;
  box-shadow: 0 6px 16px color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 70%, #000) 22%, transparent);
}
.btn-danger:hover { background: color-mix(in srgb, var(--ui-danger) 60%, #000); transform: translateY(-1px); }
.btn-primary:disabled, .btn-secondary:disabled { opacity: .6; cursor: not-allowed; transform: none; filter: none; }
.btn-spinner {
  display: inline-block; vertical-align: -3px; margin-right: 8px;
  width: 15px; height: 15px; border: 2px solid rgba(255, 255, 255, .35);
  border-top-color: currentColor; border-radius: 50%; animation: spin .7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.delete-modal { max-width: 380px; text-align: center; }
.delete-modal::before { background: linear-gradient(90deg, transparent, var(--red), transparent); }
.warning-icon { border-color: color-mix(in srgb, var(--ui-danger) 26%, transparent); background: color-mix(in srgb, var(--ui-danger) 9%, transparent); color: var(--red); }
.delete-name { margin: -10px auto 12px; max-width: 310px; color: var(--title); font-size: .86rem; font-weight: 650; overflow-wrap: anywhere; }
.delete-scope { display: flex; flex-direction: column; gap: 8px; margin: 14px 0 4px; padding: 12px; border: 1px solid color-mix(in srgb, var(--ui-warning) 30%, transparent); border-radius: 11px; background: color-mix(in srgb, var(--ui-warning) 7%, transparent); text-align: left; }
.delete-scope strong { color: var(--title); font-size: .74rem; }
.delete-msg { max-width: 310px; margin: -8px auto 4px; color: var(--muted); font-size: .74rem; line-height: 1.6; }
.copy-modal { max-width: 440px; }
.copy-steps { display: flex; flex-direction: column; gap: 9px; margin: 0; padding: 0; list-style: none; }
.copy-steps li {
  display: flex; align-items: flex-start; gap: 12px; padding: 12px 13px;
  border: 1px solid var(--line-soft); border-radius: 11px;
  background: color-mix(in srgb, var(--text) 2.5%, transparent);
}
.step-dot {
  width: 24px; height: 24px; flex-shrink: 0; display: grid; place-items: center;
  border: 1px solid color-mix(in srgb, var(--accent) 34%, transparent); border-radius: 8px;
  background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--accent);
  font-family: var(--ff-font-heading); font-size: .72rem; font-weight: 600;
}
.copy-steps strong { display: block; margin-bottom: 2px; color: var(--title); font-size: .76rem; font-weight: 650; }
.copy-steps small { display: block; color: var(--muted); font-size: .68rem; line-height: 1.45; }
.copy-confirm { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
:deep(.notification-container), :deep(.toast-container) {
  width: calc(100% - 32px) !important; max-width: 480px !important;
  left: 50% !important; right: auto !important; transform: translateX(-50%) !important;
}
.btn-primary:focus-visible, .btn-secondary:focus-visible, .btn-danger:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px;
}
.pop-enter-active, .pop-leave-active { transition: opacity .2s ease; }
.pop-enter-active .custom-modal-card, .pop-leave-active .custom-modal-card { transition: transform .2s ease, opacity .2s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; }
.pop-enter-from .custom-modal-card, .pop-leave-to .custom-modal-card { opacity: 0; transform: translateY(10px) scale(.985); }
@media (max-width: 700px) {
  .commercial-page { padding: 20px 18px 40px; }
}
@media (max-width: 560px) {
  .commercial-page { padding: 16px 13px 36px; }
  .custom-modal-card { padding: 22px 18px 20px; }
}
@media (max-width: 380px) {
  .commercial-page { padding: 12px 10px 32px; }
  .modal-actions { flex-direction: column-reverse; }
}
@media (prefers-reduced-motion: reduce) {
  .btn-primary, .btn-secondary, .btn-danger,
  .pop-enter-active, .pop-leave-active, .pop-enter-active .custom-modal-card, .pop-leave-active .custom-modal-card {
    transition: none !important;
  }
  .btn-spinner { animation-duration: 1.6s; }
}
.commercial-page > .ff-enc { margin-bottom: 22px; }
@media (max-width: 640px) { .commercial-page > .ff-enc { margin-bottom: 14px; } }

/* =========================================================
   TARIFAS Y PROMOCIONES
========================================================= */
.pr-seccion { margin-top: 26px; }
.pr-seccion:first-of-type { margin-top: 20px; }
.pr-cab { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.pr-cab h2 { display: flex; align-items: baseline; gap: 10px; margin: 0; color: var(--title); font: 600 1.35rem/1.2 var(--ff-font-heading); }
.pr-cab h2 span { color: var(--muted); font: 600 .95rem var(--ff-font-body); }
.pr-cab p { margin: 4px 0 0; color: var(--muted); font-size: .9rem; line-height: 1.45; }
.pr-cab > :last-child:not(:first-child) { flex: none; }
.pr-copiar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 28px; padding: 16px 18px; border-radius: var(--ui-radius-lg); background: color-mix(in srgb, var(--text) 5%, transparent); }
.pr-copiar p { margin: 0; color: var(--muted); font-size: .9rem; line-height: 1.5; }
.pr-copiar strong { color: var(--text); }
.pr-copiar > :last-child { flex: none; }
@media (max-width: 640px) {
  .pr-copiar { flex-direction: column; align-items: stretch; }
}

.pr-lista { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: 16px; margin: 0; padding: 0; list-style: none; }
.pr-lista > li { min-width: 0; }
.pr-lista button { min-height: 46px; display: inline-flex; align-items: center; justify-content: center; gap: 9px; color: var(--ui-text); font: 600 .94rem var(--ff-font-body); border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: transparent; cursor: pointer; transition: color .16s ease, border-color .16s ease; }
.pr-lista button svg { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.pr-editar { flex: 1; }
.pr-borrar { width: 46px; flex: none; }
.pr-lista .pr-editar:hover { color: var(--ui-accent); border-color: currentColor; }
.pr-lista .pr-borrar:hover:not(:disabled) { color: var(--ui-danger); border-color: currentColor; }
.pr-lista button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }

/* Formulario: preguntas a la izquierda y la tarjeta de muestra a la derecha */
.pricing-modal { max-width: 940px; }
.pm { display: grid; grid-template-columns: minmax(0, 1fr) 290px; align-items: start; gap: 0 28px; }
.pm-muestra { grid-area: 1 / 2; position: sticky; top: 0; }
.pm-muestra > span { display: block; margin-bottom: 9px; color: var(--ui-label); font-size: .88rem; }
.pm-campos { min-width: 0; }
.pm-resumen { display: none; }
.pm-bloque { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; min-width: 0; }
.pm-bloque + .pm-bloque { margin-top: 26px; padding-top: 26px; border-top: 1px solid var(--ui-border); }
.pm-bloque h4 { margin: 0; color: var(--ui-title); font: 600 1.05rem/1.3 var(--ff-font-body); letter-spacing: 0; text-transform: none; }
.pm-nota { margin: 0; color: var(--ui-label); font-size: .88rem; line-height: 1.5; }
.pm-nombre { display: grid; grid-template-columns: minmax(0, 1fr) 118px; gap: 12px; }
.pm-siglas :deep(input:not(:placeholder-shown)) { text-transform: uppercase; }
.pm-precio > span { display: block; margin-bottom: 6px; color: var(--ui-label); font-size: var(--ui-fs-small); font-weight: 600; }
.pm-precio > div { display: flex; align-items: center; gap: 10px; min-height: 72px; padding: 0 18px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); background: var(--ui-input); }
.pm-precio > div:focus-within { border-color: var(--ui-accent); box-shadow: var(--ui-ring); }
.pm-precio b { color: var(--ui-accent); font: 500 1.7rem var(--ff-font-heading); }
.pm-precio em { color: var(--ui-label); font-size: .88rem; font-style: normal; font-weight: 600; }
.pm-precio div input:not(#ff):not(#emb) { flex: 1; min-width: 0; height: 60px; padding: 0; color: var(--ui-title); font: 600 2.1rem/1 var(--ff-font-heading); font-variant-numeric: tabular-nums; border: 0; outline: 0; background: none; box-shadow: none; appearance: textfield; }
.pm-precio input::-webkit-inner-spin-button, .pm-precio input::-webkit-outer-spin-button { margin: 0; -webkit-appearance: none; }
.pm-pases { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 5%, transparent); }
.pm .aj-interruptor { padding: 4px 0 0; border: 0; }
.pm-sedes { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
.pm-sedes label { display: flex; align-items: center; gap: 11px; min-height: 46px; padding: 8px 13px; color: var(--ui-text); font-size: .92rem; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); cursor: pointer; }
.pm-sedes label:has(:checked) { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 11%, transparent); }
.pm-sedes input { width: 18px; height: 18px; flex: none; accent-color: var(--ui-accent); }
@media (max-width: 820px) {
  .pm { grid-template-columns: minmax(0, 1fr); }
  .pm-muestra { display: none; }
  .pm-resumen { position: sticky; z-index: 3; top: -20px; display: flex; align-items: center; justify-content: space-between; gap: 14px; margin: -20px -22px 22px; padding: 13px 22px; border-bottom: 1px solid var(--ui-border); background: color-mix(in srgb, var(--ui-accent) 10%, var(--ui-surface)); }
  .pm-resumen span { min-width: 0; }
  .pm-resumen strong { display: block; overflow: hidden; color: var(--ui-title); font-size: .96rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .pm-resumen small { display: block; margin-top: 1px; overflow: hidden; color: var(--ui-label); font-size: .84rem; text-overflow: ellipsis; white-space: nowrap; }
  .pm-resumen b { flex: none; color: var(--ui-title); font: 600 1.45rem/1 var(--ff-font-heading); font-variant-numeric: tabular-nums; }
}
@media (max-width: 560px) {
  /* Celular: la ventana ocupa todo el ancho y sale desde abajo */
  .modal-wrapper:has(> .pricing-modal):not(#ff):not(#emb) { align-items: flex-end !important; place-items: end center !important; padding: 0 !important; }
  .ff-layer .pricing-modal.pricing-modal:not(#ff):not(#emb) { max-width: none; max-height: calc(100dvh - 28px); border-width: 1px 0 0; border-radius: 24px 24px 0 0; }
  .ff-layer .pricing-modal .ffm-foot:not(#ff):not(#emb) { padding-bottom: calc(12px + env(safe-area-inset-bottom)); }
  .ff-layer .pricing-modal .ffm-foot:not(#ff):not(#emb) > button { min-height: 50px; font-size: .96rem; }
  .pm-resumen { top: -16px; margin: -16px -16px 20px; padding: 12px 16px; }
  .pm-bloque + .pm-bloque { margin-top: 22px; padding-top: 22px; }
  .pm-precio > div { min-height: 64px; }
}
@media (max-width: 480px) {
  .pm-nombre { grid-template-columns: minmax(0, 1fr) 96px; }
}
</style>