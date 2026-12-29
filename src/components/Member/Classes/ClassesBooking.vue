<script setup>
import { textoSeguro } from '@/utils/erroresApi';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useLang } from '../useLang.js';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { solicitudMiembro, cargarSesionMiembro } from '../memberSesion.js';
import { operacionIdempotente } from '@/utils/apiCliente';
import { useClaseHelpers } from './useClaseHelpers.js';
import { dayKeys, todayStart, localIso, parseIso, addDays, mondayOf, jsDayToKey, cap } from './fechasClases.js';
import ClassCalendarModal from './ClassCalendarModal.vue';
import { tx } from '@/composables/useUiLang';
import HorarioSemanal from './HorarioSemanal.vue';
import ClassDetailModal from './ClassDetailModal.vue';
import ClassQrModal from './ClassQrModal.vue';
import ClassPayModal from './ClassPayModal.vue';

// Clave X-Idempotency-Key: un doble clic o reintento no cobra dos veces (utils/apiCliente).
const opCheckout = operacionIdempotente();

const { lang } = useLang();
const toastRef = ref(null);
const notify = (message, type = 'success', duration = 4000) => toastRef.value?.notify(message, type, duration);

const serverDay = { monday: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu', friday: 'fri', saturday: 'sat', sunday: 'sun' };

const classesList = ref([]);
const loading = ref(false);
const busy = ref(false);
const activeCategory = ref('all');
const onlyMyBookings = ref(false);
const route = useRoute();
const router = useRouter();
// ?tipo=evento (desde una notificación de evento nuevo) abre directo la vista de eventos.
const tipoDesdeRuta = () => (String(route.query.tipo || '').toLowerCase() === 'evento' ? 'event' : null);
const activeType = ref(tipoDesdeRuta() || 'all'); // 'all' | 'weekly' | 'event'
watch(() => route.query.tipo, () => { const t = tipoDesdeRuta(); if (t) activeType.value = t; });
const searchQuery = ref('');
const selectedClass = ref(null);

// Estado del pase QR de reserva
const qrClass = ref(null);

// Cobro de clases no incluidas en el plan (pago en línea o en recepción)
const payClass = ref(null);
const paying = ref(false);
const planName = ref('');
// Límite de pases incluidos del período actual (null = ilimitadas o el plan no incluye clases).
const planPases = ref(null);
const pagoEnLinea = ref(false);
const {
  t, catColor, locale, shortDate, translateLevel, passesText, priceLabel, canPayOnline, occupiedCount, spotsLeft, occupancyPct, occLevel, bookLabel, terminada, canBook, canCancel, endTime, emptyImage, onImgError, posterOf
} = useClaseHelpers(pagoEnLinea);
 // MXN; el backend valida lo mismo

const myBookings = computed(() => classesList.value.filter(c => c.myBooking).map(c => c.key));
const categoryKeys = computed(() => [...new Set(classesList.value.map(c => c.category))].sort());

/* =========================================================
   FECHAS
========================================================= */

const todayIso = localIso(todayStart());
const selectedIso = ref(todayIso);
const weekStart = ref(mondayOf(todayStart()));
const calendarOpen = ref(false);

const selectedDate = computed(() => selectedIso.value);
const selectedDateObj = computed(() => parseIso(selectedIso.value));
const selectedDateLabel = computed(() =>
  cap(selectedDateObj.value.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' }))
);

const classesByDate = computed(() => {
  const map = new Map();
  for (const c of classesList.value) {
    if (!map.has(c.date)) map.set(c.date, []);
    map.get(c.date).push(c);
  }
  return map;
});

const makeDay = d => {
  const iso = localIso(d);
  const list = classesByDate.value.get(iso) || [];
  return {
    iso,
    num: d.getDate(),
    dayKey: jsDayToKey(d.getDay()),
    isToday: iso === todayIso,
    isPast: iso < todayIso,
    count: list.length,
    colors: [...new Set(list.map(c => catColor(c.category)))].slice(0, 3),
    booked: list.some(c => c.myBooking),
    label: d.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' })
  };
};

const weekDays = computed(() => Array.from({ length: 7 }, (_, i) => makeDay(addDays(weekStart.value, i))));

const weekTitle = computed(() => {
  const s = weekStart.value;
  const e = addDays(s, 6);
  if (s.getMonth() === e.getMonth()) {
    return cap(s.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' }));
  }
  const short = (d, withYear) => d.toLocaleDateString(locale.value, withYear ? { month: 'short', year: 'numeric' } : { month: 'short' }).replace(/\./g, '');
  return cap(`${short(s, false)} – ${short(e, true)}`);
});

const minWeekStart = mondayOf(todayStart());
const lastDate = computed(() => {
  let last = addDays(todayStart(), 90);
  for (const iso of classesByDate.value.keys()) {
    const d = parseIso(iso);
    if (d > last) last = d;
  }
  return last;
});
const canPrev = computed(() => weekStart.value.getTime() > minWeekStart.getTime());
const canNext = computed(() => addDays(weekStart.value, 7).getTime() <= lastDate.value.getTime());

const selectIso = iso => {
  selectedIso.value = iso;
  const d = parseIso(iso);
  weekStart.value = mondayOf(d);
};
const goToday = () => selectIso(todayIso);
const shiftWeek = dir => {
  if ((dir < 0 && !canPrev.value) || (dir > 0 && !canNext.value)) return;
  let target = addDays(selectedDateObj.value, 7 * dir);
  if (localIso(target) < todayIso) target = todayStart();
  selectIso(localIso(target));
};

let touchX = 0;
let touchY = 0;
const onTouchStart = e => { const p = e.changedTouches[0]; touchX = p.clientX; touchY = p.clientY; };
const onTouchEnd = e => {
  const p = e.changedTouches[0];
  const dx = p.clientX - touchX;
  const dy = p.clientY - touchY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftWeek(dx < 0 ? 1 : -1);
};

// El calendario abre en el mes del día seleccionado (ClassCalendarModal).
const openCalendar = () => { calendarOpen.value = true; };
const closeCalendar = () => { calendarOpen.value = false; };
const pickCalendarDay = iso => { selectIso(iso); calendarOpen.value = false; };

const nextClassIso = computed(() => {
  let best = null;
  for (const iso of classesByDate.value.keys()) {
    if (iso > selectedIso.value && (!best || iso < best)) best = iso;
  }
  return best;
});

/* =========================================================
   FILTROS Y CÁLCULOS
========================================================= */
const normalize = str => String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const selectedDayClasses = computed(() =>
  classesList.value.filter(c => c.date === selectedDate.value).sort((a, b) => a.startTime.localeCompare(b.startTime))
);
const query = computed(() => normalize(searchQuery.value.trim()));
const matchesQuery = cls => !query.value || [cls.name, cls.instructor, t.value.cats[cls.category] || cls.category].some(s => normalize(s).includes(query.value));
const isBooked = key => myBookings.value.includes(key);
const matchesType = cls => activeType.value === 'all' || (activeType.value === 'weekly') === Boolean(cls.weekly);
const filteredDayClasses = computed(() => selectedDayClasses.value.filter(cls =>
  matchesType(cls) && (activeCategory.value === 'all' || activeCategory.value === cls.category) && (!onlyMyBookings.value || cls.myBooking) && matchesQuery(cls)));
const hasActiveFilters = computed(() => activeType.value !== 'all' || activeCategory.value !== 'all' || onlyMyBookings.value || !!query.value);
const clearFilters = () => { activeType.value = 'all'; activeCategory.value = 'all'; onlyMyBookings.value = false; searchQuery.value = ''; };
const typeOptions = computed(() => {
  const day = selectedDayClasses.value;
  return [
    { value: 'all', label: t.value.typeAll, count: day.length },
    { value: 'weekly', label: t.value.typeWeekly, count: day.filter(c => c.weekly).length },
    { value: 'event', label: t.value.typeEvent, count: day.filter(c => !c.weekly).length },
  ];
});
// Horario semanal: cada clase semanal una vez (su próxima fecha), agrupada por día de la semana.
const weeklySchedule = computed(() => {
  const unicas = new Map();
  for (const c of classesList.value) {
    if (!c.weekly || c.date < todayIso) continue;
    const prev = unicas.get(c.id);
    if (!prev || c.date < prev.date) unicas.set(c.id, c);
  }
  return dayKeys.map(day => ({
    day,
    items: [...unicas.values()].filter(c => c.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime)),
  })).filter(g => g.items.length);
});
const openWeekly = cls => { activeType.value = 'weekly'; selectIso(cls.date); openDetail(cls); };
const totalSpotsLeftToday = computed(() => selectedDayClasses.value.reduce((sum, c) => sum + spotsLeft(c), 0));
const dayCapacity = computed(() => selectedDayClasses.value.reduce((sum, c) => sum + Number(c.capacity), 0));
const resumenDia = computed(() => {
  const n = selectedDayClasses.value.length;
  return lang.value === 'en'
    ? `${n} ${n === 1 ? 'class' : 'classes'}, ${totalSpotsLeftToday.value} of ${dayCapacity.value} spots left`
    : `${n} ${n === 1 ? 'clase' : 'clases'}, ${totalSpotsLeftToday.value} de ${dayCapacity.value} lugares libres`;
});
/** La próxima clase de hoy que aún no empieza. */
const siguiente = computed(() => (selectedIso.value === todayIso ? filteredDayClasses.value.find(c => !c.started) : null));
const terminadas = computed(() => filteredDayClasses.value.filter(terminada));
const porVenir = computed(() => filteredDayClasses.value.filter(c => !terminada(c)));
const diaTerminado = computed(() => selectedIso.value === todayIso && selectedDayClasses.value.length > 0 && selectedDayClasses.value.every(terminada));
const TONO_CUPO = { low: '', mid: 'aviso', high: 'peligro' };
const ICO = {
  calendario: 'M4 6h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1M3 10.5h18M8 3.5V8M16 3.5V8',
  boleto: 'M3 9a2.500 2.500 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2.500 2.500 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1zM14 5v2.500M14 10.500v3M14 16.500V19',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h6v2h-6z',
};
const bookedClassesSorted = computed(() => classesList.value.filter(c => c.myBooking).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)));
/* =========================================================
   PASE QR (el PNG lo genera ClassQrModal en el navegador)
========================================================= */
const openQrModal = cls => {
  if (!cls?.bookingQr) return;
  qrClass.value = cls;
};

