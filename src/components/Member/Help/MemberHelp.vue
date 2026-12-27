<script setup>
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { solicitudMiembro } from '../memberSesion.js';
import { tx } from '@/composables/useUiLang';
import { regionActual } from '@/utils/region';

const text = {
  es: {
    searchPlaceholder: 'Busca una pregunta o tema…',

    whatsapp: 'WhatsApp',
    email: 'Correo',
    phone: 'Teléfono',

    catAll: 'Todas',
    catAccount: 'Cuenta',
    catMembership: 'Membresía',
    catClasses: 'Clases',
    catProgress: 'Progreso',
    noResults: 'No encontramos resultados',
    noResultsHint: 'Prueba con otras palabras o escríbenos con el formulario.',
    clearFilters: 'Limpiar filtros',

    guidesTitle: 'Accesos directos',
    guideMembership: 'Mi membresía',
    guideMembershipDesc: 'Vigencia y renovación',
    guidePayments: 'Historial de pagos',
    guidePaymentsDesc: 'Recibos y comprobantes',
    guideClasses: 'Reservar una clase',
    guideClassesDesc: 'Horarios y cupos',
    guideProfile: 'Editar mi perfil',
    guideProfileDesc: 'Datos personales',

    formTitle: '¿No encontraste lo que buscabas?',
    fieldTopic: 'Tema',
    topicMembership: 'Membresía y pagos',
    topicClasses: 'Clases y reservas',
    topicAccount: 'Mi cuenta',
    topicOther: 'Otro',
    fieldSubject: 'Asunto',
    subjectPlaceholder: 'Resumen breve del problema',
    fieldMessage: 'Mensaje',
    messagePlaceholder: 'Describe con detalle lo que necesitas…',
    sentOk: 'Mensaje listo para enviar'
  },
  en: {
    searchPlaceholder: 'Search a question or topic…',

    whatsapp: 'WhatsApp',
    email: 'Email',
    phone: 'Phone',

    catAll: 'All',
    catAccount: 'Account',
    catMembership: 'Membership',
    catClasses: 'Classes',
    catProgress: 'Progress',
    noResults: 'No results found',
    noResultsHint: 'Try different words or send us a message using the form.',
    clearFilters: 'Clear filters',

    guidesTitle: 'Shortcuts',
    guideMembership: 'My membership',
    guideMembershipDesc: 'Validity and renewal',
    guidePayments: 'Payment history',
    guidePaymentsDesc: 'Receipts and invoices',
    guideClasses: 'Book a class',
    guideClassesDesc: 'Schedules and spots',
    guideProfile: 'Edit my profile',
    guideProfileDesc: 'Personal details',

    formTitle: "Didn't find what you were looking for?",
    fieldTopic: 'Topic',
    topicMembership: 'Membership & payments',
    topicClasses: 'Classes & bookings',
    topicAccount: 'My account',
    topicOther: 'Other',
    fieldSubject: 'Subject',
    subjectPlaceholder: 'Short summary of the issue',
    fieldMessage: 'Message',
    messagePlaceholder: 'Describe what you need in detail…',
    sentOk: 'Message ready to send'
  }
};

const tr = (key) => (text.es[key] ? tx(text.es[key], text.en[key] ?? text.es[key]) : key);

const ICON = {
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  whatsapp: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  mail: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  receipt: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  classes: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  profile: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
};

/** Contacto y horario reales de su sucursal; si el gimnasio no los tiene, no se muestran. */
const sede = ref(null);
const cargarSede = async () => {
  try {
    const d = await solicitudMiembro('/api/member/gimnasios');
    sede.value = d.sedes.find((s) => s.id === d.sede_actual_id) ?? d.sedes[0] ?? null;
  } catch { sede.value = null; }
};
const numero = computed(() => String(sede.value?.phone || '').replace(/\D/g, ''));
const contactCards = computed(() => [
  ...(numero.value ? [{ key: 'whatsapp', value: sede.value.phone, href: `https://wa.me/${numero.value}`, svg: ICON.whatsapp, external: true }] : []),
  ...(sede.value?.email ? [{ key: 'email', value: sede.value.email, href: `mailto:${sede.value.email}`, svg: ICON.mail, external: false }] : []),
  ...(numero.value ? [{ key: 'phone', value: sede.value.phone, href: `tel:+${numero.value}`, svg: ICON.phone, external: false }] : []),
]);
const DIAS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const horario = computed(() => {
  const h = sede.value?.hours;
  if (!h || !DIAS.some((d) => h[d]?.abierto)) return [];
  const dia = new Intl.DateTimeFormat(regionActual(), { weekday: 'long', timeZone: 'UTC' });
  return DIAS.map((d, i) => ({ d, nombre: dia.format(Date.UTC(2024, 0, 1 + i)), texto: h[d]?.abierto ? `${h[d].inicio} – ${h[d].fin}` : tx('Cerrado', 'Closed') }));
});

