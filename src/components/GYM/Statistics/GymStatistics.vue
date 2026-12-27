<script setup>
import { regionActual } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfMedidas from '@/components/ui/FfMedidas.vue';
import { textoSeguro } from '@/utils/erroresApi';
import { ref, computed, onMounted, onUnmounted, watch, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MascotaViva from '@/components/mascota/MascotaViva.vue';
import { generoDe, nombreEspecie } from '@/components/mascota/catalogo';
import ContadorRacha from '@/components/ui/ContadorRacha.vue';
import { traducciones } from '@/components/GYM/Settings/i18n.js';
import NotificationSystem from '@/components/Modals/NotificationSystem.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { normalizarCalendarioServidor } from '@/utils/calendarioAsistencia';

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

const toastRef = ref(null);
const notify = (message, type = 'error') => toastRef.value?.notify(message, type);
const searchQuery = ref('');

const leerIdiomaRol = () =>
  localStorage.getItem(`${roleKey.value}-idioma`) ||
  localStorage.getItem('GYM_ACCOUNT-idioma') ||
  'es';

const currentLang = ref(leerIdiomaRol());

watch(roleKey, () => {
  currentLang.value = leerIdiomaRol();
});

const t = (key) => (traducciones[currentLang.value] || traducciones.es)?.[key] || traducciones.es?.[key] || key;
const txt = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);
const handleLangChange = (e) => {
  const nuevo = e?.detail?.idioma || leerIdiomaRol();
  if (nuevo) currentLang.value = nuevo;
};

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const token = () => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['token', 'auth_token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const value = JSON.parse(storage.getItem(key) || 'null');
        if (value?.token || value?.access_token || value?.accessToken) return value.token || value.access_token || value.accessToken;
      } catch (_) {}
    }
  }
  return '';
};

const sedeId = () => {
  const routeSede = Number(route.query.sede_id);
  if (Number.isInteger(routeSede) && routeSede > 0) return routeSede;
  const keys = ['selected_sede_id', 'sede_id', 'ID_Sede', 'id_sede', 'selectedSede', 'selectedSedeId', 'sedeSeleccionada', 'gym_sede_id'];
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of keys) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      let value = raw;
      try {
        const obj = JSON.parse(raw);
        value = typeof obj === 'object' ? (obj?.ID_Sede ?? obj?.sede_id ?? obj?.id ?? obj?.value) : obj;
      } catch (_) {}
      const id = Number(value);
      if (Number.isInteger(id) && id > 0) return id;
    }
  }
  return 0;
};

