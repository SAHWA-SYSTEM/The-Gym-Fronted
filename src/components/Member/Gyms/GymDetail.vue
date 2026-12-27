<script setup>
import { regionActual, zonaActual } from '@/utils/region';
import { enlaceWhatsApp } from '@/utils/whatsapp';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import '../miembro.css';
import FfButton from '@/components/ui/FfButton.vue';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { solicitudMiembro } from '../memberSesion.js';

const route = useRoute();
const router = useRouter();
const currentLang = ref(localStorage.getItem('member-idioma') || 'es');
const toastRef = ref(null);
const notify = (message, type = 'info') => toastRef.value?.notify(message, type, 4000);

/* Misma API pública que usa el horario de la página web */
const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const ZONA = zonaActual();

/* ---------- Iconos ---------- */
const ICON = {
  back: 'M19 12H5M12 19l-7-7 7-7',
  pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  nav: 'M3 11l19-9-9 19-2-8-8-2z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18',
  phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8.01 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z',
  chat: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z',
  mail: 'M4 4h16v16H4zM4 7l8 6 8-6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  check: 'M20 6L9 17l-5-5',
  down: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  copy: 'M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM5 15V6a2 2 0 0 1 2-2h9',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  pause: 'M9 5v14M15 5v14',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z',
};

/* ---------- Estado ---------- */
const cargando = ref(true);
const errorApi = ref('');
const selectedBranchId = ref(0);
const copied = ref(false);

const bloques = ref([]);
const cargandoClases = ref(false);
const errorClases = ref('');
const todayKey = ref('');
const nowMin = ref(-1);

const gymData = ref({
  name: '',
  logo: null,
  image: null,
  description: '',
  amenities: [],
  branches: [],
});

const DAYS = [
  { key: 'monday', alt: ['lunes', 'lun', 'mon'] },
  { key: 'tuesday', alt: ['martes', 'mar', 'tue'] },
  { key: 'wednesday', alt: ['miercoles', 'mie', 'wed'] },
  { key: 'thursday', alt: ['jueves', 'jue', 'thu'] },
  { key: 'friday', alt: ['viernes', 'vie', 'fri'] },
  { key: 'saturday', alt: ['sabado', 'sab', 'sat'] },
  { key: 'sunday', alt: ['domingo', 'dom', 'sun'] },
];

const COLORS = {
  'entrenamiento funcional': '#f6a09c',
  'gap': '#ffc49a',
  'glute bands': '#7ee8b0',
  'tabata': '#ff8fa3',
  'circuito': '#ffb37a',
  'zumba': '#ff8fd8',
  'core': '#5eead4',
  'meta hit': '#ffc49a',
  'full body': '#ffd36b',
  'power rebounder': '#fff07a',
  'clase libre': '#d4d4d4',
};