const guides = [
  { key: 'guideMembership', to: '/Member/membership', svg: ICON.star },
  { key: 'guidePayments', to: '/Member/payments-history', svg: ICON.receipt },
  { key: 'guideClasses', to: '/Member/classes', svg: ICON.classes },
  { key: 'guideProfile', to: '/Member/profile', svg: ICON.profile }
];

const categories = [
  { id: 'all', key: 'catAll' },
  { id: 'account', key: 'catAccount' },
  { id: 'membership', key: 'catMembership' },
  { id: 'classes', key: 'catClasses' },
  { id: 'progress', key: 'catProgress' }
];

const faqs = [
  {
    id: 1,
    cat: 'account',
    q: { es: '¿Cómo cambio mi contraseña o mis datos personales?', en: 'How do I change my password or personal details?' },
    a: {
      es: 'Entra a tu Perfil desde el menú de tu avatar. Ahí puedes actualizar tu nombre, teléfono y contraseña. Los cambios se guardan al presionar el botón de guardar.',
      en: 'Open your Profile from the avatar menu. There you can update your name, phone and password. Changes are saved when you press the save button.'
    }
  },
  {
    id: 2,
    cat: 'account',
    q: { es: '¿Cómo cambio de gimnasio o sucursal?', en: 'How do I switch gyms or branches?' },
    a: {
      es: 'Toca la sucursal actual en la esquina superior izquierda y elige otro de tus gimnasios. La información de la app se actualizará automáticamente.',
      en: 'Tap the current branch in the top-left corner and pick another of your gyms. The app information will refresh automatically.'
    }
  },
  {
    id: 3,
    cat: 'membership',
    q: { es: '¿Dónde veo cuándo vence mi membresía?', en: 'Where can I see when my membership expires?' },
    a: {
      es: 'En Membresía encontrarás tu plan activo, la fecha de vencimiento y los días restantes.',
      en: 'Under Membership you will find your active plan, expiry date and remaining days.'
    }
  },
  {
    id: 4,
    cat: 'membership',
    q: { es: '¿Cómo descargo un comprobante de pago?', en: 'How do I download a payment receipt?' },
    a: {
      es: 'Ve al Historial de pagos y toca el botón de descarga del pago que necesitas.',
      en: 'Go to Payment history and tap the download button of the payment you need.'
    }
  },
  {
    id: 5,
    cat: 'classes',
    q: { es: '¿Cómo reservo o cancelo una clase?', en: 'How do I book or cancel a class?' },
    a: {
      es: 'En Clases y Reservas elige la clase y el horario y confirma tu lugar. Para cancelar, abre tu reserva y presiona cancelar con la anticipación que marque tu gimnasio.',
      en: 'In Classes & Bookings choose the class and time and confirm your spot. To cancel, open your booking and press cancel within the notice period set by your gym.'
    }
  },
  {
    id: 6,
    cat: 'classes',
    q: { es: '¿Qué pasa si la clase está llena?', en: 'What if the class is full?' },
    a: {
      es: 'Abre la clase y toca «Avisarme si hay lugar». Si alguien cancela, te mandamos un aviso.',
      en: 'Open the class and tap “Notify me if a spot opens”. If someone cancels, we let you know.'
    }
  },
  {
    id: 7,
    cat: 'progress',
    q: { es: '¿Dónde reviso mi progreso y mis asistencias?', en: 'Where can I check my progress and attendance?' },
    a: {
      es: 'En Estadísticas encontrarás tu avance. También puedes ver tu calendario de asistencia y tu racha desde el Inicio.',
      en: 'In Statistics you will find your progress. You can also see your attendance calendar and streak from the Home page.'
    }
  },
  {
    id: 8,
    cat: 'progress',
    q: { es: '¿Cómo contacto a un entrenador?', en: 'How do I contact a trainer?' },
    a: {
      es: 'Entra a Entrenadores, elige al entrenador de tu gimnasio y abre su perfil. Desde ahí le escribes por WhatsApp o le llamas.',
      en: 'Go to Trainers, choose a trainer from your gym and open their profile. From there you can message them on WhatsApp or call.'
    }
  }
];