const closeQrModal = () => { qrClass.value = null; };

// El modal se monta con :key por clase: abrir otra clase reinicia su visor de medios.
const openDetail = cls => { selectedClass.value = cls; };
const closeDetail = () => { selectedClass.value = null; };

watch([selectedClass, calendarOpen, qrClass, payClass], ([cls, cal, qr, pay]) => {
  document.body.style.overflow = (cls || cal || qr || pay) ? 'hidden' : '';
});

/* =========================================================
   API
========================================================= */
async function cargarClases(silent = false) {
  if (!silent) loading.value = true;
  try {
    const res = await solicitudMiembro('/api/member/clases');
    if (!res || !Array.isArray(res.classes)) throw new Error('Respuesta de clases no válida.');
    classesList.value = res.classes.map(c => ({
      ...c,
      id: Number(c.id),
      date: String(c.date),
      key: `${c.id}|${c.date}`,
      category: String(c.category || 'general').toLowerCase(),
      day: serverDay[String(c.day).toLowerCase()] || 'mon',
      image: c.image || emptyImage,
      images: Array.isArray(c.images) ? c.images.filter(u => typeof u === 'string' && /^https?:\/\//.test(u)) : [],
      video: typeof c.video === 'string' && /^https?:\/\//.test(c.video) ? c.video : null,
      instructorAvatar: c.instructorAvatar || emptyImage,
      myBooking: Boolean(c.myBooking),
      bookingQr: c.bookingQr || null,
      bookingPaid: Boolean(c.bookingPaid),
      // La pagó aparte: su pase dice «Pagada», no «Incluida en tu plan».
      bookingCharged: Boolean(c.bookingCharged),
      bookingAttended: Boolean(c.bookingAttended),
      started: Boolean(c.started),
      canFix: Boolean(c.canFix),
      myFixed: Boolean(c.myFixed),
      weekly: c.weekly !== false,
      location: String(c.location || ''),
      // Respuestas previas a la migración no traen "included": se asume incluida (comportamiento anterior).
      included: c.included !== false,
      fee: c.fee == null ? null : Number(c.fee),
      feeConcept: c.feeConcept || '',
      passesExhausted: Boolean(c.passesExhausted),
      bookingPending: Boolean(c.bookingPending),
      // Lugar en la lista de espera de una clase llena (null si no está en la fila).
      waitlistPosition: Number(c.waitlistPosition) > 0 ? Number(c.waitlistPosition) : null
    }));
    planName.value = String(res.plan?.nombre || '');
    const pp = res.plan?.pases;
    planPases.value = pp && Number(pp.limite) > 0
      ? { limite: Number(pp.limite), disponibles: Math.max(0, Number(pp.disponibles) || 0), periodo: String(pp.periodo || 'ciclo') }
      : null;
    pagoEnLinea.value = Boolean(res.pago_en_linea);
    if (selectedClass.value) {
      selectedClass.value = classesList.value.find(c => c.key === selectedClass.value.key) || null;
    }
  } catch (e) {
    notify(textoSeguro(e, 'No se pudieron cargar las clases.'), 'error', 6000);
  } finally {
    loading.value = false;
  }
}

const bookClass = async (cls, fija = false) => {
  if (busy.value || cls.myBooking || !canBook(cls)) return;
  busy.value = true;
  try {
    const res = await solicitudMiembro('/api/member/clases/reservar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actividad_id: cls.id, fecha: cls.date, fija })
    });
    notify(fija ? `${t.value.bookedOk}: ${cls.name} (lugar fijo)` : `${t.value.bookedOk}: ${cls.name}`, 'success');
    await cargarClases(true);
    const updated = classesList.value.find(c => c.key === cls.key);
    if (updated?.bookingQr || res?.codigo_qr) {
      await openQrModal(updated || { ...cls, bookingQr: res.codigo_qr, myBooking: true });
    }
  } catch (e) {
    if (e?.status === 402 && e?.data?.codigo === 'requiere_pago') {
      // La clase no está incluida en el plan (p. ej. la tarifa cambió): se pasa al cobro.
      const cuota = e.data.cuota;
      pagoEnLinea.value = Boolean(e.data.pago_en_linea) || pagoEnLinea.value;
      openPay({ ...cls, included: false, passesExhausted: Boolean(e.data.pases_agotados), fee: cuota ? Number(cuota.monto) : 0, feeConcept: cuota?.concepto || '' });
      await cargarClases(true);
    } else {
      notify(textoSeguro(e, 'No se pudo realizar la reserva.'), 'error', 6000);
    }
  } finally {
    busy.value = false;
  }
};

