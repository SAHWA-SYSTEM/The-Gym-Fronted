<script setup>
import { regionActual } from '@/utils/region';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { solicitudMiembro } from '../memberSesion.js';

const router = useRouter();
const currentLang = ref(localStorage.getItem('member-idioma') || 'es');

const toastRef = ref(null);
const notify = (message, type = 'success', duration = 4000) => {
  toastRef.value?.notify(message, type, duration);
};

/* ---------- Iconos (un solo lugar) ---------- */
const ICON = {
  pin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  nav: 'M3 11l19-9-9 19-2-8-8-2z',
  phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8.01 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z',
  check: 'M20 6L9 17l-5-5',
  pause: 'M9 5v14M15 5v14',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  home: 'M3 11l9-7 9 7M5 10v10h14V10',
};

/* ---------- Datos ---------- */
const sedes = ref([]);
const plan = ref(null);
const cargando = ref(true);
const errorApi = ref('');

const emptyImage =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="100%" height="100%" fill="#1b1720"/><g fill="none" stroke="#5f5766" stroke-width="10" stroke-linecap="round"><path d="M250 210h140M240 175v70M215 188v44M400 175v70M425 188v44"/></g></svg>'
  );

const fotoError = (e) => {
  if (!e?.target || e.target.src === emptyImage) return;
  e.target.src = emptyImage;
};

/* Estado del miembro en la sede. Compatible con respuestas antiguas que solo traían is_enrolled. */
const estadoDe = (s) => {
  const e = String(s?.estado_inscripcion || '').toLowerCase();
  if (e === 'activa' || e === 'pausada' || e === 'no_inscrita') return e;
  return s?.is_enrolled ? 'activa' : 'no_inscrita';
};

const prepararSede = (s) => ({
  ...s,
  estado: estadoDe(s),
  schedule: s.today_hours || '—',
  image: s.image || s.logo || emptyImage,
});

async function cargarGimnasios() {
  cargando.value = true;
  errorApi.value = '';
  try {
    const res = await solicitudMiembro('/api/member/gimnasios');
    const lista = Array.isArray(res?.sedes) ? res.sedes : [];
    const actual = Number(res?.sede_actual_id);
    sedes.value = lista.map((s) => prepararSede({ ...s, is_home: s.is_home || Number(s.id) === actual }));
    plan.value = res?.plan && typeof res.plan === 'object' ? res.plan : null;
  } catch (e) {
    sedes.value = [];
    plan.value = null;
    errorApi.value = e?.message || t('loadError');
  } finally {
    cargando.value = false;
  }
}

const estadoAbrevMap = {
  'San Luis Potosí': 'SLP',
  'Ciudad de México': 'CDMX',
  'Nuevo León': 'NL',
  'Jalisco': 'JAL',
  'Querétaro': 'QRO',
};
const abreviarEstado = (estado) => estadoAbrevMap[estado] || estado;
const cityLine = (gym) =>
  [gym.ciudad, gym.estado ? abreviarEstado(gym.estado) : ''].filter(Boolean).join(', ');