const hexValido = (c) => (/^#[0-9a-f]{6}$/i.test(String(c || '').trim()) ? String(c).trim() : '');

/* ---------- Sede actual ---------- */
const currentBranch = computed(
  () =>
    gymData.value.branches.find((b) => Number(b.id) === Number(selectedBranchId.value)) || {
      id: 0, name: '', address: '', ciudad: '', estado: '', phone: '', email: '', manager: '',
      lat: null, lng: null, hours: {}, today_hours: '', isOpen: false, is_enrolled: false,
    }
);

/* Estado del miembro en la sede: activa | pausada (cambio_membresia) | no_inscrita. */
const enrollState = computed(() => {
  const e = String(currentBranch.value.estado_inscripcion || '').toLowerCase();
  if (['activa', 'pausada', 'no_inscrita'].includes(e)) return e;
  return currentBranch.value.is_enrolled ? 'activa' : 'no_inscrita';
});
const enrollLabel = computed(() => t({ activa: 'enrolled', pausada: 'pausedHere', no_inscrita: 'notEnrolled' }[enrollState.value]));
const enrollIcon = computed(() => ({ activa: ICON.check, pausada: ICON.pause, no_inscrita: ICON.lock }[enrollState.value]));
const fechaCorta = (iso) => {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' });
};
const isOpenNow = computed(() => Boolean(currentBranch.value.isOpen));
const initials = computed(() => (gymData.value.name || 'FF').slice(0, 2).toUpperCase());

const logoRoto = ref(false);
const fotoRota = ref(false);

const normalizarDiaKey = (raw) => {
  const clean = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
  return DAYS.find((d) => d.key === clean || d.alt.includes(clean))?.key || clean;
};

const normalizarBloque = (b, idx) => ({
  id: b.id || b.ID_Bloque || idx,
  dia: normalizarDiaKey(b.dia || b.Dia || b.Dia_semana),
  titulo: String(b.titulo || b.nombre || b.Nombre || 'Clase').trim(),
  color: hexValido(b.color || b.Color),
  inicio: String(b.inicio || b.Hora_Inicio || '08:00').slice(0, 5),
  fin: String(b.fin || b.Hora_Fin || '09:00').slice(0, 5),
});

/* ---------- Carga de datos ---------- */
let solicitud = 0;
let respaldoBloques = [];

async function cargarClases(sedeId = selectedBranchId.value) {
  const turno = solicitud;
  cargandoClases.value = true;
  errorClases.value = '';
  try {
    const r = await fetch(`${API}/api/public/horario-clases/${sedeId}`, {
      headers: { Accept: 'application/json' },
    });
    const json = await r.json().catch(() => null);
    if (!r.ok || !json) throw new Error(json?.message || t('classesError'));
    if (turno !== solicitud) return;
    const lista = Array.isArray(json.bloques) ? json.bloques : [];
    bloques.value = (lista.length ? lista : respaldoBloques).map(normalizarBloque);
  } catch (e) {
    if (turno !== solicitud) return;
    bloques.value = respaldoBloques.map(normalizarBloque);
    if (!bloques.value.length) errorClases.value = e?.message || t('classesError');
  } finally {
    if (turno === solicitud) cargandoClases.value = false;
  }
}

async function cargarDetalle() {
  const turno = ++solicitud;
  const id = Number(route.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    errorApi.value = t('invalidId');
    cargando.value = false;
    return;
  }
  cargando.value = true;
  errorApi.value = '';
  errorClases.value = '';
  copied.value = false;
  logoRoto.value = false;
  fotoRota.value = false;
  bloques.value = [];

  try {
    const res = await solicitudMiembro(`/api/member/gimnasios/${id}`);
    if (turno !== solicitud) return;
    const sede = res?.sede;
    if (!sede) throw new Error(t('noBranch'));

    const lista = Array.isArray(res.sedes) && res.sedes.length ? res.sedes : [sede];
    const branches = lista.map((x) => ({
      ...x,
      phone: x.phone || '',
      email: x.email || '',
      manager: x.manager || '',
      hours: x.hours || {},
      isOpen: Boolean(x.isOpen),
    }));

    gymData.value = {
      name: res?.gimnasio?.nombre || sede.gym_name || 'Mi gimnasio',
      logo: sede.logo || res?.gimnasio?.logo_url || null,
      image: sede.image || null,
      description: sede.description || '',
      amenities: Array.isArray(sede.amenities) ? sede.amenities : [],
      branches,
    };

    respaldoBloques =
      [res?.bloques, res?.horario_clases, sede.bloques, sede.horario_clases].find(
        (x) => Array.isArray(x) && x.length
      ) || [];

    selectedBranchId.value = Number(sede.id);
    void cargarClases(Number(sede.id));
  } catch (e) {
    if (turno === solicitud) errorApi.value = e?.message || t('loadError');
  } finally {
    if (turno === solicitud) cargando.value = false;
  }
}

/* ---------- Ubicación ---------- */
const exactCoords = computed(() => {
  const b = currentBranch.value;
  const lat = b.lat != null && b.lat !== '' ? Number(b.lat) : NaN;
  const lng = b.lng != null && b.lng !== '' ? Number(b.lng) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
});

const sinAcentos = (v) =>
  String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* Ciudad y estado solo se agregan si la dirección no los trae ya */
const addressParts = computed(() => {
  const b = currentBranch.value;
  const base = sinAcentos(b.address);
  const extras = [b.ciudad, b.estado].filter((x) => x && !base.includes(sinAcentos(x)));
  return [b.address, ...extras].filter(Boolean);
});
const direccionCompleta = computed(() => addressParts.value.join(', ') || t('noAddress'));

const locationQuery = computed(() => {
  if (exactCoords.value) return `${exactCoords.value.lat},${exactCoords.value.lng}`;
  return addressParts.value.length ? [...addressParts.value, 'México'].join(', ') : '';
});
const encodedQuery = computed(() => encodeURIComponent(locationQuery.value));

const mapUrl = computed(() =>
  locationQuery.value
    ? `https://maps.google.com/maps?q=${encodedQuery.value}&t=m&z=${exactCoords.value ? 17 : 16}&output=embed`
    : ''
);
const directionsUrl = computed(() =>
  locationQuery.value ? `https://www.google.com/maps/dir/?api=1&destination=${encodedQuery.value}` : ''
);
const openMapsUrl = computed(() =>
  locationQuery.value ? `https://www.google.com/maps/search/?api=1&query=${encodedQuery.value}` : ''
);
const wazeUrl = computed(() => {
  if (!locationQuery.value) return '';
  const c = exactCoords.value;
  return c
    ? `https://waze.com/ul?ll=${c.lat},${c.lng}&navigate=yes&zoom=17`
    : `https://waze.com/ul?q=${encodedQuery.value}&navigate=yes`;
});

const copyAddress = async () => {
  try {
    await navigator.clipboard.writeText(direccionCompleta.value);
    copied.value = true;
    notify(t('copiedOk'), 'success');
    setTimeout(() => (copied.value = false), 1800);
  } catch {
    notify(t('copyError'), 'warning');
  }
};

/* ---------- Acciones ---------- */
const goBack = () => router.push({ name: 'member-gyms-list' });
const selectBranch = (branch) => {
  if (branch?.id && Number(branch.id) !== Number(route.params.id)) {
    router.push({ name: 'member-gym-detail', params: { id: branch.id } });
  }
};
const contactOwner = () => {
  const enlace = enlaceWhatsApp(currentBranch.value.phone, `${t('waMessage')} ${currentBranch.value.name}.`);
  if (!enlace) return notify(t('noPhone'), 'warning');
  window.open(
    enlace,
    '_blank',
    'noopener,noreferrer'
  );
};
const handleJoin = () => notify(t('joinInfo'), 'info');
const telUrl = computed(() => `tel:${String(currentBranch.value.phone || '').replace(/[^\d+]/g, '')}`);

/* ---------- Horario de la sede ---------- */
const scheduleRows = computed(() =>
  DAYS.map((d) => {
    const h = currentBranch.value.hours?.[d.key];
    const abierto = Boolean(h?.abierto && h?.inicio && h?.fin);
    return {
      key: d.key,
      label: t(d.key),
      abierto,
      time: abierto ? `${String(h.inicio).slice(0, 5)} - ${String(h.fin).slice(0, 5)}` : t('closedDay'),
    };
  })
);

/* ---------- Calendario de clases ---------- */
const aMinutos = (h) => {
  const [a = '0', b = '0'] = String(h).split(':');
  return Number(a) * 60 + Number(b);
};
const hora12 = (min) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')}`;
const periodo = (min) => (min % 1440 >= 720 ? 'pm' : 'am');
const fmt = (min) => `${hora12(min)} ${periodo(min)}`;

const colorMap = computed(() => {
  const m = {};
  for (const b of bloques.value) if (b.color) m[b.titulo.toLowerCase()] = b.color;
  return m;
});
const colorOf = (name) => {
  const k = String(name).toLowerCase();
  return colorMap.value[k] || COLORS[k] || '#f6a09c';
};

/* Lunes a viernes siempre; sábado y domingo solo si tienen clases */
const visibleDays = computed(() =>
  DAYS.filter((d, i) => i < 5 || bloques.value.some((b) => b.dia === d.key))
);

const rows = computed(() => {
  const mapa = new Map();
  for (const b of bloques.value) {
    if (!DAYS.some((d) => d.key === b.dia)) continue;
    const clave = `${b.inicio}|${b.fin}`;
    if (!mapa.has(clave)) {
      const start = aMinutos(b.inicio);
      const end = aMinutos(b.fin);
      mapa.set(clave, {
        key: clave,
        time: `${hora12(start)} – ${hora12(end)}`,
        period: periodo(start),
        start,
        end: end > start ? end : start + 60,
        days: {},
      });
    }
    (mapa.get(clave).days[b.dia] ||= []).push({
      id: b.id,
      name: b.titulo,
      color: b.color || colorOf(b.titulo),
    });
  }
  return [...mapa.values()].sort((a, b) => a.start - b.start || a.end - b.end);
});

const isLive = (day, r) => day === todayKey.value && nowMin.value >= r.start && nowMin.value < r.end;
const isPast = (day, r) => day === todayKey.value && nowMin.value >= r.end;

const countOf = (day) => rows.value.reduce((n, r) => n + (r.days[day]?.length || 0), 0);

/* Semana agrupada por día (vista de celular) */
const weekByDay = computed(() =>
  visibleDays.value.map((d) => ({
    key: d.key,
    items: rows.value.flatMap((r) => (r.days[d.key] || []).map((c) => ({ ...c, row: r }))),
  }))
);

/* Aviso: clase en curso, siguiente clase o día de descanso */
const banner = computed(() => {
  const hoy = rows.value.filter((r) => r.days[todayKey.value]);
  const nombres = (r) => r.days[todayKey.value].map((c) => c.name).join(' / ');
  const live = hoy.find((r) => isLive(todayKey.value, r));
  if (live) {
    return { live: true, title: t('liveNow'), text: `${nombres(live)} · ${t('endsAt')} ${fmt(live.end)}`, color: live.days[todayKey.value][0].color };
  }
  const next = hoy.find((r) => r.start > nowMin.value);
  if (next) {
    return { title: t('nextClass'), text: `${nombres(next)} · ${fmt(next.start)}`, color: next.days[todayKey.value][0].color };
  }
  const desde = DAYS.findIndex((d) => d.key === todayKey.value);
  const proximo = DAYS.map((_, i) => DAYS[(desde + i + 1) % 7]).find((d) => countOf(d.key));
  return {
    title: hoy.length ? t('doneToday') : t('restToday'),
    text: proximo ? `${t('seeYou')} ${t(proximo.key).toLowerCase()}.` : '',
  };
});

const facts = computed(() => {
  const list = rows.value;
  return [
    { etiqueta: t('kpiToday'), valor: currentBranch.value.today_hours || '—' },
    { etiqueta: t('kpiClasses'), valor: list.length ? visibleDays.value.reduce((n, d) => n + countOf(d.key), 0) : '—' },
    { etiqueta: t('kpiFirst'), valor: list.length ? fmt(list[0].start) : '—' },
    { etiqueta: t('kpiAmenities'), valor: gymData.value.amenities.length },
  ];
});

/* ---------- Idioma ---------- */
const translations = {
  es: {
    back: 'Regresar a sedes', loading: 'Cargando sede…', retry: 'Reintentar',
    invalidId: 'Identificador de sede inválido.', noBranch: 'La API no devolvió la sede solicitada.',
    loadError: 'No fue posible consultar la sede.', branches: 'Cambiar de sede',
    openNow: 'Abierto ahora', closedNow: 'Cerrado ahora', enrolled: 'Estás inscrito aquí',
    pausedHere: 'Pausada por cambio de membresía', notEnrolled: 'No incluida en tu plan',
    pausedTitle: 'Tu inscripción en esta sede está pausada',
    pausedDesc: 'Cambiaste a un plan que ya no incluye esta sucursal. Tu historial se conserva; recepción puede recuperarla si vuelves a un plan que la cubra.',
    pausedSince: 'Pausada desde',
    notEnrolledTitle: 'No estás inscrito en esta sede',
    notEnrolledDesc: 'Puedes consultar su horario y ubicación, pero tu membresía actual no te da acceso aquí.',
    joinCta: 'Consultar inscripción', joinInfo: 'Para inscribirte en otra sede, solicita el cambio en recepción.',
    howToGetThere: 'Cómo llegar', whatsapp: 'WhatsApp', call: 'Llamar',
    kpiToday: 'Horario de hoy', kpiClasses: 'Clases por semana', kpiFirst: 'Primera clase', kpiAmenities: 'Amenidades',
    classesTitle: 'Calendario de clases', byDay: 'Por día', weekView: 'Semana', hour: 'Hora',
    morning: 'Mañana', afternoon: 'Tarde y noche', today: 'Hoy', live: 'En vivo',
    liveNow: 'En curso ahora', endsAt: 'termina a las', nextClass: 'Siguiente clase hoy',
    doneToday: 'Por hoy terminamos', restToday: 'Hoy no hay clases', seeYou: 'Nos vemos el',
    noClassesDay: 'No hay clases este día.', noClasses: 'Aún no hay clases registradas para esta sede.',
    classesError: 'No se pudo consultar el horario de clases.', loadingClasses: 'Cargando clases…',
    swipe: 'Desliza para cambiar de día', classOne: 'clase', classMany: 'clases', showSchedule: 'Ver horario', hideSchedule: 'Ocultar horario', scroll: 'Desliza la tabla para ver todos los días',
    mapTitle: 'Ubicación', exactPin: 'Coordenadas exactas', addressPin: 'Por dirección registrada',
    addressLabel: 'Dirección', noAddress: 'Dirección no registrada', copyBtn: 'Copiar',
    copiedOk: 'Dirección copiada', copyError: 'No se pudo copiar la dirección.', openMaps: 'Ver en Maps',
    noMap: 'Esta sede todavía no tiene dirección ni coordenadas registradas.',
    scheduleTitle: 'Horarios de la sede', closedDay: 'Cerrado', contactTitle: 'Contacto de la sede',
    phone: 'Teléfono', email: 'Correo', manager: 'Encargado', noPhone: 'No hay teléfono registrado para el gimnasio.',
    waMessage: 'Hola, me gustaría consultar información sobre la sede',
    about: 'Acerca del gimnasio', amenities: 'Amenidades y servicios',
    monday: 'Lunes', tuesday: 'Martes', wednesday: 'Miércoles', thursday: 'Jueves',
    friday: 'Viernes', saturday: 'Sábado', sunday: 'Domingo',
  },
  en: {
    back: 'Back to gyms', loading: 'Loading branch…', retry: 'Retry',
    invalidId: 'Invalid branch ID.', noBranch: 'The API did not return the requested branch.',
    loadError: 'Could not load the branch.', branches: 'Switch branch',
    openNow: 'Open now', closedNow: 'Closed now', enrolled: 'You are enrolled here',
    pausedHere: 'Paused by membership change', notEnrolled: 'Not included in your plan',
    pausedTitle: 'Your enrollment at this branch is paused',
    pausedDesc: 'You switched to a plan that no longer includes this branch. Your history is kept; the front desk can restore it if you return to a plan that covers it.',
    pausedSince: 'Paused since',
    notEnrolledTitle: 'You are not enrolled at this branch',
    notEnrolledDesc: 'You can check its schedule and location, but your current membership does not give you access here.',
    joinCta: 'Ask about enrollment', joinInfo: 'To enroll at another branch, ask for the change at the front desk.',
    howToGetThere: 'Directions', whatsapp: 'WhatsApp', call: 'Call',
    kpiToday: "Today's hours", kpiClasses: 'Classes per week', kpiFirst: 'First class', kpiAmenities: 'Amenities',
    classesTitle: 'Class calendar', byDay: 'By day', weekView: 'Week', hour: 'Time',
    morning: 'Morning', afternoon: 'Afternoon & evening', today: 'Today', live: 'Live',
    liveNow: 'Happening now', endsAt: 'ends at', nextClass: 'Next class today',
    doneToday: "That's all for today", restToday: 'No classes today', seeYou: 'See you on',
    noClassesDay: 'No classes scheduled for this day.', noClasses: 'No classes registered for this branch yet.',
    classesError: 'Could not load the class schedule.', loadingClasses: 'Loading classes…',
    swipe: 'Swipe to change day', classOne: 'class', classMany: 'classes', showSchedule: 'Show schedule', hideSchedule: 'Hide schedule', scroll: 'Swipe the table to see every day',
    mapTitle: 'Location', exactPin: 'Exact coordinates', addressPin: 'By registered address',
    addressLabel: 'Address', noAddress: 'No registered address', copyBtn: 'Copy',
    copiedOk: 'Address copied', copyError: 'Could not copy the address.', openMaps: 'Open in Maps',
    noMap: 'This branch does not have a registered address or coordinates yet.',
    scheduleTitle: 'Branch hours', closedDay: 'Closed', contactTitle: 'Branch contact',
    phone: 'Phone', email: 'Email', manager: 'Manager', noPhone: 'No phone number registered for the gym.',
    waMessage: 'Hi, I would like information about the branch',
    about: 'About the gym', amenities: 'Amenities & services',
    monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday',
    friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday',
  },
};

const t = (key) => (translations[currentLang.value] || translations.es)[key] || translations.es[key] || key;
const handleLangChange = (e) => {
  const value = e?.detail?.idioma || localStorage.getItem('member-idioma');
  if (value) currentLang.value = value;
};

/* ---------- Reloj y ciclo de vida ---------- */
let clockTimer;
const tickClock = () => {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: ZONA }));
  nowMin.value = d.getHours() * 60 + d.getMinutes();
  todayKey.value = DAYS[(d.getDay() + 6) % 7].key;
};