const request = async (path, options = {}) => {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token()}`, ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.errors ? Object.values(data.errors).flat().join(' ') : '';
    throw new Error(detail || data?.message || `Error HTTP ${response.status}`);
  }
  return data;
};

const clienteId = computed(() => Number(route.params.id) || 0);
const loading = ref(false);
const imageError = ref(false);
const year = ref(new Date().getFullYear());
const month = ref(new Date().getMonth() + 1);
const user = ref({
  nombre: '', id: '', foto: null, pesoInicial: '—', pesoActual: '—', estatura: '—',
  grasaCorporal: '—', masaMuscular: '—', aguaCorporal: '—', imc: '—',
  aumentoFuerza: '—', caloriasPromedio: '—', inscripcion: '—', celular: '—',
  correo: '—', asistenciaPorcentaje: 0, proximoCorte: '—', fechaPagada: '—', saldoAPagar: '$0.00', saldoAFavor: '$0.00',
  eficienciaMuscular: '—', eficienciaMuscularPorcentaje: 0,
});
const rachaInfo = ref({ dias: 0, rachaActual: null, mejorRacha: 0, nombreMascota: 'Mi mascota', nivelMascota: 'Nivel 1', tipoMascota: 'perro', generoMascota: null, apariencia: null });
const rawCalendario = ref([]);
const fechasSinAperturaMes = ref([]);

const otrasMedidas = computed(() => [
  { id: 'tutor-9', etiqueta: txt('Estatura', 'Height'), valor: user.value.estatura },
  { id: 'tutor-10', etiqueta: txt('Grasa corporal', 'Body fat'), valor: user.value.grasaCorporal },
  { id: 'tutor-11', etiqueta: txt('Masa muscular', 'Muscle mass'), valor: user.value.masaMuscular },
  { id: 'tutor-14', etiqueta: txt('Agua al día', 'Water per day'), valor: user.value.aguaCorporal },
  { id: 'tutor-12', etiqueta: txt('Calorías al día', 'Calories per day'), valor: user.value.caloriasPromedio },
  { id: 'tutor-16', etiqueta: txt('Fuerza máxima', 'Max strength'), valor: user.value.aumentoFuerza },
]);

const handleImageError = () => { imageError.value = true; };
const initials = computed(() => (user.value.nombre || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase());

const etapaActual = computed(() => {
  const dias = rachaInfo.value.dias;
  if (dias === 0) return 'huevo';
  if (dias < 10) return 'bebe';
  if (dias < 30) return 'adolescente';
  if (dias < 100) return 'adulto';
  if (dias < 200) return 'senior';
  return 'musculoso';
});

const ETAPAS = [
  { key: 'huevo', min: 0, es: 'Huevito', en: 'Egg' },
  { key: 'bebe', min: 1, es: 'Bebé', en: 'Baby' },
  { key: 'adolescente', min: 10, es: 'Adolescente', en: 'Teen' },
  { key: 'adulto', min: 30, es: 'Adulto', en: 'Adult' },
  { key: 'senior', min: 100, es: 'Senior', en: 'Senior' },
  { key: 'musculoso', min: 200, es: 'Musculoso', en: 'Muscular' },
];

const etapaIdx = computed(() => Math.max(0, ETAPAS.findIndex(e => e.key === etapaActual.value)));
const etapaSiguiente = computed(() => ETAPAS[etapaIdx.value + 1] || null);
const etapaPct = computed(() => {
  const siguiente = etapaSiguiente.value;
  if (!siguiente) return 100;
  const actual = ETAPAS[etapaIdx.value];
  const pct = (rachaInfo.value.dias - actual.min) / (siguiente.min - actual.min) * 100;
  return Math.round(Math.min(100, Math.max(0, pct)));
});
const etapaMensaje = computed(() => {
  const siguiente = etapaSiguiente.value;
  if (!siguiente) return txt('¡Etapa máxima alcanzada!', 'Max stage reached!');
  const faltan = Math.max(0, siguiente.min - rachaInfo.value.dias);
  return txt(`Faltan ${faltan} ${faltan === 1 ? 'día' : 'días'} para ${siguiente.es}`, `${faltan} ${faltan === 1 ? 'day' : 'days'} left to ${siguiente.en}`);
});
const animalLabel = computed(() => txt(...nombreEspecie(rachaInfo.value.tipoMascota, generoDe(rachaInfo.value.generoMascota))));

const ringOffset = computed(() => 100 - Math.min(100, Math.max(0, user.value.asistenciaPorcentaje || 0)));

const parseIsoFromText = (val) => {
  const s = String(val || '').trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return null;
};

const diasCalendario = computed(() =>
  normalizarCalendarioServidor({
    items: rawCalendario.value || [],
    anio: year.value,
    mes: month.value,
    fechaInscripcion: parseIsoFromText(user.value.inscripcion),
    fechasSinApertura: fechasSinAperturaMes.value,
  })
);

/** Título del calendario con el mes que manda el servidor (antes decía siempre "Mayo"). */
const tituloCalendario = computed(() => {
  const nombre = new Date(year.value, month.value - 1, 1).toLocaleString(regionActual(), { month: 'long' });
  const mes = currentLang.value === 'en' ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : nombre;
  return t('calendarHeaderTitle').replace('{mes}', mes);
});
const diasAsistidosMes = computed(() => diasCalendario.value.filter(d => d.estado === 'asistio').length);
const diasFaltoMes = computed(() => diasCalendario.value.filter(d => d.estado === 'falto').length);
const diasCerradosMes = computed(() => diasCalendario.value.filter(d => d.estado === 'cerrado').length);
const diasRegistradosMes = computed(() => diasAsistidosMes.value + diasFaltoMes.value);
const porcentajeMes = computed(() => diasRegistradosMes.value ? Math.round(diasAsistidosMes.value / diasRegistradosMes.value * 100) : 0);
// rachaActual: racha consecutiva real (días sin apertura no la rompen); dias: asistencias acumuladas de la mascota.
const rachaActualMes = computed(() => rachaInfo.value.rachaActual ?? rachaInfo.value.dias);
const mejorRachaMes = computed(() => rachaInfo.value.mejorRacha);
const tituloDiaCalendario = (item) => {
  if (!item || item.estado === 'vacio') return '';
  const base = item.fecha || String(item.dia);
  if (item.estado === 'asistio') return `${base} · ${t('legendAttended')}`;
  if (item.estado === 'cerrado') return `${base} · ${txt('Sin apertura', 'No opening')}`;
  if (item.estado === 'falto') return `${base} · ${t('legendMissed')}`;
  if (item.estado === 'hoy') return `${base} · ${t('legendToday')}`;
  return base;
};

const clientesBusqueda = ref([]);
const showSuggestions = ref(false);
const searchBox = ref(null);
const suggestions = computed(() => {
  const q = searchQuery.value.trim().toLocaleLowerCase();
  if (!q) return [];
  return clientesBusqueda.value
    .filter(c => [c.Nombre, c.Apellido_P, c.Apellido_M, c.Celular, c.Correo_Electronico, c.ID_Cliente]
      .some(v => String(v ?? '').toLocaleLowerCase().includes(q)))
    .slice(0, 8);
});

const loadSearch = async () => {
  if (!sedeId()) { clientesBusqueda.value = []; return; }
  try {
    const data = await request(`/api/gym/clientes?sede_id=${sedeId()}`);
    clientesBusqueda.value = Array.isArray(data) ? data : (data?.data || []);
  } catch (e) { console.error(e); }
};

const chooseClient = (c) => {
  showSuggestions.value = false;
  searchQuery.value = '';
  router.push({ path: `/${roleKey.value}/statistics/${c.ID_Cliente}`, query: { sede_id: Number(c.ID_Sede) || sedeId() } });
};

const handleSearch = () => {
  if (suggestions.value.length === 1) chooseClient(suggestions.value[0]);
  else showSuggestions.value = true;
};

const closeSuggestionsOutside = (e) => {
  if (searchBox.value && !searchBox.value.contains(e.target)) showSuggestions.value = false;
};

let loadSequence = 0;
/** Error de la última carga: se queda en pantalla con «Reintentar» (el aviso flotante desaparece solo). */
const errorCarga = ref('');
const loadStats = async () => {
  const seq = ++loadSequence;
  if (!clienteId.value) { loading.value = false; return; }
  if (!sedeId()) {
    notify(txt('Selecciona una sucursal para ver las estadísticas.', 'Select a branch to view the statistics.'), 'warning');
    return;
  }
  loading.value = true;
  errorCarga.value = '';
  try {
    const data = await request(`/api/gym/clientes/${clienteId.value}/estadisticas?sede_id=${sedeId()}`);
    if (seq !== loadSequence) return;
    user.value = { ...user.value, ...(data.user || {}) };
    // Respuesta incompleta: conservar los valores actuales en lugar de romper la vista.
    if (data?.rachaInfo && typeof data.rachaInfo === 'object') rachaInfo.value = { ...rachaInfo.value, ...data.rachaInfo };
    rawCalendario.value = Array.isArray(data?.calendario) ? data.calendario : [];
    fechasSinAperturaMes.value = Array.isArray(data?.fechasSinAperturaMes) ? data.fechasSinAperturaMes : [];
    if (Number.isInteger(Number(data?.anio)) && Number(data.anio) > 0) year.value = Number(data.anio);
    if (Number.isInteger(Number(data?.mes)) && Number(data.mes) >= 1) month.value = Number(data.mes);
    imageError.value = false;
  } catch (e) {
    if (seq === loadSequence) errorCarga.value = textoSeguro(e);
  } finally {
    if (seq === loadSequence) loading.value = false;
  }
};

const branchChange = () => { clientesBusqueda.value = []; loadSearch(); loadStats(); };

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('sahwa:branch-changed', branchChange);
  document.addEventListener('click', closeSuggestionsOutside);
  void loadSearch();
  void loadStats();
});

onUnmounted(() => {
  loadSequence++;
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('sahwa:branch-changed', branchChange);
  document.removeEventListener('click', closeSuggestionsOutside);
});

watch(() => [route.params.id, route.query.sede_id], loadStats);

const datosCobro = computed(() => [
  { etiqueta: t('nextCutTitle'), valor: user.value.proximoCorte || '—' },
  { etiqueta: t('balanceDueTitle'), valor: user.value.saldoAPagar || '$0.00', tono: /[1-9]/.test(String(user.value.saldoAPagar)) ? 'aviso' : undefined },
  { etiqueta: txt('Saldo a favor', 'Credit balance'), valor: user.value.saldoAFavor || '$0.00' },
  { etiqueta: txt('Primer pago', 'First payment'), valor: user.value.fechaPagada || '—' }
]);
</script>

<template>
  <component :is="HeadingComponent">
    <NotificationSystem ref="toastRef" />
    <main class="main-content">
      <div class="ambient-glow glow-a" aria-hidden="true"></div>
      <div class="ambient-glow glow-b" aria-hidden="true"></div>
      <div class="stats-container">
        <FfEncabezado
          icono="pulso"
          :ruta="txt('Usuarios / Estadísticas', 'Users / Statistics')"
          :titulo="txt('Progreso del', 'Client')"
          :acento="txt('cliente', 'progress')"
          :detalle="txt('Medidas, asistencias y racha de cada socio.', 'Measurements, attendance and streak of each member.')"
        >
          <template #buscar>
          <div id="tutor-0" ref="searchBox" class="search-small input-group">
            <label for="client-search">{{ t('searchClientLabel') }}</label>
            <div class="search-input-wrapper">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input
                id="client-search"
                v-model="searchQuery"
                type="text"
                autocomplete="off"
                :placeholder="t('searchPlaceholder')"
                @focus="showSuggestions = true"
                @input="showSuggestions = true"
                @keyup.enter="handleSearch"
                @keyup.esc="showSuggestions = false"
              />
            </div>
            <div v-if="showSuggestions && searchQuery.trim()" class="client-suggestions" role="listbox">
              <button v-for="c in suggestions" :key="c.ID_Cliente" type="button" class="client-suggestion" role="option" @click="chooseClient(c)">
                <span class="suggestion-avatar">{{ String(c.Nombre || '?').charAt(0).toUpperCase() }}</span>
                <span class="suggestion-info"><strong>{{ [c.Nombre, c.Apellido_P, c.Apellido_M].filter(Boolean).join(' ') }}</strong><small>{{ c.Correo_Electronico || c.Celular || txt('Cliente registrado', 'Registered client') }}</small></span>
                <span class="suggestion-id">#{{ c.ID_Cliente }}</span>
              </button>
              <p v-if="!suggestions.length" class="suggestion-empty">{{ txt('No se encontraron clientes en esta sucursal.', 'No clients found in this branch.') }}</p>
            </div>
          </div>
          </template>
        </FfEncabezado>

        <div v-if="loading" class="loading-bar" role="status" :aria-label="txt('Cargando estadísticas...', 'Loading statistics...')"></div>
        <FfAlert v-if="errorCarga && clienteId && !loading" class="stats-alerta" tono="peligro" :titulo="txt('No se pudieron cargar las estadísticas', 'Statistics could not be loaded')" :dato="errorCarga">
          <template #acciones>
            <FfButton variante="secundario" tamano="sm" @click="loadStats">{{ txt('Reintentar', 'Retry') }}</FfButton>
          </template>
        </FfAlert>
        <div v-if="!clienteId" class="empty-state">
          <span class="empty-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
          <h3>{{ txt('Busca un cliente', 'Search for a client') }}</h3>
          <p>{{ txt('Escribe un nombre, correo, celular o ID para ver sus estadísticas.', 'Type a name, email, phone or ID to see their statistics.') }}</p>
        </div>

        <div v-else class="es-ficha" :class="{ 'is-loading': loading }">
          <section id="tutor-1" class="es-panel es-perfil">
            <div class="avatar-wrapper">
                  <svg id="tutor-2" class="avatar-ring" viewBox="0 0 96 96">
                    <rect class="ring-track" x="4" y="4" width="88" height="88" rx="24" pathLength="100" />
                    <rect
                      class="ring-fill"
                      x="4" y="4" width="88" height="88" rx="24" pathLength="100"
                      stroke-dasharray="100"
                      :stroke-dashoffset="ringOffset"
                    />
                  </svg>
                  <div class="avatar-circle">
                    <img
                      v-if="user.foto && !imageError"
                      :src="user.foto"
                      :alt="user.nombre"
                      class="avatar-image"
                      @error="handleImageError"
                    />
                    <span v-else class="avatar-initials">{{ initials }}</span>
                  </div>
                </div>
            <div class="es-quien">
              <h2 id="tutor-4">{{ user.nombre }}</h2>
              <p id="tutor-18">
                <span id="tutor-5">ID {{ user.id }}</span>
                <span>{{ user.celular }}</span>
                <span :title="user.correo">{{ user.correo }}</span>
                <span>{{ txt('Desde', 'Since') }} {{ user.inscripcion }}</span>
              </p>
            </div>
          </section>

          <FfResumen id="tutor-19" class="es-dinero" :datos="datosCobro" />

          <section id="tutor-22" class="es-panel es-racha" :class="`theme-${etapaActual}`">
            <MascotaViva solo-ver
              :nombre="rachaInfo.nombreMascota"
              :nivel="rachaInfo.nivelMascota"
              :racha="rachaInfo.dias"
              :tipo="rachaInfo.tipoMascota"
              :genero="generoDe(rachaInfo.generoMascota)"
              :apariencia="rachaInfo.apariencia"
            />
            <div class="es-racha-datos">
              <div class="es-racha-dias">
                <ContadorRacha :dias="rachaInfo.dias" :unidad="rachaInfo.dias === 1 ? txt('día', 'day') : txt('días', 'days')" />
                <p>{{ txt('Racha acumulada', 'Total streak') }}<small>{{ txt('Mejor del mes:', 'Best this month:') }} {{ mejorRachaMes }}</small></p>
              </div>
              <div class="stage-progress">
                <div class="stage-progress-head">
                  <span>{{ txt(ETAPAS[etapaIdx].es, ETAPAS[etapaIdx].en) }}</span>
                  <span v-if="etapaSiguiente">{{ txt(etapaSiguiente.es, etapaSiguiente.en) }}</span>
                </div>
                <div class="stage-track">
                  <div class="stage-fill" :style="{ width: etapaPct + '%' }"></div>
                </div>
                <p class="stage-message">{{ etapaMensaje }}</p>
              </div>
            </div>
          </section>

          <section id="tutor-21" class="es-panel es-cal calendar-card">
            <header class="es-cab">
              <h3>{{ tituloCalendario }} {{ year }}</h3>
              <span>{{ txt('Racha actual', 'Current streak') }}: <b>{{ rachaActualMes }}</b></span>
            </header>
            <div class="calendar-progress-row">
              <div class="progress-track">
                <div class="progress-fill" :style="{ width: porcentajeMes + '%' }"></div>
              </div>
              <div class="progress-label">
                <span>{{ diasAsistidosMes }}/{{ diasRegistradosMes }} {{ txt('días registrados', 'registered days') }}</span>
                <span class="progress-percent">{{ porcentajeMes }}%</span>
              </div>
            </div>

            <div class="calendar-body-row">
              <div class="calendar-grid-column">
                <div class="weekdays-row">
                  <span>{{ txt('D', 'Su') }}</span><span>{{ txt('L', 'Mo') }}</span><span>{{ txt('M', 'Tu') }}</span><span>{{ txt('M', 'We') }}</span><span>{{ txt('J', 'Th') }}</span><span>{{ txt('V', 'Fr') }}</span><span>{{ txt('S', 'Sa') }}</span>
                </div>
                <div class="days-grid">
                  <div
                    v-for="(item, index) in diasCalendario"
                    :key="index"
                    class="day-cell"
                    :class="[item.estado, { 'es-hoy': item.esHoy }]"
                    :title="tituloDiaCalendario(item)"
                  >
                    <span class="day-number">{{ item.dia }}</span>
                    <span v-if="item.estado === 'hoy' || (item.estado === 'cerrado' && item.esHoy)" class="hoy-ring" :class="{ cerrado: item.estado === 'cerrado' }"></span>
                    <span v-if="item.estado === 'asistio' || item.estado === 'falto' || item.estado === 'cerrado'" class="day-icon" :class="item.estado">
                      <svg v-if="item.estado === 'asistio'" width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#0a2e18" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                      <svg v-else-if="item.estado === 'cerrado'" width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                      <svg v-else width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#3a0d0d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div class="calendar-legend">
              <div class="legend-item asistio"><span class="dot asistio"></span> {{ t('legendAttended') }} <b>{{ diasAsistidosMes }}</b></div>
              <div v-if="diasCerradosMes > 0" class="legend-item cerrado"><span class="dot cerrado"></span> {{ txt('Sin apertura', 'No opening') }} <b>{{ diasCerradosMes }}</b></div>
              <div class="legend-item falto"><span class="dot falto"></span> {{ t('legendMissed') }} <b>{{ diasFaltoMes }}</b></div>
              <div class="legend-item"><span class="dot hoy"></span> {{ t('legendToday') }}</div>
            </div>
          </section>

          <section id="tutor-6" class="es-panel es-medidas">
            <header class="es-cab"><h3>{{ txt('Medidas del cuerpo', 'Body measurements') }}</h3></header>
            <FfMedidas
              id="tutor-13"
              :peso-inicial="user.pesoInicial"
              :peso-actual="user.pesoActual"
              :imc="user.imc"
              :ids="{ inicial: 'tutor-7', actual: 'tutor-8', imc: 'tutor-15' }"
              :otras="otrasMedidas"
            />
          </section>
        </div>
      </div>
    </main>
  </component>
</template>

<style scoped>

.main-content {
  min-height: calc(100vh - 80px);
  background: transparent;
  color: var(--color-texto-general, #f5f5f4);
  font-family: var(--ff-font-body);
  padding: 30px 40px;
  position: relative;
  overflow-x: hidden;
  box-sizing: border-box;
}

.ambient-glow { position: absolute; border-radius: 50%; filter: blur(90px); pointer-events: none; z-index: 0; opacity: 0.35; }
.glow-a { width: 420px; height: 420px; top: -120px; right: -100px; background: radial-gradient(circle, var(--color-highlight, #d4d4d4) 0%, transparent 70%); }
.glow-b { width: 380px; height: 380px; bottom: 10%; left: -140px; background: radial-gradient(circle, var(--ui-success) 0%, transparent 70%); opacity: 0.18; }
@media (max-width: 768px) { .ambient-glow { display: none; } }

.stats-container { max-width: 1300px; margin: 0 auto; position: relative; z-index: 2; }
.stats-alerta { margin: 0 0 18px; }
.title { font-family: var(--ff-font-heading); font-size: clamp(1.9rem, 5vw, 2.7rem); color: var(--color-titulos, #fff); margin: 0; letter-spacing: 1px; text-transform: uppercase; line-height: 1.05; }

.search-small { position: relative; z-index: 21; width: min(100%, 320px); flex-shrink: 0; --accent: var(--color-highlight, #d4d4d4); --card: var(--bg-cards, #121416); --text: var(--color-texto-general, #e5e7eb); --muted: var(--ui-muted); --line: color-mix(in srgb, var(--text) 10%, transparent); --input: color-mix(in srgb, var(--card) 90%, #ffffff); }
.input-group { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.input-group label { color: color-mix(in srgb, var(--text) 78%, transparent); font-size: 0.72rem; font-weight: 500; line-height: 1.2; }
.search-input-wrapper { position: relative; display: flex; align-items: center; }
.search-input-wrapper svg { position: absolute; z-index: 2; left: 13px; width: 16px; height: 16px; color: var(--muted); pointer-events: none; }
.search-input-wrapper input {
  width: 100%; height: 44px; box-sizing: border-box; padding: 0 13px 0 38px;
  border: 1px solid var(--line); border-radius: 10px; background: var(--input);
  color: var(--color-texto-input, var(--text)); font-family: var(--ff-font-body); font-size: 0.82rem; font-weight: 500; outline: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
}
.search-input-wrapper input::placeholder { color: color-mix(in srgb, var(--muted) 70%, transparent); font-weight: 400; }
.search-input-wrapper input:hover { border-color: color-mix(in srgb, var(--text) 24%, transparent); }
.search-input-wrapper input:focus { border-color: var(--accent); background: color-mix(in srgb, var(--input) 90%, var(--accent)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent); }
.client-suggestions { position: absolute; top: calc(100% + 8px); right: 0; left: 0; z-index: 50; max-height: 310px; overflow-y: auto; border: 1px solid color-mix(in srgb, var(--ui-text) 22%, var(--ui-surface)); border-radius: 12px; background: var(--ui-surface); box-shadow: 0 18px 42px rgba(0, 0, 0, .45); padding: 5px; box-sizing: border-box; }
.client-suggestion { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px; border: 0; border-radius: 8px; background: transparent; color: var(--ui-title); text-align: left; cursor: pointer; font-family: inherit; }
.client-suggestion:hover, .client-suggestion:focus-visible { background: color-mix(in srgb, var(--ui-text) 10%, var(--ui-surface)); outline: none; }
.suggestion-avatar { display: grid; place-items: center; flex: 0 0 32px; height: 32px; border-radius: 9px; background: color-mix(in srgb, var(--ui-primary) 15%, transparent); color: color-mix(in srgb, var(--ui-primary) 80%, #fff); font-size: 0.8125rem; font-weight: 700; }
.suggestion-info { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.suggestion-info strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; font-weight: 600; }
.suggestion-info small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.625rem; color: var(--ui-muted); }
.suggestion-id { flex-shrink: 0; color: var(--ui-muted); font-size: 0.6875rem; }
.suggestion-empty { margin: 0; padding: 12px; color: var(--ui-muted); font-size: 0.75rem; }
@media (max-width: 768px) { .search-small { width: 100%; } .client-suggestions { max-height: 240px; } }

.loading-bar { position: relative; height: 3px; margin: -14px 0 20px; border-radius: 3px; overflow: hidden; background: rgba(255, 255, 255, 0.06); }
.loading-bar::after { content: ''; position: absolute; inset: 0; width: 35%; background: linear-gradient(90deg, transparent, var(--color-highlight, #d4d4d4), transparent); animation: loadSlide 1.1s ease-in-out infinite; }
@keyframes loadSlide { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 64px 20px; text-align: center;
  border: 1px dashed var(--border-cards, rgba(255, 255, 255, 0.14)); border-radius: var(--app-border-radius, 20px);
  background: var(--bg-cards, rgba(18, 18, 18, 0.6));
}
.empty-icon { width: 56px; height: 56px; display: grid; place-items: center; border-radius: 16px; color: var(--color-highlight, #d4d4d4); background: color-mix(in srgb, var(--color-highlight, #d4d4d4) 12%, transparent); border: 1px solid color-mix(in srgb, var(--color-highlight, #d4d4d4) 28%, transparent); }
.empty-state h3 { margin: 6px 0 0; font-family: var(--ff-font-heading); font-size: 1.2rem; font-weight: 600; letter-spacing: 0.4px; text-transform: uppercase; color: var(--color-titulos, #fff); }
.empty-state p { margin: 0; max-width: 360px; font-size: 0.85rem; line-height: 1.5; color: color-mix(in srgb, var(--ui-title) 60%, transparent); }

@media (max-width: 1024px) {
  .main-content { padding: 20px 16px; }
}
@keyframes revealCard { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) {
  .hoy-ring, .loading-bar::after { animation: none !important; }
  .progress-fill { transition: none !important; }
}
.avatar-wrapper { position: relative; width: 120px; height: 120px; flex-shrink: 0; }
.avatar-ring { overflow: visible; position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; }
.ring-track { fill: none; stroke: rgba(255, 255, 255, 0.1); stroke-width: 4; }
.ring-fill { fill: none; stroke: var(--ui-success); stroke-width: 4; stroke-linecap: round; transition: stroke-dashoffset 1s cubic-bezier(0.16, 1, 0.3, 1); filter: drop-shadow(0 0 6px color-mix(in srgb, var(--ui-success) 50%, transparent)); }
.avatar-circle {
  position: absolute; inset: 9.4%; overflow: hidden; display: flex; align-items: center; justify-content: center;
  border-radius: 18px; border: 2px solid color-mix(in srgb, var(--color-highlight, #d4d4d4) 65%, transparent);
  background: color-mix(in srgb, var(--ui-bg) 55%, #000); box-shadow: 0 10px 24px rgba(0, 0, 0, 0.45);
}
.avatar-image { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center; }
.avatar-initials { font-family: var(--ff-font-heading); font-size: 2rem; font-weight: 600; color: var(--color-highlight, #d4d4d4); }
@media (max-width: 600px) {
  .avatar-wrapper { width: 112px; height: 112px; }
}
@keyframes shineMove { 0% { left: -60%; } 100% { left: 130%; } }

.calendar-card {
  background: var(--bg-cards, rgba(18, 18, 18, 0.75)); backdrop-filter: blur(20px);
  border: 1px solid var(--border-cards, rgba(255, 255, 255, 0.12)); border-radius: var(--app-border-radius, 24px);
  padding: 26px; box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.05);
  position: relative; overflow: hidden; width: 100%; box-sizing: border-box;
}

.calendar-progress-row { display: flex; flex-direction: column; gap: 5px; }
.progress-track { height: 6px; border-radius: 4px; background: rgba(255, 255, 255, 0.06); overflow: hidden; }
.progress-fill { height: 100%; border-radius: 4px; background: linear-gradient(90deg, var(--color-highlight, #d4d4d4), var(--ui-success)); transition: width 0.8s cubic-bezier(0.22, 1, 0.36, 1); box-shadow: 0 0 8px color-mix(in srgb, var(--ui-success) 35%, transparent); }
.progress-label { display: flex; justify-content: space-between; font-size: 0.6875rem; color: color-mix(in srgb, var(--ui-title) 55%, transparent); font-weight: 500; }
.progress-percent { color: var(--ui-success); font-weight: 700; }

.calendar-body-row { display: flex; }
.calendar-grid-column { display: flex; flex-direction: column; gap: 8px; flex: 1; min-width: 0; }
.weekdays-row { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-family: var(--ff-font-body); font-size: 0.6875rem; color: color-mix(in srgb, var(--ui-title) 45%, transparent); font-weight: 700; letter-spacing: 0.5px; }
.days-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 7px; }
.day-cell {
  position: relative; aspect-ratio: 1; display: flex; align-items: center; justify-content: center;
  border-radius: 10px; font-size: 0.75rem; font-weight: 600;
  background: rgba(255, 255, 255, 0.03); color: color-mix(in srgb, var(--ui-title) 70%, transparent);
  border: 1px solid rgba(255, 255, 255, 0.05); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.02);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.day-cell.vacio { visibility: hidden; pointer-events: none; }
.day-cell:hover { transform: translateY(-2px) scale(1.06); box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4); z-index: 2; }
.day-number { position: relative; z-index: 1; line-height: 1; }
.day-cell.asistio { background: linear-gradient(145deg, color-mix(in srgb, var(--ui-success) 30%, transparent), color-mix(in srgb, var(--ui-success) 8%, transparent)); color: color-mix(in srgb, var(--ui-success) 55%, #fff); border-color: color-mix(in srgb, var(--ui-success) 40%, transparent); }
.day-cell.cerrado { background: linear-gradient(145deg, color-mix(in srgb, var(--ui-muted) 14%, transparent), color-mix(in srgb, var(--ui-muted) 4%, transparent)); color: color-mix(in srgb, var(--ui-muted) 42%, var(--ui-title)); border-style: dashed; border-color: color-mix(in srgb, var(--ui-muted) 32%, transparent); }
.day-cell.cerrado.es-hoy { border-style: solid; border-color: color-mix(in srgb, var(--ui-muted) 50%, transparent); box-shadow: 0 0 12px color-mix(in srgb, var(--ui-muted) 22%, transparent); font-weight: 800; }
.day-cell.falto { background: linear-gradient(145deg, color-mix(in srgb, var(--ui-danger) 26%, transparent), color-mix(in srgb, var(--ui-danger) 6%, transparent)); color: color-mix(in srgb, var(--ui-danger) 60%, #fff); border-color: color-mix(in srgb, var(--ui-danger) 35%, transparent); }
.day-cell.hoy { background: linear-gradient(145deg, color-mix(in srgb, var(--ui-warning) 32%, transparent), color-mix(in srgb, var(--ui-warning) 10%, transparent)); color: color-mix(in srgb, var(--ui-warning) 70%, #fff); border-color: color-mix(in srgb, var(--ui-warning) 55%, transparent); box-shadow: 0 0 14px color-mix(in srgb, var(--ui-warning) 30%, transparent); font-weight: 800; }
.day-cell.asistio:not(:nth-child(7n)):has(+ .day-cell.asistio)::before {
  content: ''; position: absolute; top: 50%; right: -7px; width: 7px; height: 2px;
  background: color-mix(in srgb, var(--ui-success) 55%, transparent); z-index: 2; transform: translateY(-1px);
}
.day-icon { position: absolute; bottom: 2px; right: 2px; width: 12px; height: 12px; border-radius: 50%; display: flex; align-items: center; justify-content: center; z-index: 1; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4); }
.day-icon.asistio { background: var(--ui-success); }
.day-icon.cerrado { background: color-mix(in srgb, var(--ui-muted) 26%, var(--ui-surface)); color: color-mix(in srgb, var(--ui-muted) 75%, #fff); }
.day-icon.falto { background: var(--ui-danger); }
.hoy-ring { position: absolute; inset: -2px; border-radius: 12px; border: 1.5px solid color-mix(in srgb, var(--ui-warning) 55%, transparent); animation: pulseRing 1.8s ease-out infinite; pointer-events: none; }
.hoy-ring.cerrado { border-color: color-mix(in srgb, var(--ui-muted) 45%, transparent); }
@keyframes pulseRing { 0% { transform: scale(1); opacity: 0.9; } 100% { transform: scale(1.25); opacity: 0; } }

.calendar-legend { display: flex; justify-content: center; gap: 8px; margin-top: 2px; border-top: 1px solid var(--border-line, rgba(255, 255, 255, 0.08)); padding-top: 16px; flex-wrap: wrap; }
.legend-item { display: flex; align-items: center; gap: 6px; font-size: 0.6875rem; color: color-mix(in srgb, var(--ui-title) 65%, transparent); font-weight: 500; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.05); padding: 4px 10px; border-radius: 20px; }
.legend-item b { font-weight: 800; color: var(--ui-title); margin-left: 1px; }
.legend-item.asistio { border-color: color-mix(in srgb, var(--ui-success) 25%, transparent); }
.legend-item.cerrado { border-color: color-mix(in srgb, var(--ui-muted) 24%, transparent); }
.legend-item.falto { border-color: color-mix(in srgb, var(--ui-danger) 22%, transparent); }
.dot { width: 8px; height: 8px; border-radius: 50%; }
.dot.asistio { background: var(--ui-success); box-shadow: 0 0 6px color-mix(in srgb, var(--ui-success) 60%, transparent); }
.dot.cerrado { background: color-mix(in srgb, var(--ui-muted) 36%, transparent); border: 1.5px solid color-mix(in srgb, var(--ui-muted) 65%, transparent); }
.dot.falto { background: var(--ui-danger); box-shadow: 0 0 6px color-mix(in srgb, var(--ui-danger) 60%, transparent); }
.dot.hoy { background: var(--ui-warning); box-shadow: 0 0 6px color-mix(in srgb, var(--ui-warning) 60%, transparent); }
@keyframes glowDrift { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(-10px, 10px) scale(1.08); } }
.theme-huevo { background: linear-gradient(135deg, color-mix(in srgb, var(--ff-tono-neutro) 20%, transparent) 0%, color-mix(in srgb, var(--ui-surface) 90%, transparent) 100%); border: 1px solid color-mix(in srgb, var(--ff-tono-neutro) 40%, transparent); --accent-color: color-mix(in srgb, var(--ff-tono-neutro) 55%, #fff); }
.theme-bebe { background: linear-gradient(135deg, color-mix(in srgb, var(--ui-warning) 20%, transparent) 0%, color-mix(in srgb, var(--ui-surface) 90%, transparent) 100%); border: 1px solid color-mix(in srgb, var(--ui-warning) 40%, transparent); --accent-color: var(--ui-warning); }
.theme-adolescente { background: linear-gradient(135deg, color-mix(in srgb, var(--ff-tono-naranja) 22%, transparent) 0%, color-mix(in srgb, var(--ui-surface) 90%, transparent) 100%); border: 1px solid color-mix(in srgb, var(--ff-tono-naranja) 40%, transparent); --accent-color: var(--ff-tono-naranja); }
.theme-adulto { background: linear-gradient(135deg, color-mix(in srgb, var(--ff-tono-rosa) 22%, transparent) 0%, color-mix(in srgb, var(--ui-surface) 90%, transparent) 100%); border: 1px solid color-mix(in srgb, var(--ff-tono-rosa) 40%, transparent); --accent-color: var(--ff-tono-rosa); }
.theme-senior { background: linear-gradient(135deg, color-mix(in srgb, var(--ff-tono-coral) 22%, transparent) 0%, color-mix(in srgb, var(--ui-surface) 90%, transparent) 100%); border: 1px solid color-mix(in srgb, var(--ff-tono-coral) 40%, transparent); --accent-color: color-mix(in srgb, var(--ff-tono-coral) 70%, #fff); }
.theme-musculoso { background: linear-gradient(135deg, color-mix(in srgb, var(--ui-accent) 25%, transparent) 0%, color-mix(in srgb, var(--ui-surface) 90%, transparent) 100%); border: 1px solid color-mix(in srgb, var(--ui-accent) 50%, transparent); --accent-color: var(--ui-accent); }

.stage-progress { width: 100%; display: flex; flex-direction: column; gap: 8px; margin-top: 4px; padding-top: 14px; border-top: 1px solid rgba(255, 255, 255, 0.08); }
.stage-progress-head { display: flex; justify-content: space-between; gap: 8px; font-size: 0.625rem; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; color: color-mix(in srgb, var(--ui-title) 50%, transparent); }
.stage-progress-head span:first-child { color: var(--accent-color, #facc15); }
.stage-track { height: 8px; border-radius: 999px; background: rgba(255, 255, 255, 0.07); overflow: hidden; }
.stage-fill { height: 100%; min-width: 4px; border-radius: 999px; background: linear-gradient(90deg, color-mix(in srgb, var(--accent-color, #facc15) 55%, transparent), var(--accent-color, #facc15)); box-shadow: 0 0 12px color-mix(in srgb, var(--accent-color, #facc15) 55%, transparent); transition: width 0.8s cubic-bezier(0.22, 1, 0.36, 1); }
.stage-message { margin: 0; font-size: 0.7188rem; color: color-mix(in srgb, var(--ui-title) 65%, transparent); }

@media (max-width: 600px) {
  .calendar-card { padding: 20px; }
}

/* =========================================================
   FICHA DEL SOCIO: quién es, cuánto debe, cómo va
========================================================= */
.es-ficha { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); grid-template-areas: 'perfil perfil' 'dinero dinero' 'cal racha' 'medidas racha'; grid-template-rows: auto auto auto 1fr; gap: 16px; align-items: start; }
.es-ficha.is-loading { opacity: .55; }
.es-panel { min-width: 0; padding: 20px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.es-perfil { grid-area: perfil; display: flex; align-items: center; gap: 18px; }
.es-dinero { grid-area: dinero; }
.es-racha { grid-area: racha; }
.es-cal.es-cal { grid-area: cal; }
.es-medidas { grid-area: medidas; }
.es-perfil .avatar-wrapper { flex: none; margin: 0; }
.es-quien { min-width: 0; }
.es-quien h2 { margin: 0; color: var(--ui-title); font: 600 1.6rem/1.2 var(--ff-font-heading); overflow-wrap: anywhere; }
.es-quien p { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 7px 0 0; color: var(--ui-label); font-size: .9rem; overflow-wrap: anywhere; }
.es-cab { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 14px; margin-bottom: 14px; }
.es-cab h3 { margin: 0; color: var(--ui-title); font: 600 1.2rem/1.25 var(--ff-font-heading); text-transform: none; }
.es-cab h3::first-letter { text-transform: uppercase; }
.es-cab span { color: var(--ui-label); font-size: .9rem; }
.es-cab b { color: var(--ui-accent); }
.es-racha-datos { margin-top: 18px; }
.es-racha-dias { display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 14px; }
.es-racha-dias p { margin: 0; color: var(--ui-title); font-weight: 700; line-height: 1.35; }
.es-racha-dias small { display: block; color: var(--ui-label); font-size: .84rem; font-weight: 500; }
@media (max-width: 960px) {
  .es-ficha { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'perfil' 'dinero' 'racha' 'cal' 'medidas'; gap: 12px; }
  .es-panel { padding: 16px; }
}
@media (max-width: 480px) {
  .es-perfil { gap: 14px; }
  .es-quien h2 { font-size: 1.3rem; }
  .es-quien p { gap: 2px 12px; font-size: .84rem; }
}
.ff-enc.ff-enc { margin-bottom: 20px; }
</style>