// Reservar: incluida en el plan → reserva directa; si no, se muestra el cobro (en línea o en recepción).
const startBooking = cls => (cls.included ? bookClass(cls) : openPay(cls));
const openPay = cls => { if (cls) { selectedClass.value = null; payClass.value = cls; } };
const closePay = () => { if (!paying.value) payClass.value = null; };

const payOnline = async cls => {
  if (paying.value || !canPayOnline(cls)) return;
  paying.value = true;
  try {
    const res = await solicitudMiembro('/api/member/clases/checkout', {
      method: 'POST',
      headers: opCheckout.cabeceras(),
      body: JSON.stringify({ actividad_id: cls.id, fecha: cls.date })
    });
    opCheckout.renovar(); // cobro hecho: la siguiente operación usa otra clave
    const url = String(res?.checkout_url || '');
    if (!/^https:\/\/checkout\.stripe\.com\//.test(url)) throw new Error('No se pudo abrir el pago en línea. Intenta de nuevo.');
    window.location.assign(url);
  } catch (e) {
    notify(textoSeguro(e, 'No se pudo iniciar el pago.'), 'error', 6000);
    await cargarClases(true);
  } finally {
    paying.value = false;
  }
};

// Regreso desde Stripe: ?pago_clase=exito&session_id=cs_… → confirmar (el webhook puede tardar) y mostrar el boleto.
const revisarRegresoPago = async () => {
  const estadoPago = String(route.query.pago_clase || '');
  if (!estadoPago) return;
  const sessionId = String(route.query.session_id || '');
  const q = { ...route.query };
  delete q.pago_clase; delete q.session_id;
  void router.replace({ query: q });
  if (estadoPago !== 'exito' || !/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessionId)) {
    notify(t.value.payCancelled, 'info', 6000);
    return;
  }
  notify(t.value.payWaiting, 'info', 3000);
  for (let intento = 0; intento < 8; intento++) {
    try {
      const r = await solicitudMiembro(`/api/member/clases/checkout/${encodeURIComponent(sessionId)}/estado`);
      if (r?.estado === 'pagado' && r.reserva?.pagado) {
        notify(t.value.payOk, 'success');
        await cargarClases(true);
        const cls = classesList.value.find(c => c.key === `${r.reserva.actividad_id}|${r.reserva.fecha}`);
        if (cls?.bookingQr) await openQrModal(cls);
        return;
      }
      if (r?.estado === 'expirado') { notify(t.value.payExpired, 'error', 6000); await cargarClases(true); return; }
    } catch { /* reintento */ }
    await new Promise(res => setTimeout(res, 2500));
  }
  await cargarClases(true);
};

