/**
 * Ayudantes de una clase/evento para el socio (precio, acceso, cupo, horario, avatar del instructor…).
 * Los comparten ClassesBooking.vue y sus modales; código movido sin cambios desde ClassesBooking.vue.
 * @param {import('vue').Ref<boolean>} pagoEnLinea  ¿El gimnasio cobra en línea? (lo da /api/member/clases)
 */
import { dinero, regionActual, zonaActual } from '@/utils/region';
import { ref, computed } from 'vue';
import { useLang } from '../useLang.js';
import { sesionMiembro } from '../memberSesion.js';
import { traducciones } from './classesBooking.i18n.js';
import { parseIso } from './fechasClases.js';

export function useClaseHelpers(pagoEnLinea = ref(false)) {
  const { lang } = useLang();
  const t = computed(() => traducciones[lang.value] || traducciones.es);
  const categoryColors = {
    yoga: '#d4d4d4', spinning: '#f97316', crossfit: '#ef4444', boxing: '#eab308',
    pilates: '#14b8a6', zumba: '#ec4899'
  };
  const catColor = cat => categoryColors[cat] || 'var(--color-highlight, #d4d4d4)';
  const MINIMO_EN_LINEA = 10; // MXN; el backend valida lo mismo
  const locale = computed(() => regionActual());
  const shortDate = iso => parseIso(iso).toLocaleDateString(locale.value, { weekday: 'short', day: 'numeric', month: 'short' });
  const translateLevel = level => ({ Principiante: t.value.levelBeginner, Intermedio: t.value.levelIntermediate, Avanzado: t.value.levelAdvanced }[level] || level);
  const money = n => dinero(n);
  const PERIODO_PASES = {
    es: { ciclo: 'en tu periodo actual', semana: 'esta semana', mes: 'este mes' },
    en: { ciclo: 'in your current period', semana: 'this week', mes: 'this month' }
  };
  const passesText = p => {
    const en = lang.value === 'en';
    const cuando = (PERIODO_PASES[en ? 'en' : 'es'][p.periodo]) || PERIODO_PASES.es.ciclo;
    return en
      ? `${p.disponibles} of ${p.limite} included passes left ${cuando}`
      : `Te ${p.disponibles === 1 ? 'queda' : 'quedan'} ${p.disponibles} de ${p.limite} pases incluidos ${cuando}`;
  };
  // Cuota que pagaría el socio (backend: precio de la actividad o visita de la sede); 0 si está incluida.
  const payFee = cls => (cls.included ? 0 : Number(cls.fee ?? cls.price ?? 0));
  const priceLabel = cls => {
    if (cls.included) return t.value.included;
    const fee = payFee(cls);
    return fee > 0 ? money(fee) : t.value.payAtDesk;
  };
  const accessTone = cls => (cls.included ? 'ok' : 'warn');
  const accessHint = cls => (cls.included ? t.value.accessIncluded : (canPayOnline(cls) ? t.value.accessPaid : t.value.accessDesk));
  const canPayOnline = cls => pagoEnLinea.value && !cls.included && payFee(cls) >= MINIMO_EN_LINEA;
  // Estado del boleto: incluida, pagada o pendiente de pago en recepción.
  const ticketTone = cls => (cls.included || cls.bookingPaid || payFee(cls) <= 0 ? 'ok' : 'warn');
  const ticketStatus = cls => (cls.bookingPaid && !cls.included ? t.value.paidTicket : cls.included ? t.value.included : payFee(cls) > 0 ? `${t.value.payAtDesk} · ${money(payFee(cls))}` : t.value.freeTicket);
  const occupiedCount = cls => Number(cls.booked || 0);
  const spotsLeft = cls => Math.max(0, Number(cls.capacity || 0) - occupiedCount(cls));
  const occupancyPct = cls => (cls.capacity ? Math.min(100, Math.round(occupiedCount(cls) / cls.capacity * 100)) : 0);
  const occLevel = cls => (occupancyPct(cls) >= 100 ? 'high' : occupancyPct(cls) >= 75 ? 'mid' : 'low');
  /** Ya terminó: el servidor solo dice que comenzó, así que se compara su hora de salida con la hora de la sede. */
  const terminada = cls => {
    if (!cls.started) return false;
    const [h, m] = cls.startTime.split(':').map(Number), [ah, am] = new Date().toLocaleTimeString('en-GB', { timeZone: zonaActual(), hour: '2-digit', minute: '2-digit' }).split(':').map(Number);
    return ah * 60 + am >= h * 60 + m + Number(cls.duration || 0);
  };
  const bookLabel = cls => (terminada(cls) ? t.value.endedBtn : cls.started ? t.value.startedBtn : spotsLeft(cls) <= 0 ? t.value.fullBtn : cls.included ? t.value.bookBtn : t.value.payBookBtn);
  // Ya comenzó (hoy) o ya se registró asistencia: el backend rechaza reservar o cancelar.
  const canBook = cls => !cls.started && spotsLeft(cls) > 0;
  const canCancel = cls => !cls.started && !cls.bookingAttended;
  const endTime = cls => {
    const [h, m] = cls.startTime.split(':').map(Number);
    const minutes = h * 60 + m + Number(cls.duration || 0);
    return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  };
  const kindLabel = cls => (cls.weekly ? `${t.value.kindWeekly} ${String(t.value.days[cls.day] || '').toLowerCase()}` : t.value.kindEvent);
  const emptyImage = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="#1d1820"/><path d="M250 205h140M290 155v100M350 155v100" stroke="#d4d4d4" stroke-width="18" stroke-linecap="round"/><text x="320" y="330" text-anchor="middle" fill="#b9b0bf" font-size="25" font-family="Arial">SAHWA</text></svg>');
  const onImgError = event => { if (event.target.src !== emptyImage) event.target.src = emptyImage; };
  const logoGimnasio = computed(() => {
    const gym = sesionMiembro.gimnasio || {};
    const url = gym.logo_url || gym.logoUrl || gym.logo || '';
    return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : '';
  });
  const avataresFallidos = ref([]);
  const avatarInstructor = cls => {
    const propio = cls?.instructorAvatar;
    const foto = (typeof propio === 'string' && propio !== emptyImage && /^https?:\/\//i.test(propio)) ? propio : logoGimnasio.value;
    return foto && !avataresFallidos.value.includes(foto) ? foto : '';
  };
  const inicialInstructor = nombre => String(nombre || 'G').trim().charAt(0).toUpperCase();
  const onInstructorError = event => {
    const src = event?.target?.getAttribute('src');
    if (src && !avataresFallidos.value.includes(src)) avataresFallidos.value = [...avataresFallidos.value, src];
  };
  const posterOf = cls => cls?.images?.[0] || (cls?.image && cls.image !== emptyImage ? cls.image : undefined);

  return {
    lang, t,
    catColor, MINIMO_EN_LINEA, locale, shortDate, translateLevel, money,
    passesText, payFee, priceLabel, accessTone, accessHint, canPayOnline,
    ticketTone, ticketStatus, occupiedCount, spotsLeft, occupancyPct, occLevel,
    bookLabel, terminada, canBook, canCancel, endTime, kindLabel, emptyImage,
    onImgError, avatarInstructor, inicialInstructor, onInstructorError, posterOf
  };
}