const query = ref('');
const activeCategory = ref('all');
const openFaq = ref(1);

const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const filteredFaqs = computed(() => {
  const q = normalize(query.value.trim());

  return faqs.filter((item) => {
    const matchCat = activeCategory.value === 'all' || item.cat === activeCategory.value;
    if (!matchCat) return false;
    if (!q) return true;

    const haystack = normalize(`${tx(item.q.es, item.q.en)} ${tx(item.a.es, item.a.en)}`);
    return haystack.includes(q);
  });
});

const toggleFaq = (id) => {
  openFaq.value = openFaq.value === id ? null : id;
};

const resetFilters = () => {
  query.value = '';
  activeCategory.value = 'all';
};

const topicOptions = ['topicMembership', 'topicClasses', 'topicAccount', 'topicOther'];

const form = ref({ topic: 'topicMembership', subject: '', message: '' });
const sent = ref(false);

let sentTimer = null;

const submitForm = () => {
  const asunto = form.value.subject.trim();
  const cuerpo = `${tr('fieldTopic')}: ${tr(form.value.topic)}\n${tr('fieldSubject')}: ${asunto}\n\n${form.value.message.trim()}`;
  if (numero.value) window.open(`https://wa.me/${numero.value}?text=${encodeURIComponent(cuerpo)}`, '_blank', 'noopener,noreferrer');
  else window.location.href = `mailto:${sede.value.email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  form.value = { topic: 'topicMembership', subject: '', message: '' };
  sent.value = true;
  clearTimeout(sentTimer);
  sentTimer = setTimeout(() => { sent.value = false; }, 4000);
};

onMounted(cargarSede);
onUnmounted(() => clearTimeout(sentTimer));
</script>

<template>
  <div class="mp">
    <FfEncabezado id="mhl-hero" icono="ayuda" :titulo="$tx('¿En qué te', 'How can we')" :acento="$tx('ayudamos?', 'help?')" :detalle="$tx('Respuestas rápidas o escríbenos directo.', 'Quick answers, or write to us directly.')" />

    <nav v-if="contactCards.length" id="mhl-quick" class="ay-contacto" :aria-label="$tx('Contacto', 'Contact')">
      <a v-for="c in contactCards" :key="c.key" :href="c.href" :target="c.external ? '_blank' : undefined" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="c.svg"></svg><span><strong>{{ tr(c.key) }}</strong><small>{{ c.value }}</small></span></a>
    </nav>

    <div class="mp-fila">
      <section id="mhl-faq" class="mp-panel mp-7">
        <header class="mp-cab"><h2>{{ $tx('Preguntas frecuentes', 'Frequent questions') }}</h2></header>
        <FfField v-model="query" type="search" :placeholder="tr('searchPlaceholder')" :aria-label="tr('searchPlaceholder')" />
        <div class="mp-chips" role="radiogroup" :aria-label="$tx('Tema', 'Topic')"><button v-for="cat in categories" :key="cat.id" type="button" role="radio" class="mp-chip" :aria-checked="activeCategory === cat.id" @click="activeCategory = cat.id">{{ tr(cat.key) }}</button></div>
        <ul v-if="filteredFaqs.length" class="ay-lista">
          <li v-for="item in filteredFaqs" :key="item.id">
            <button type="button" :aria-expanded="openFaq === item.id" :aria-controls="`ay-${item.id}`" @click="toggleFaq(item.id)"><span>{{ $tx(item.q.es, item.q.en) }}</span><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
            <p v-show="openFaq === item.id" :id="`ay-${item.id}`">{{ $tx(item.a.es, item.a.en) }}</p>
          </li>
        </ul>
        <div v-else class="mp-vacio"><strong>{{ tr('noResults') }}</strong><span>{{ tr('noResultsHint') }}</span><FfButton variante="secundario" @click="resetFilters">{{ tr('clearFilters') }}</FfButton></div>
      </section>

      <aside id="mhl-side" class="mp-5 ay-lado">
        <section class="mp-panel">
          <header class="mp-cab"><h2>{{ tr('guidesTitle') }}</h2></header>
          <ul class="ay-guias"><li v-for="g in guides" :key="g.to"><RouterLink :to="g.to"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="g.svg"></svg><span><strong>{{ tr(g.key) }}</strong><small>{{ tr(g.key + 'Desc') }}</small></span><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></RouterLink></li></ul>
        </section>
        <section v-if="horario.length" class="mp-panel">
          <header class="mp-cab"><h2>{{ $tx('Horario de tu gimnasio', "Your gym's hours") }}</h2></header>
          <ul class="mp-filas ay-horas"><li v-for="h in horario" :key="h.d"><span>{{ h.nombre }}</span><b>{{ h.texto }}</b></li></ul>
        </section>
      </aside>

      <section v-if="contactCards.length" id="mhl-contact" class="mp-panel mp-8">
        <header class="mp-cab"><div><h2>{{ tr('formTitle') }}</h2><p>{{ numero ? $tx('Se abrirá WhatsApp con tu mensaje listo para enviar.', 'WhatsApp will open with your message ready to send.') : $tx('Se abrirá tu correo con el mensaje listo para enviar.', 'Your email will open with the message ready to send.') }}</p></div></header>
        <form class="ay-forma" @submit.prevent="submitForm">
          <FfSelector v-model="form.topic" con-etiqueta :etiqueta="tr('fieldTopic')" :opciones="topicOptions.map((o) => ({ valor: o, texto: tr(o) }))" />
          <FfField v-model="form.subject" oracion required :maxlength="80" :label="tr('fieldSubject')" :placeholder="tr('subjectPlaceholder')" />
          <FfField v-model="form.message" as="textarea" class="ay-todo" required :rows="5" :maxlength="600" :label="tr('fieldMessage')" :placeholder="tr('messagePlaceholder')" :hint="`${form.message.length} ${$tx('de', 'of')} 600`" />
          <div class="ay-todo ay-pie"><FfButton type="submit" :disabled="!form.subject.trim() || !form.message.trim()">{{ numero ? $tx('Abrir WhatsApp', 'Open WhatsApp') : $tx('Abrir correo', 'Open email') }}</FfButton><span v-if="sent" class="mp-etq ok" role="status">{{ tr('sentOk') }}</span></div>
        </form>
      </section>
    </div>
  </div>
</template>

<style scoped>
.ay-contacto { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 14px; }
:is(.ay-contacto, .ay-guias) a { min-width: 0; min-height: 68px; display: flex; align-items: center; gap: 14px; padding: 12px 16px; border-radius: var(--ui-radius); color: var(--ui-muted); text-decoration: none; }
.ay-contacto a { border: 1px solid var(--ui-border); background: var(--ui-surface); }
.ay-guias a { background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
:is(.ay-contacto, .ay-guias) a:hover { background: color-mix(in srgb, var(--ui-text) 11%, var(--ui-surface)); }
:is(.ay-contacto, .ay-guias) a > svg:first-child { width: 24px; height: 24px; flex: none; fill: none; stroke: var(--ui-accent); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
:is(.ay-contacto, .ay-guias) span { flex: 1; min-width: 0; }
:is(.ay-contacto, .ay-guias) strong { display: block; color: var(--ui-title); font-weight: 600; line-height: 1.3; }
:is(.ay-contacto, .ay-guias) small { font-size: 0.9rem; overflow-wrap: anywhere; }
.ay-lado { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 20px; }
.ay-lista, .ay-guias { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.ay-lista { gap: 0; }
.ay-lista li + li { border-top: 1px solid color-mix(in srgb, var(--ui-text) 9%, transparent); }
.ay-lista button { width: 100%; min-height: 58px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 0; border: 0; background: none; color: var(--ui-title); font: inherit; font-weight: 600; line-height: 1.4; text-align: left; cursor: pointer; }
.ay-lista svg { color: var(--ui-muted); transition: transform var(--ui-dur) var(--ui-ease); }
.ay-lista [aria-expanded='true'] svg { transform: rotate(180deg); }
.ay-lista p { max-width: 65ch; margin: 0; padding-bottom: 18px; line-height: 1.6; }
.ay-lista button:focus-visible, :is(.ay-contacto, .ay-guias) a:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ay-horas > li { justify-content: space-between; }
.ay-horas b { color: var(--ui-title); font-weight: 600; font-variant-numeric: tabular-nums; }
.ay-forma { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); align-items: end; gap: 16px; }
.ay-todo { grid-column: 1 / -1; }
.ay-pie { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
@media (max-width: 760px) {
  .ay-contacto, .ay-forma { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .ay-lado { gap: 16px; }
  .ay-pie > .ff-ui-btn { flex: 1 1 100%; }
}
</style>