// Deja fija una reserva existente: se cancela y se vuelve a reservar con lugar fijo.
const fixSpot = async cls => {
  if (busy.value || !cls.myBooking) return;
  busy.value = true;
  try {
    // Una sola llamada: el backend convierte la reserva existente en lugar fijo sin soltar el lugar
    // (antes se cancelaba y se volvía a reservar; si la segunda llamada fallaba, se perdía la reserva).
    await solicitudMiembro('/api/member/clases/reservar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actividad_id: cls.id, fecha: cls.date, fija: true }) });
    notify(`${cls.name}: lugar fijo cada semana`, 'success');
    await cargarClases(true);
  } catch (e) {
    notify(textoSeguro(e, 'No se pudo dejar el lugar fijo.'), 'error', 6000);
    await cargarClases(true);
  } finally {
    busy.value = false;
  }
};

/** Unirse o salir de la lista de espera de una clase llena. */
const toggleWaitlist = async (cls, unirse) => {
  if (busy.value) return;
  busy.value = true;
  try {
    const res = await solicitudMiembro(unirse ? '/api/member/clases/lista-espera' : '/api/member/clases/lista-espera/salir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actividad_id: cls.id, fecha: cls.date })
    });
    notify(String(res?.message || ''), 'success');
    await cargarClases(true);
    selectedClass.value = classesList.value.find(c => c.key === cls.key) || null;
  } catch (e) {
    notify(textoSeguro(e, 'No se pudo actualizar la lista de espera.'), 'error', 6000);
  } finally {
    busy.value = false;
  }
};

const cancelBooking = async (cls, quitarFija = false) => {
  if (busy.value || !cls.myBooking || !canCancel(cls)) return;
  busy.value = true;
  try {
    await solicitudMiembro('/api/member/clases/cancelar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actividad_id: cls.id, fecha: cls.date, quitar_fija: quitarFija })
    });
    notify(`${t.value.cancelledOk}: ${cls.name}`, 'info');
    selectedClass.value = null;
    if (qrClass.value?.key === cls.key) closeQrModal();
    await cargarClases(true);
  } catch (e) {
    notify(textoSeguro(e, 'No se pudo cancelar la reserva.'), 'error', 6000);
  } finally {
    busy.value = false;
  }
};