onMounted(() => {
  tickClock();
  clockTimer = setInterval(tickClock, 30000);
  window.addEventListener('idioma-changed', handleLangChange);
  window.addEventListener('language-changed', handleLangChange);
  void cargarDetalle();
});

onUnmounted(() => {
  solicitud++;
  clearInterval(clockTimer);
  window.removeEventListener('idioma-changed', handleLangChange);
  window.removeEventListener('language-changed', handleLangChange);
});

watch(
  () => route.params.id,
  (id) => {
    if (id !== undefined) void cargarDetalle();
  }
);
</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <div class="sd-arriba">
      <button id="tutor-back-btn" type="button" class="mp-enlace" @click="goBack"><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.back" /></svg>{{ t('back') }}</button>
      <FfSelector v-if="gymData.branches.length > 1" id="tutor-branches-box" class="sd-cambiar" :model-value="Number(selectedBranchId)" :etiqueta="t('branches')" :opciones="gymData.branches.map((b) => ({ valor: Number(b.id), texto: b.name, detalle: b.address }))" @update:model-value="(id) => selectBranch({ id })" />
    </div>

    <template v-if="cargando"><div class="mp-hueso alto" role="status" :aria-label="t('loading')"></div><div class="mp-hueso"></div></template>
    <div v-else-if="errorApi" class="mp-vacio" role="alert"><span>{{ errorApi }}</span><FfButton variante="secundario" @click="cargarDetalle">{{ t('retry') }}</FfButton></div>

    <template v-else-if="currentBranch.id">
      <section id="tutor-hero-card" class="mp-panel sd-portada" :class="{ 'con-foto': gymData.image && !fotoRota }">
        <img v-if="gymData.image && !fotoRota" class="sd-fondo" :src="gymData.image" alt="" @error="fotoRota = true" />
        <div class="sd-id">
          <span class="mp-avatar sd-logo"><img v-if="gymData.logo && !logoRoto" :src="gymData.logo" :alt="gymData.name" @error="logoRoto = true" /><template v-else>{{ initials }}</template></span>
          <div class="sd-textos">
            <p>{{ gymData.name }}</p>
            <h1 class="ff-keep">{{ currentBranch.name }}</h1>
            <div class="mp-etqs"><span class="mp-etq" :class="isOpenNow ? 'ok' : 'peligro'">{{ isOpenNow ? t('openNow') : t('closedNow') }}</span><span class="mp-etq" :class="{ activa: 'ok', pausada: 'aviso' }[enrollState]"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="enrollIcon" /></svg>{{ enrollLabel }}</span></div>
          </div>
        </div>
        <div v-if="currentBranch.phone || enrollState === 'no_inscrita'" class="mp-acciones">
          <FfButton v-if="currentBranch.phone" variante="secundario" @click="contactOwner">{{ t('whatsapp') }}</FfButton>
          <FfButton v-if="enrollState === 'no_inscrita'" id="tutor-join-btn" @click="handleJoin">{{ t('joinCta') }}</FfButton>
          <a v-if="currentBranch.phone" class="mp-redondo" :href="telUrl" :aria-label="t('call')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.phone" /></svg></a>
        </div>
      </section>

      <div v-if="enrollState !== 'activa'" class="mp-nota aviso" role="status">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="enrollIcon" /></svg>
        <div>
          <strong>{{ enrollState === 'pausada' ? t('pausedTitle') : t('notEnrolledTitle') }}</strong>
          <p>{{ enrollState === 'pausada' ? t('pausedDesc') : t('notEnrolledDesc') }}</p>
          <p v-if="enrollState === 'pausada' && currentBranch.pausa?.fecha">{{ t('pausedSince') }} {{ fechaCorta(currentBranch.pausa.fecha) }}<template v-if="currentBranch.pausa?.tarifa_nueva">. {{ currentBranch.pausa?.tarifa_anterior || '—' }} → {{ currentBranch.pausa.tarifa_nueva }}</template></p>
        </div>
      </div>

      <FfResumen :datos="facts" />

      <section id="tutor-classes-box" class="mp-panel">
        <header class="mp-cab"><div><h2>{{ t('classesTitle') }}</h2><p v-if="rows.length">{{ banner.title }}<template v-if="banner.text">: {{ banner.text }}</template></p></div></header>
        <div v-if="cargandoClases" class="mp-hueso" role="status" :aria-label="t('loadingClasses')"></div>
        <div v-else-if="errorClases" class="mp-vacio" role="alert"><span>{{ errorClases }}</span><FfButton variante="secundario" @click="cargarClases()">{{ t('retry') }}</FfButton></div>
        <p v-else-if="!rows.length" class="mp-vacio">{{ t('noClasses') }}</p>
        <div v-else class="sd-semana">
          <section v-for="d in weekByDay" :key="d.key" class="sd-dia" :class="{ hoy: d.key === todayKey }">
            <h3>{{ t(d.key) }}<span v-if="d.key === todayKey">{{ t('today') }}</span></h3>
            <ul v-if="d.items.length">
              <li v-for="c in d.items" :key="c.id" :class="{ vivo: isLive(d.key, c.row), paso: isPast(d.key, c.row) }" :style="{ '--k': c.color }"><span>{{ c.row.time }} {{ c.row.period }}</span><strong>{{ c.name }}</strong><em v-if="isLive(d.key, c.row)">{{ t('live') }}</em></li>
            </ul>
            <p v-else>{{ t('noClassesDay') }}</p>
          </section>
        </div>
      </section>

      <div class="mp-fila">
        <section id="tutor-map-panel" class="mp-panel mp-7">
          <header class="mp-cab"><div><h2>{{ t('mapTitle') }}</h2><p>{{ direccionCompleta }}</p></div><button v-if="addressParts.length" type="button" class="mp-enlace" @click="copyAddress">{{ copied ? t('copiedOk') : t('copyBtn') }}</button></header>
          <iframe v-if="mapUrl" :key="mapUrl" class="sd-mapa" :src="mapUrl" :title="`${t('mapTitle')}: ${currentBranch.name}`" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
          <p v-else class="mp-vacio">{{ t('noMap') }}</p>
          <div v-if="mapUrl" class="mp-acciones">
            <a id="tutor-route-btn" class="sd-boton lleno" :href="directionsUrl" target="_blank" rel="noopener noreferrer">{{ t('howToGetThere') }}</a>
            <a class="sd-boton" :href="wazeUrl" target="_blank" rel="noopener noreferrer">Waze</a>
            <a class="sd-boton" :href="openMapsUrl" target="_blank" rel="noopener noreferrer">{{ t('openMaps') }}</a>
          </div>
        </section>

        <div class="mp-5 sd-col">
          <section id="tutor-schedule-box" class="mp-panel">
            <header class="mp-cab"><h2>{{ t('scheduleTitle') }}</h2></header>
            <ul class="mp-filas sd-horas"><li v-for="row in scheduleRows" :key="row.key" :class="{ hoy: row.key === todayKey, cerrado: !row.abierto }"><span>{{ row.label }}</span><b>{{ row.time }}</b></li></ul>
          </section>
          <section v-if="currentBranch.phone || currentBranch.email || currentBranch.manager" id="tutor-contact-card" class="mp-panel">
            <header class="mp-cab"><h2>{{ t('contactTitle') }}</h2></header>
            <ul class="mp-filas sd-horas">
              <li v-if="currentBranch.phone"><span>{{ t('phone') }}</span><a :href="telUrl">{{ currentBranch.phone }}</a></li>
              <li v-if="currentBranch.email"><span>{{ t('email') }}</span><a :href="`mailto:${currentBranch.email}`">{{ currentBranch.email }}</a></li>
              <li v-if="currentBranch.manager"><span>{{ t('manager') }}</span><b>{{ currentBranch.manager }}</b></li>
            </ul>
          </section>
        </div>

        <section v-if="gymData.description" id="tutor-about-box" class="mp-panel mp-7"><header class="mp-cab"><h2>{{ t('about') }}</h2></header><p class="sd-texto">{{ gymData.description }}</p></section>
        <section v-if="gymData.amenities.length" id="tutor-amenities-box" class="mp-panel mp-5"><header class="mp-cab"><h2>{{ t('amenities') }}</h2></header><ul class="mp-datos"><li v-for="a in gymData.amenities" :key="a"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON.check" /></svg><span>{{ a }}</span></li></ul></section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.sd-arriba { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.sd-cambiar { flex: 0 1 300px; }