/* Ciudad que falta en la dirección (evita mostrarla dos veces) */
const normalize = (str) =>
  String(str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const extraCity = (gym) =>
  gym.ciudad && normalize(gym.address).includes(normalize(gym.ciudad)) ? '' : cityLine(gym);

/* ---------- Idioma ---------- */
const translations = {
  es: {
    titleFirst: 'Gimnasios y',
    titleLast: 'sedes',
    gymsListDesc: 'Revisa en qué sucursales está activa tu membresía, cuáles están pausadas y a cuáles no tienes acceso.',
    nearMe: 'Cerca de mí',
    locating: 'Buscando…',
    searchPlaceholder: 'Buscar sede, ciudad o dirección…',
    filterAll: 'Todas',
    filterActive: 'Inscritas',
    filterPaused: 'Pausadas',
    filterNone: 'Sin acceso',
    filterOpen: 'Abiertas ahora',
    filterState: 'Filtrar por estado de inscripción',
    clearFilters: 'Limpiar filtros',
    statusOpen: 'Abierto',
    statusClosed: 'Cerrado',
    planTitle: 'Cobertura de tu membresía',
    planNoName: 'Membresía actual',
    scopeOneDesc: 'Tu plan te da acceso a una sola sucursal.',
    scopeManyDesc: (a, n) => `Tu plan cubre ${a} de ${n} sucursales.`,
    scopeAllDesc: 'Tu plan cubre todas las sucursales del gimnasio.',
    validUntil: 'Vigente hasta',
    pausedNoticeTitle: (n) => (n === 1 ? '1 sede pausada por cambio de membresía' : `${n} sedes pausadas por cambio de membresía`),
    pausedNoticeDesc: 'Tu plan actual ya no incluye esas sucursales. Tu historial se conserva: si vuelves a un plan que las cubra, recepción puede recuperarlas.',
    noActiveTitle: 'No tienes sedes activas',
    noActiveDesc: 'Todas tus inscripciones están pausadas. Acude a recepción para actualizar tu membresía.',
    homeTitle: 'Tu sede base',
    homeSub: 'La sede con la que trabaja tu panel: QR, pagos, clases y asistencias.',
    activeTitle: 'Incluidas en tu plan',
    activeSub: 'También puedes entrenar en estas sucursales con tu membresía.',
    pausedTitle: 'Pausadas por cambio de membresía',
    pausedSub: 'Estuviste inscrito aquí, pero tu plan actual ya no las cubre.',
    noneTitle: 'Sin acceso con tu plan',
    noneSub: 'No estás inscrito en estas sucursales. Pregunta en recepción por un plan que las incluya.',
    badgeHome: 'Sede base',
    badgeActive: 'Inscrito',
    badgePaused: 'Pausada',
    badgeNone: 'No incluida',
    pausedSince: 'Pausada desde',
    viewDetail: 'Ver detalle',
    directions: 'Cómo llegar',
    call: 'Llamar',
    loading: 'Cargando sucursales…',
    loadError: 'No se pudieron consultar las sedes.',
    retry: 'Reintentar',
    noResultsTitle: 'No encontramos sedes con ese criterio',
    noResultsDesc: 'Prueba con otro nombre o dirección, o quita algunos filtros.',
    noBranchesTitle: 'Aún no hay sedes registradas',
    noBranchesDesc: 'Cuando tu gimnasio registre sucursales, aparecerán aquí.',
    geoError: 'No se pudo obtener tu ubicación. Revisa los permisos del navegador.',
    geoUnsupported: 'Tu navegador no soporta geolocalización.',
    geoOk: 'Ordenadas por cercanía a tu ubicación.',
  },
  en: {
    titleFirst: 'Gyms &',
    titleLast: 'Branches',
    gymsListDesc: 'See where your membership is active, which branches are paused and which ones you cannot access.',
    nearMe: 'Near me',
    locating: 'Locating…',
    searchPlaceholder: 'Search branch, city or address…',
    filterAll: 'All',
    filterActive: 'Enrolled',
    filterPaused: 'Paused',
    filterNone: 'No access',
    filterOpen: 'Open now',
    filterState: 'Filter by enrollment status',
    clearFilters: 'Clear filters',
    statusOpen: 'Open',
    statusClosed: 'Closed',
    planTitle: 'Your membership coverage',
    planNoName: 'Current membership',
    scopeOneDesc: 'Your plan gives you access to one branch.',
    scopeManyDesc: (a, n) => `Your plan covers ${a} of ${n} branches.`,
    scopeAllDesc: 'Your plan covers every branch of the gym.',
    validUntil: 'Valid until',
    pausedNoticeTitle: (n) => (n === 1 ? '1 branch paused by a membership change' : `${n} branches paused by a membership change`),
    pausedNoticeDesc: 'Your current plan no longer includes those branches. Your history is kept: if you switch back to a plan that covers them, the front desk can restore them.',
    noActiveTitle: 'You have no active branches',
    noActiveDesc: 'All your enrollments are paused. Visit the front desk to update your membership.',
    homeTitle: 'Your home branch',
    homeSub: 'The branch your panel works with: QR, payments, classes and attendance.',
    activeTitle: 'Included in your plan',
    activeSub: 'You can also train at these branches with your membership.',
    pausedTitle: 'Paused by a membership change',
    pausedSub: 'You were enrolled here, but your current plan no longer covers them.',
    noneTitle: 'Not included in your plan',
    noneSub: 'You are not enrolled at these branches. Ask the front desk about a plan that includes them.',
    badgeHome: 'Home branch',
    badgeActive: 'Enrolled',
    badgePaused: 'Paused',
    badgeNone: 'Not included',
    pausedSince: 'Paused since',
    viewDetail: 'View details',
    directions: 'Directions',
    call: 'Call',
    loading: 'Loading branches…',
    loadError: 'Could not load the branches.',
    retry: 'Retry',
    noResultsTitle: "We couldn't find any branches matching that",
    noResultsDesc: 'Try another name or address, or clear active filters.',
    noBranchesTitle: 'No branches registered yet',
    noBranchesDesc: 'Branches will show up here once your gym adds them.',
    geoError: 'Could not get your location. Check your browser permissions.',
    geoUnsupported: 'Your browser does not support geolocation.',
    geoOk: 'Sorted by distance from your location.',
  },
};

const t = (key, ...args) => {
  const table = translations[currentLang.value] || translations.es;
  const v = table[key] ?? translations.es[key] ?? key;
  return typeof v === 'function' ? v(...args) : v;
};

const handleLangChange = (event) => {
  const nuevo = event?.detail?.idioma || localStorage.getItem('member-idioma');
  if (nuevo) currentLang.value = nuevo;
};

const fecha = (iso) => {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' });
};

/* ---------- Agrupación por estado ---------- */
const homeGym = computed(() => sedes.value.find((s) => s.is_home && s.estado === 'activa') || null);
const activas = computed(() => sedes.value.filter((s) => s.estado === 'activa'));
const pausadas = computed(() => sedes.value.filter((s) => s.estado === 'pausada'));
const noInscritas = computed(() => sedes.value.filter((s) => s.estado === 'no_inscrita'));

/* Resumen del plan: usa el del backend y, si no viene, lo calcula con las sedes. */
const resumen = computed(() => {
  const total = sedes.value.length;
  const a = activas.value.length;
  const p = plan.value || {};
  const alcance = ['una', 'varias', 'todas'].includes(p.alcance)
    ? p.alcance
    : a <= 1 ? 'una' : a >= total ? 'todas' : 'varias';
  return {
    tarifa: p.tarifa || '',
    alcance,
    activas: a,
    pausadas: pausadas.value.length,
    sinAcceso: noInscritas.value.length,
    total,
    vencimiento: p.vencimiento || homeGym.value?.vencimiento || null,
    estatus: p.estatus || homeGym.value?.membresia_estatus || null,
  };
});

const scopeDesc = computed(() => {
  const r = resumen.value;
  if (r.alcance === 'todas') return t('scopeAllDesc');
  if (r.alcance === 'varias') return t('scopeManyDesc', r.activas, r.total);
  return t('scopeOneDesc');
});
const estatusTone = (e) => {
  const v = normalize(e);
  if (!v) return 'neutral';
  if (v.includes('activ') && !v.includes('inactiv')) return 'ok';
  if (v.includes('pend') || v.includes('gracia')) return 'warn';
  return 'bad';
};

/* ---------- Búsqueda, filtros y orden ---------- */
const searchQuery = ref('');
const stateFilter = ref('all');
const onlyOpen = ref(false);
const sortBy = ref('relevance');

const query = computed(() => normalize(searchQuery.value.trim()));
const matchesQuery = (gym, q) =>
  !q || [gym.name, gym.ciudad, gym.estado, gym.address].some((v) => normalize(v).includes(q));

const stateOptions = computed(() => [
  { key: 'all', label: t('filterAll'), count: sedes.value.length },
  { key: 'activa', label: t('filterActive'), count: activas.value.length },
  { key: 'pausada', label: t('filterPaused'), count: pausadas.value.length },
  { key: 'no_inscrita', label: t('filterNone'), count: noInscritas.value.length },
]);

const clearFilters = () => {
  searchQuery.value = '';
  onlyOpen.value = false;
  sortBy.value = 'relevance';
  stateFilter.value = 'all';
};

/* ---------- Ubicación ---------- */
const userPos = ref(null);
const locating = ref(false);
const toRad = (deg) => (deg * Math.PI) / 180;

const distanceKm = (gym) => {
  if (!userPos.value || gym.lat == null || gym.lng == null) return null;
  const R = 6371;
  const dLat = toRad(gym.lat - userPos.value.lat);
  const dLng = toRad(gym.lng - userPos.value.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(userPos.value.lat)) * Math.cos(toRad(gym.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

const formatDistance = (gym) => {
  const d = distanceKm(gym);
  if (d == null) return '';
  return d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`;
};

const requestLocation = () => {
  if (!navigator.geolocation) {
    notify(t('geoUnsupported'), 'error');
    return;
  }
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userPos.value = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      sortBy.value = 'nearest';
      locating.value = false;
      notify(t('geoOk'), 'success');
    },
    () => {
      locating.value = false;
      notify(t('geoError'), 'error');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
};

const toggleNearest = () => {
  if (sortBy.value === 'nearest') sortBy.value = 'relevance';
  else requestLocation();
};

const sortList = (list) => {
  const copy = [...list];
  if (sortBy.value === 'name') copy.sort((a, b) => a.name.localeCompare(b.name));
  else if (sortBy.value === 'nearest' && userPos.value) copy.sort((a, b) => (distanceKm(a) ?? 1e9) - (distanceKm(b) ?? 1e9));
  return copy;
};

const passes = (gym, estado) =>
  !!gym &&
  (stateFilter.value === 'all' || stateFilter.value === estado) &&
  matchesQuery(gym, query.value) &&
  (!onlyOpen.value || gym.isOpen);

const grupos = computed(() => [
  { key: 'base', ancla: 'turtor3', title: t('homeTitle'), sub: t('homeSub'), items: passes(homeGym.value, 'activa') ? [homeGym.value] : [] },
  {
    key: 'activa', ancla: 'turtor4', title: t('activeTitle'), sub: t('activeSub'),
    items: sortList(activas.value.filter((g) => g.id !== homeGym.value?.id && passes(g, 'activa'))),
  },
  { key: 'pausada', title: t('pausedTitle'), sub: t('pausedSub'), items: sortList(pausadas.value.filter((g) => passes(g, 'pausada'))) },
  { key: 'no_inscrita', title: t('noneTitle'), sub: t('noneSub'), items: sortList(noInscritas.value.filter((g) => passes(g, 'no_inscrita'))) },
].filter((g) => g.items.length));

const badgeLabel = (gym) =>
  gym.estado === 'pausada' ? t('badgePaused') : gym.estado === 'no_inscrita' ? t('badgeNone') : gym.is_home ? t('badgeHome') : t('badgeActive');
const badgeIcon = (gym) => (gym.estado === 'pausada' ? ICON.pause : gym.estado === 'no_inscrita' ? ICON.lock : gym.is_home ? ICON.home : ICON.check);

/* ---------- Acciones ---------- */
const mapsUrl = (gym) =>
  gym.lat != null && gym.lng != null
    ? `https://www.google.com/maps/search/?api=1&query=${gym.lat},${gym.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        [gym.address, gym.ciudad, gym.estado].filter(Boolean).join(', ')
      )}`;

const telUrl = (gym) => `tel:${String(gym.phone || '').replace(/[^\d+]/g, '')}`;
const openGym = (gym) => router.push({ name: 'member-gym-detail', params: { id: gym.id } });

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('language-changed', handleLangChange);
  void cargarGimnasios();
});

onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('language-changed', handleLangChange);
});
</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <FfEncabezado id="turtor1" icono="edificio" :titulo="t('titleFirst')" :acento="t('titleLast')" :detalle="t('gymsListDesc')" />

    <div v-if="cargando" class="mp-tarjetas" role="status" :aria-label="t('loading')"><div v-for="n in 3" :key="n" class="mp-hueso"></div></div>
    <div v-else-if="errorApi" class="mp-vacio" role="alert"><span>{{ errorApi }}</span><FfButton variante="secundario" @click="cargarGimnasios">{{ t('retry') }}</FfButton></div>
    <div v-else-if="!sedes.length" class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.pin" /></svg><strong>{{ t('noBranchesTitle') }}</strong><span>{{ t('noBranchesDesc') }}</span></div>

    <template v-else>
      <section id="turtor2" class="mp-panel" :aria-label="t('planTitle')">
        <header class="mp-cab">
          <div><h2>{{ resumen.tarifa || t('planNoName') }}</h2><p>{{ scopeDesc }}<template v-if="resumen.vencimiento">{{ ' ' + t('validUntil') }} {{ fecha(resumen.vencimiento) }}.</template></p></div>
          <span v-if="resumen.estatus" class="mp-etq" :class="{ ok: 'ok', warn: 'aviso', bad: 'peligro' }[estatusTone(resumen.estatus)]">{{ resumen.estatus }}</span>
        </header>
        <p v-if="!resumen.activas || resumen.pausadas" class="mp-nota" :class="resumen.activas ? 'aviso' : 'peligro'"><span><strong>{{ resumen.activas ? t('pausedNoticeTitle', resumen.pausadas) : t('noActiveTitle') }}</strong>{{ resumen.activas ? t('pausedNoticeDesc') : t('noActiveDesc') }}</span></p>
      </section>

      <div class="mp-barra">
        <FfField v-if="sedes.length > 3" v-model="searchQuery" class="mp-busca" type="search" :placeholder="t('searchPlaceholder')" :aria-label="t('searchPlaceholder')" />
        <div class="mp-chips" role="radiogroup" :aria-label="t('filterState')">
          <button v-for="opt in stateOptions.filter((o) => o.count)" :key="opt.key" type="button" role="radio" class="mp-chip" :aria-checked="stateFilter === opt.key" @click="stateFilter = opt.key">{{ opt.label }} <b>{{ opt.count }}</b></button>
          <button type="button" class="mp-chip" :aria-pressed="onlyOpen" @click="onlyOpen = !onlyOpen">{{ t('filterOpen') }}</button>
          <button type="button" class="mp-chip" :aria-pressed="sortBy === 'nearest'" :disabled="locating" @click="toggleNearest">{{ locating ? t('locating') : t('nearMe') }}</button>
        </div>
      </div>

      <section v-for="grupo in grupos" :id="grupo.ancla" :key="grupo.key" class="se-grupo">
        <header class="mp-cab"><div><h2>{{ grupo.title }}</h2><p>{{ grupo.sub }}</p></div></header>
        <div class="mp-tarjetas" :class="{ base: grupo.key === 'base' }">
          <article v-for="gym in grupo.items" :key="gym.id" class="mp-tarjeta">
            <div class="mp-foto">
              <img :src="gym.image" alt="" loading="lazy" @error="fotoError" />
              <div class="mp-etqs"><span class="mp-etq" :class="gym.isOpen ? 'ok' : 'peligro'">{{ gym.isOpen ? t('statusOpen') : t('statusClosed') }}</span><span v-if="formatDistance(gym)" class="mp-etq">{{ formatDistance(gym) }}</span></div>
            </div>
            <div class="mp-cuerpo">
              <div class="se-nombre"><h3 class="mp-nombre">{{ gym.name }}</h3><span class="mp-etq" :class="{ activa: 'ok', pausada: 'aviso' }[gym.estado]"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="badgeIcon(gym)" /></svg>{{ badgeLabel(gym) }}</span></div>
              <ul class="mp-datos">
                <li v-if="gym.address"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.pin" /></svg><span>{{ gym.address }}<template v-if="extraCity(gym)">, {{ extraCity(gym) }}</template></span></li>
                <li><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.clock" /></svg><span>{{ gym.schedule }}</span></li>
              </ul>
              <p v-if="gym.estado === 'pausada' && gym.pausa" class="mp-sub"><template v-if="gym.pausa.fecha">{{ t('pausedSince') }} {{ fecha(gym.pausa.fecha) }}. </template><template v-if="gym.pausa.tarifa_nueva">{{ gym.pausa.tarifa_anterior || '—' }} → {{ gym.pausa.tarifa_nueva }}</template></p>
              <div class="mp-acciones">
                <FfButton :variante="gym.estado === 'activa' ? 'primario' : 'secundario'" @click="openGym(gym)">{{ t('viewDetail') }}</FfButton>
                <a class="mp-redondo" :href="mapsUrl(gym)" target="_blank" rel="noopener noreferrer" :aria-label="`${t('directions')}: ${gym.name}`"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.nav" /></svg></a>
                <a v-if="gym.phone" class="mp-redondo" :href="telUrl(gym)" :aria-label="`${t('call')}: ${gym.name}`"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.phone" /></svg></a>
              </div>
            </div>
          </article>
        </div>
      </section>

      <div v-if="!grupos.length" class="mp-vacio"><strong>{{ t('noResultsTitle') }}</strong><span>{{ t('noResultsDesc') }}</span><FfButton variante="secundario" @click="clearFilters">{{ t('clearFilters') }}</FfButton></div>
    </template>
  </div>
</template>

<style scoped>
.se-grupo { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.se-nombre { display: grid; gap: 7px; }
.mp-vacio strong { color: var(--ui-title); }
.base { grid-template-columns: minmax(0, 1fr); }
@media (min-width: 860px) {
  .base .mp-tarjeta { flex-direction: row; }
  .base .mp-foto { width: 46%; aspect-ratio: auto; min-height: 270px; }
  .base .mp-foto img { position: absolute; inset: 0; }
  .base .mp-cuerpo { justify-content: center; gap: 16px; padding: 28px; }
  .base .mp-nombre { font-size: 1.7rem; }
  .base .mp-acciones { margin-top: 0; }
}
</style>