/* =========================================================
   CICLO DE VIDA
========================================================= */
const handleKeydown = e => {
  if (e.key === 'Escape') {
    if (payClass.value) closePay();
    else if (qrClass.value) closeQrModal();
    else if (calendarOpen.value) calendarOpen.value = false;
    else selectedClass.value = null;
  }
  // Flechas del visor de medios: las maneja ClassDetailModal.
};
const refrescarAlVolver = () => { void cargarClases(true); };
let recargaReservas;

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('focus', refrescarAlVolver);
  recargaReservas = setInterval(() => { if (!document.hidden) refrescarAlVolver(); }, 30000);
  void cargarClases().then(revisarRegresoPago);
  void cargarSesionMiembro().catch(() => {});
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('focus', refrescarAlVolver);
  if (recargaReservas) clearInterval(recargaReservas);
  document.body.style.overflow = '';
});
</script>

<template>
  <NotificationSystem ref="toastRef" />

  <div class="mp clases">
    <FfEncabezado id="mcb-hero" icono="calendario" :titulo="t.mainTitle1" :acento="t.mainTitle2" :detalle="t.heroDesc">
      <FfButton variante="secundario" @click="openCalendar"><template #icono><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICO.calendario" /></svg></template><span>{{ t.calendarBtn }}</span></FfButton>
    </FfEncabezado>

    <p v-if="planPases" class="mp-nota" :class="planPases.disponibles > 0 ? 'ok' : 'aviso'"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICO.boleto" /></svg><span>{{ passesText(planPases) }}</span></p>

    <div class="mp-fila">
        <!-- Semana: siete días siempre a la vista -->
        <section id="mcb-dates" class="mp-panel mp-8 cl-semana">
          <header class="mp-cab">
            <h2>{{ weekTitle }}</h2>
            <div class="cl-mover">
              <button type="button" class="mp-redondo" :disabled="!canPrev" :aria-label="t.prevWeek" @click="shiftWeek(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button>
              <button type="button" class="mp-chip" @click="goToday">{{ t.todayShort }}</button>
              <button type="button" class="mp-redondo" :disabled="!canNext" :aria-label="t.nextWeek" @click="shiftWeek(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></button>
            </div>
          </header>
          <div class="cl-dias" role="tablist" :aria-label="weekTitle" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
            <button v-for="d in weekDays" :key="d.iso" type="button" role="tab" class="cl-dia" :class="{ hoy: d.isToday, pasado: d.isPast, vacio: !d.count }" :aria-selected="d.iso === selectedIso" :aria-label="`${d.label}, ${d.count} ${lang === 'en' ? 'classes' : 'clases'}`" @click="selectIso(d.iso)">
              <span>{{ t.daysShort[d.dayKey] }}</span><b>{{ d.num }}</b>
              <svg v-if="d.booked" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
              <i v-else :class="{ con: d.count }"></i>
            </button>
          </div>
        </section>

      <section id="my-bookings" class="mp-panel mp-4">
        <header class="mp-cab"><h2>{{ t.summaryMyBookings }}</h2><span v-if="myBookings.length">{{ myBookings.length }}</span></header>
        <ul v-if="bookedClassesSorted.length" class="mp-filas">
          <li v-for="cls in bookedClassesSorted" :key="cls.key" class="cl-reserva">
            <button type="button" class="cl-fila" @click="openDetail(cls)"><strong>{{ cls.name }}</strong><span>{{ shortDate(cls.date) }}, {{ cls.startTime }}<em v-if="cls.bookingPending"> · {{ t.pendingBadge }}</em></span></button>
            <button v-if="cls.bookingQr" type="button" class="mp-redondo" :aria-label="`${t.viewQrBtn}: ${cls.name}`" @click="openQrModal(cls)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICO.qr" /></svg></button>
            <button v-if="!cls.bookingPending" type="button" class="mp-redondo" :aria-label="`${t.cancelBookingBtn}: ${cls.name}`" :disabled="busy || !canCancel(cls)" @click="cancelBooking(cls)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
          </li>
        </ul>
        <div v-else class="mp-vacio cl-sinreservas"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICO.boleto" /></svg><span>{{ t.noBookings }}</span></div>
      </section>
    </div>

    <div class="mp-barra">
      <FfField v-model="searchQuery" class="mp-busca" type="search" :placeholder="t.searchPlaceholder" :aria-label="t.searchPlaceholder" />
      <FfSelector v-if="categoryKeys.length > 1" v-model="activeCategory" :etiqueta="t.categoryLabel || (lang === 'en' ? 'Category' : 'Categoría')" :opciones="[{ valor: 'all', texto: t.categoryAll }, ...categoryKeys.map((c) => ({ valor: c, texto: t.cats[c] || cap(c) }))]" />
      <div id="mcb-type" class="mp-chips" role="radiogroup" :aria-label="t.typeLabel">
        <button v-for="o in typeOptions" :key="o.value" type="button" role="radio" class="mp-chip" :aria-checked="activeType === o.value" @click="activeType = o.value">{{ o.label }} <b>{{ o.count }}</b></button>
        <button type="button" class="mp-chip" :aria-pressed="onlyMyBookings" @click="onlyMyBookings = !onlyMyBookings">{{ t.onlyMyBookingsLabel }}</button>
      </div>
    </div>

    <section id="mcb-list" class="cl-lista" aria-live="polite">
      <header class="mp-cab">
        <div><h2>{{ selectedDateLabel }}</h2><p v-if="selectedDayClasses.length">{{ resumenDia }}</p></div>
        <button v-if="hasActiveFilters" type="button" class="mp-enlace" @click="clearFilters">{{ t.clearFilters }}</button>
      </header>

      <p v-if="!loading && diaTerminado" class="mp-nota cl-fin"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICO.calendario" /></svg><span>{{ tx('Las clases de hoy ya terminaron.', 'Today’s classes are over.') }}</span><button v-if="nextClassIso" type="button" class="mp-enlace" @click="selectIso(nextClassIso)">{{ tx('Ver las de', 'See') }} {{ shortDate(nextClassIso) }}</button></p>

      <div class="cl-rejilla" :class="{ una: !loading && porVenir.length === 1 }">
      <template v-if="loading"><div v-for="n in 3" :key="n" class="mp-hueso"></div></template>
      <article v-for="cls in loading ? [] : porVenir" :key="cls.key" class="cl-clase" :class="{ mia: cls.myBooking, sigue: cls.key === siguiente?.key }">
        <button type="button" class="cl-abrir" :class="{ 'con-foto': posterOf(cls) }" :aria-label="`${t.detailsBtn}: ${cls.name}`" @click="openDetail(cls)">
          <img v-if="posterOf(cls)" :src="posterOf(cls)" alt="" loading="lazy" @error="onImgError" />
          <span class="cl-hora"><b>{{ cls.startTime }}</b><small>{{ tx('a', 'to') }} {{ endTime(cls) }}</small></span>
          <span v-if="cls.key === siguiente?.key" class="cl-aviso">{{ tx('Sigue', 'Up next') }}</span>
          <span v-else-if="cls.started" class="cl-aviso">{{ t.startedBtn }}</span>
        </button>
        <div class="cl-info">
          <h3 class="mp-nombre">{{ cls.name }}</h3>
          <p v-if="cls.instructor" class="cl-coach"><span aria-hidden="true">{{ cls.instructor.trim().charAt(0).toUpperCase() }}</span>{{ cls.instructor }}</p>
          <p class="mp-sub">{{ [cls.location, translateLevel(cls.level)].filter(Boolean).join(' · ') }}</p>
          <div class="mp-etqs">
            <span v-if="cls.bookingPending" class="mp-etq aviso">{{ t.pendingBadge }}</span>
            <span v-else-if="cls.myBooking" class="mp-etq ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>{{ t.bookedBadge }}</span>
            <span class="mp-etq" :class="{ aviso: !cls.included }">{{ priceLabel(cls) }}</span>
            <span v-if="!cls.weekly" class="mp-etq acento">{{ t.kindEvent }}</span>
          </div>
        </div>
        <div class="cl-lado">
          <div class="cl-cupo"><span>{{ spotsLeft(cls) }} {{ t.spotsShort }}</span><small>{{ occupiedCount(cls) }}/{{ cls.capacity }}</small></div>
          <div class="mp-medidor" :class="TONO_CUPO[occLevel(cls)]"><i :style="{ width: `${occupancyPct(cls)}%` }"></i></div>
          <div class="mp-acciones">
            <template v-if="cls.myBooking">
              <FfButton v-if="cls.bookingPending" :disabled="busy" @click="openPay(cls)">{{ t.completePayBtn }}</FfButton>
              <FfButton v-else-if="cls.bookingQr" @click="openQrModal(cls)">{{ t.viewQrBtn }}</FfButton>
              <FfButton v-if="!cls.bookingPending" variante="secundario" :disabled="busy || !canCancel(cls)" @click="cancelBooking(cls)">{{ t.cancelBookingBtn }}</FfButton>
            </template>
            <template v-else>
              <FfButton variante="secundario" @click="openDetail(cls)">{{ t.detailsBtn }}</FfButton>
              <FfButton v-if="!cls.started" :disabled="busy || !canBook(cls)" @click="startBooking(cls)">{{ bookLabel(cls) }}</FfButton>
            </template>
          </div>
        </div>
      </article>
      </div>

      <template v-if="!loading && terminadas.length">
        <h3 class="cl-subtitulo">{{ tx('Ya terminaron', 'Already over') }}</h3>
        <div class="cl-rejilla">
          <button v-for="cls in terminadas" :key="cls.key" type="button" class="cl-terminada" @click="openDetail(cls)">
            <b>{{ cls.startTime }}</b><span><strong>{{ cls.name }}</strong><small>{{ cls.instructor }}</small></span><span v-if="cls.myBooking" class="mp-etq ok">{{ cls.bookingAttended ? tx('Asististe', 'Attended') : t.bookedBadge }}</span>
          </button>
        </div>
      </template>

      <div v-if="!loading && !filteredDayClasses.length" class="mp-vacio">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICO.calendario" /></svg>
        <strong>{{ t.emptyTitle }}</strong><span>{{ t.emptyDesc }}</span>
        <div class="mp-acciones">
          <FfButton v-if="hasActiveFilters" variante="secundario" @click="clearFilters">{{ t.clearFilters }}</FfButton>
          <FfButton v-if="nextClassIso" @click="selectIso(nextClassIso)">{{ t.goNextDay }}: {{ shortDate(nextClassIso) }}</FfButton>
        </div>
      </div>
    </section>


    <section id="mcb-weekly" class="mp-panel">
      <header class="mp-cab"><div><h2>{{ t.weeklyTitle }}</h2><p v-if="weeklySchedule.length">{{ tx('Toca una clase para ver la clase y apartar tu lugar', 'Tap a class to see the class and save your spot') }}</p></div></header>
      <p v-if="!weeklySchedule.length" class="mp-sub">{{ t.weeklyEmpty }}</p>
      <HorarioSemanal v-else :grupos="weeklySchedule" @abrir="openWeekly" />
    </section>

    <ClassCalendarModal v-if="calendarOpen" :selected-iso="selectedIso" :today-iso="todayIso" :make-day="makeDay" @close="closeCalendar" @pick="pickCalendarDay" />
    <ClassDetailModal v-if="selectedClass" :key="selectedClass.key" :cls="selectedClass" :booked="isBooked(selectedClass.key)" :busy="busy" :pago-en-linea="pagoEnLinea" @close="closeDetail" @pay="openPay" @qr="openQrModal" @cancel="cancelBooking" @fix="fixSpot" @start="startBooking" @book="bookClass" @waitlist="toggleWaitlist" />
    <ClassQrModal v-if="qrClass" :key="qrClass.key" :cls="qrClass" :pago-en-linea="pagoEnLinea" @close="closeQrModal" @error="m => notify(m, 'error')" />
    <ClassPayModal v-if="payClass" :cls="payClass" :paying="paying" :plan-name="planName" :pago-en-linea="pagoEnLinea" @close="closePay" @pay-online="payOnline" />
  </div>