.mp-hueso.alto { min-height: 240px; }
.sd-portada { position: relative; overflow: hidden; flex-direction: row; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 20px; }
.sd-portada > * { position: relative; }
.sd-portada.con-foto { min-height: 320px; }
.sd-portada .sd-fondo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; mask-image: linear-gradient(#000 25%, transparent 88%); }
.sd-id { flex: 1 1 320px; min-width: 0; display: flex; align-items: center; gap: 18px; }
.mp-avatar.sd-logo { width: 84px; height: 84px; border-radius: 22px; font-size: 1.6rem; }
.sd-textos { min-width: 0; display: grid; gap: 5px; }
.sd-textos p { margin: 0; color: var(--ui-accent); font-weight: 600; }
.sd-textos h1 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(1.6rem, 1.2rem + 1.6vw, 2.4rem); font-weight: 600; line-height: 1.1; overflow-wrap: anywhere; }
.con-foto .mp-etq { background: color-mix(in srgb, var(--ui-bg) 80%, transparent); }
.sd-semana { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 12px; }
.sd-dia { min-width: 0; padding: 14px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 5%, transparent); }
.sd-dia.hoy { box-shadow: inset 0 0 0 2px var(--ui-accent); }
.sd-dia h3 { display: flex; justify-content: space-between; gap: 8px; margin: 0 0 10px; color: var(--ui-title); font-family: var(--ff-font-body); font-size: 0.98rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.sd-dia h3 span { color: var(--ui-accent); font-size: 0.86rem; }
.sd-dia p { margin: 0; color: var(--ui-muted); font-size: 0.88rem; }
.sd-dia ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.sd-dia li { min-width: 0; padding: 9px 11px; border-radius: 10px; background: color-mix(in srgb, var(--k) 16%, transparent); }
.sd-dia li span { display: block; color: var(--ui-text); font-size: 0.82rem; font-variant-numeric: tabular-nums; }
.sd-dia li strong { color: var(--ui-title); font-size: 0.93rem; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.sd-dia li em { display: block; color: var(--ui-success); font-size: 0.82rem; font-style: normal; font-weight: 600; }
.sd-dia li.vivo { box-shadow: inset 0 0 0 2px var(--ui-success); }
.sd-dia li.paso { opacity: 0.55; }
.sd-mapa { width: 100%; height: 320px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.sd-boton { flex: 1 1 auto; min-height: 46px; display: grid; place-items: center; padding: 8px 18px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); color: var(--ui-title); font-weight: 600; text-decoration: none; }
.sd-boton.lleno { border-color: transparent; background: var(--ui-primary); color: var(--ui-on-primary); }
.sd-col { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 20px; }
.sd-horas > li { justify-content: space-between; padding: 11px 0; }
.sd-horas :is(b, a) { min-width: 0; color: var(--ui-title); font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.sd-horas a { color: var(--ui-accent); }
.sd-horas .hoy span { color: var(--ui-accent); font-weight: 600; }
.sd-horas .cerrado b { color: var(--ui-muted); font-weight: 500; }
.sd-texto { margin: 0; line-height: 1.65; white-space: pre-line; }
@media (max-width: 760px) {
  .sd-cambiar { flex: 1 1 100%; }
  .sd-col { gap: 16px; }
  .sd-portada .mp-acciones { width: 100%; }
  .sd-id { gap: 14px; }
  .mp-avatar.sd-logo { width: 68px; height: 68px; }
}
</style>