</template>

<style scoped>
.cl-mover { display: flex; align-items: center; gap: 8px; }
.cl-dias { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; touch-action: pan-y; }
.cl-dia { min-width: 0; min-height: 84px; display: grid; justify-items: center; align-content: center; gap: 5px; padding: 8px 2px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 7%, transparent); color: var(--ui-text); font: inherit; cursor: pointer; }
.cl-dia span { color: var(--ui-muted); font-size: 0.84rem; font-weight: 600; }
.cl-dia b { font-family: var(--ff-font-heading); font-size: 1.4rem; font-weight: 600; line-height: 1; color: var(--ui-title); }
.cl-dia i { width: 6px; height: 6px; border-radius: 50%; }
.cl-dia i.con { background: var(--ui-accent); }
.cl-dia svg { width: 14px; height: 14px; margin: -4px 0; fill: none; stroke: var(--ui-success); stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }
.cl-dia.pasado, .cl-dia.vacio { background: none; }
.cl-dia.pasado { opacity: 0.55; }
.cl-dia.hoy { box-shadow: inset 0 0 0 2px var(--ui-accent); }
.cl-dia[aria-selected='true'] { background: var(--ui-primary); opacity: 1; box-shadow: none; }
.cl-dia[aria-selected='true'] :is(span, b) { color: var(--ui-on-primary); }
.cl-dia[aria-selected='true'] i.con { background: var(--ui-on-primary); }
.cl-dia[aria-selected='true'] svg { stroke: var(--ui-on-primary); }

.cl-lista { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.cl-rejilla { min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 16px; }
.cl-clase { min-width: 0; display: flex; flex-direction: column; overflow: hidden; border: 1px solid color-mix(in srgb, var(--ui-text) 10%, transparent); border-radius: var(--ui-radius-lg); background: var(--ui-surface); transition: transform 0.3s var(--ui-ease), border-color var(--ui-dur) var(--ui-ease); }
.cl-clase.sigue { border-color: var(--ui-accent); }
.cl-clase.mia { border-color: var(--ui-success); }
.cl-abrir { position: relative; min-height: 92px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px; overflow: hidden; border: 0; background: radial-gradient(120% 160% at 100% 0, color-mix(in srgb, var(--ui-primary) 46%, transparent), transparent 70%), color-mix(in srgb, var(--ui-accent) 15%, var(--ui-surface)); color: var(--ui-title); font: inherit; text-align: left; cursor: pointer; }
.cl-abrir.con-foto { min-height: 168px; align-items: flex-end; isolation: isolate; }
.cl-abrir img { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; transition: transform 0.6s var(--ui-ease); }
.cl-abrir.con-foto::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(transparent 20%, color-mix(in srgb, var(--ui-bg) 88%, transparent)); }
.cl-hora { display: flex; align-items: baseline; gap: 8px; font-variant-numeric: tabular-nums; }
.cl-hora b { font-family: var(--ff-font-heading); font-size: 2.3rem; font-weight: 600; line-height: 1; }
.cl-hora small { color: var(--ui-text); font-size: 0.95rem; }
.cl-aviso { padding: 5px 12px; border-radius: 999px; background: color-mix(in srgb, var(--ui-bg) 72%, transparent); color: var(--ui-title); font-size: 0.82rem; font-weight: 600; }
.sigue .cl-aviso { background: var(--ui-accent); color: var(--ui-bg); }
.cl-info { min-width: 0; display: grid; align-content: start; gap: 7px; padding: 16px 18px 0; }
.cl-info .mp-etqs { margin-top: 5px; }
.cl-coach { display: flex; align-items: center; gap: 9px; margin: 0; color: var(--ui-text); font-size: 0.95rem; font-weight: 500; }
.cl-coach span { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--ui-accent) 24%, transparent); color: var(--ui-title); font-size: 0.84rem; font-weight: 700; }
@media (hover: hover) and (pointer: fine) { .cl-clase:hover { transform: translateY(-4px); border-color: color-mix(in srgb, var(--ui-accent) 60%, transparent); } .cl-clase:hover .cl-abrir img { transform: scale(1.06); } }
@media (prefers-reduced-motion: reduce) { .cl-clase:hover, .cl-clase:hover .cl-abrir img { transform: none; } }
.cl-hora small { white-space: nowrap; }
.mp .cl-subtitulo { margin: 8px 0 -4px; color: var(--ui-muted); font-family: var(--ff-font-body); font-size: 0.95rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.cl-terminada { min-width: 0; min-height: 64px; display: flex; align-items: center; gap: 14px; padding: 10px 18px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); color: var(--ui-muted); font: inherit; text-align: left; cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease); }
.cl-terminada:hover { background: color-mix(in srgb, var(--ui-text) 11%, transparent); }
.cl-terminada b { font-family: var(--ff-font-heading); font-size: 1.25rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.cl-terminada > span:not(.mp-etq) { flex: 1; min-width: 0; display: grid; }
.cl-terminada strong { color: var(--ui-text); font-weight: 600; overflow-wrap: anywhere; }
.cl-terminada small { font-size: 0.87rem; }
.cl-fin { align-items: center; flex-wrap: wrap; }
.cl-fin span { flex: 1 1 200px; }
.cl-semana { justify-content: space-between; }
.cl-sinreservas { min-height: 96px; }
.cl-lado { min-width: 0; display: grid; gap: 8px; margin-top: auto; padding: 16px 18px 18px; }
.cl-cupo { display: flex; justify-content: space-between; gap: 8px; font-size: 0.92rem; font-weight: 600; }
.cl-cupo small { color: var(--ui-muted); font-size: inherit; font-weight: 500; font-variant-numeric: tabular-nums; }
.cl-lado .mp-acciones { margin-top: 4px; }
.mp-vacio strong { color: var(--ui-title); font-size: 1.05rem; }

.cl-reserva { gap: 8px !important; }
.cl-fila { min-width: 0; flex: 1; display: grid; gap: 3px; padding: 2px 0; border: 0; background: none; color: var(--ui-muted); font: inherit; font-size: 0.9rem; text-align: left; cursor: pointer; }
.cl-fila strong { color: var(--ui-title); font-size: 0.98rem; font-weight: 600; overflow-wrap: anywhere; }
.cl-fila em { color: var(--ui-warning); font-style: normal; }

@media (min-width: 761px) {
  .una .cl-clase { display: grid; grid-template-columns: minmax(230px, 1fr) minmax(0, 1.5fr) minmax(250px, 1fr); }
  .una .cl-abrir { min-height: 178px; flex-direction: column; align-items: flex-start; justify-content: space-between; }
  .una .cl-abrir .cl-hora { order: 2; }
  .una .cl-info { align-content: center; padding: 18px 24px; }
  .una .cl-lado { align-self: center; margin: 0; padding: 18px 22px 18px 0; }
}
@media (max-width: 760px) {
  .cl-dias { gap: 4px; }
  .cl-dia { min-height: 74px; }
  .cl-dia b { font-size: 1.2rem; }
}
</style>
