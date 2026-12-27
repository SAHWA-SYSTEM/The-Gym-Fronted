<script setup>
import { ahoraLocal } from '@/utils/region';
import { enlaceWhatsApp } from '@/utils/whatsapp';
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import '../miembro.css';
import FfButton from '@/components/ui/FfButton.vue';
import FfResumen from '@/components/ui/FfResumen.vue';
import { solicitudMiembro } from '../memberSesion.js';
import AssignedPlans from './AssignedPlans.vue';
import { tx } from '@/composables/useUiLang';
const route = useRoute();
const router = useRouter();
const currentLang = ref(localStorage.getItem('member-idioma') || 'es');
const entrenador = ref(null);
const cargando = ref(true);
const errorApi = ref('');
async function cargarDetalle() {
  cargando.value = true;
  errorApi.value = '';
  const id = Number(route.params.id);
  if (!Number.isSafeInteger(id) || id < 1) { entrenador.value = null; cargando.value = false; return; }
  try {
    const res = await solicitudMiembro(`/api/member/entrenadores/${id}`);
    entrenador.value = res?.entrenador && Number(res.entrenador.id) === id ? res.entrenador : null;
  } catch (e) {
    errorApi.value = e?.message || 'No se pudo consultar el entrenador.';
  } finally { cargando.value = false; }
}
const nombreCompleto = computed(() =>
  entrenador.value
    ? `${entrenador.value.nombres} ${entrenador.value.apellidoP}${entrenador.value.apellidoM ? ' ' + entrenador.value.apellidoM : ''}`
    : ''
);
const mapsDirectionsUrl = computed(() => ubicacionMapa.value
  ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ubicacionMapa.value)}`
  : null);
/* El punto que el dueño marcó en el mapa de la sede; si no lo ha marcado, la dirección escrita. */
const ubicacionMapa = computed(() => {
  const e = entrenador.value;
  if (!e) return '';
  const lat = Number(e.sedeLat);
  const lng = Number(e.sedeLng);
  if (e.sedeLat !== null && e.sedeLng !== null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return `${lat},${lng}`;
  }
  return e.sedeDireccion || '';
});
const mapaGoogleSrc = computed(() => ubicacionMapa.value
  ? `https://maps.google.com/maps?q=${encodeURIComponent(ubicacionMapa.value)}&z=17&output=embed`
  : null);
const contactarWhatsapp = () => {
  if (!entrenador.value?.celular) return;
  const enlace = enlaceWhatsApp(entrenador.value.celular, `Hola ${entrenador.value.nombres}, te escribo desde la plataforma de SAHWA para conocer más sobre tus clases.`);
  if (enlace) window.open(enlace, '_blank', 'noopener,noreferrer');
};
/* ---------- i18n ---------- */
const traducciones = {
  es: {
    back: 'Volver a entrenadores',
    reviews: 'reseñas',
    reviewsTitle: 'Reseñas de alumnos',
    noReviews: 'Este entrenador aún no tiene reseñas.',
    yearsExp: 'Años de experiencia',
    studentsTrained: 'Alumnos entrenados',
    avgRating: 'Calificación',
    aboutTitle: 'Sobre el entrenador',
    specialtiesTitle: 'Especialidades',
    certsTitle: 'Certificaciones',
    contactTitle: 'Contacto y redes',
    phone: 'Teléfono',
    scheduleTitle: 'Horario',
    scheduleDays: 'Horario de atención',
    locationTitle: 'Ubicación de la sede',
    howToGetThere: '¿Cómo llegar?',
    recenter: 'Centrar sede',
    contactWhatsapp: 'Contactar por WhatsApp',
    call: 'Llamar',
    ctaContact: 'Contactar a este entrenador',
    notFoundTitle: 'No encontramos a este entrenador',
    notFoundDesc: 'Verifica el enlace o vuelve al listado para seleccionar al entrenador.'
  },
  en: {
    back: 'Back to trainers',
    reviews: 'reviews',
    reviewsTitle: 'Member reviews',
    noReviews: 'This trainer has no reviews yet.',
    yearsExp: 'Years of experience',
    studentsTrained: 'Students trained',
    avgRating: 'Rating',
    aboutTitle: 'About the trainer',
    specialtiesTitle: 'Specialties',
    certsTitle: 'Certifications',
    contactTitle: 'Contact & social',
    phone: 'Phone',
    scheduleTitle: 'Schedule',
    scheduleDays: 'Available hours',
    locationTitle: 'Gym location',
    howToGetThere: 'Get directions',
    recenter: 'Center gym',
    contactWhatsapp: 'Contact via WhatsApp',
    call: 'Call',
    ctaContact: 'Contact this trainer',
    notFoundTitle: "We couldn't find this trainer",
    notFoundDesc: 'Check the link or return to the list to select a trainer.'
  }
};
const t = (key) => {
  const langTable = traducciones[currentLang.value] || traducciones.es;
  return langTable[key] || traducciones.es[key] || key;
};
const handleLangChange = (e) => {
  if (e.detail && e.detail.idioma) currentLang.value = e.detail.idioma;
};
const TEL = 'M5 4h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L15 13.500l5 1.500v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z';
const promedio = computed(() => Number(entrenador.value?.calificacionPromedio ?? 0).toFixed(1));
/* ---------- Horario ---------- */
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const sinAcentos = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const hora = (x) => String(x || '').slice(0, 5);
const horarios = computed(() => (entrenador.value?.horarios || []).map((h) => {
  const n = DIAS.indexOf(sinAcentos(h.dia));
  // "Sin especificar" = el gimnasio registró la hora, pero no los días.
  return { n, dia: n < 0 ? t('scheduleDays') : currentLang.value === 'en' ? DIAS_EN[n] : h.dia, entrada: hora(h.entrada), salida: hora(h.salida), hoy: n < 0 || n === ahoraLocal().getDay() };
}).filter((h) => h.entrada && h.salida));
const deHoy = computed(() => horarios.value.find((h) => h.hoy) || null);
const atiendeAhora = computed(() => {
  const ahora = ahoraLocal().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return !!deHoy.value && ahora >= deHoy.value.entrada && ahora < deHoy.value.salida;
});
/* ---------- Portada: la suya o, si no ha subido, la del gimnasio ---------- */
const rotas = ref([]);
const portada = computed(() => [entrenador.value?.fotoPortada, entrenador.value?.portadaGym].find((u) => u && !rotas.value.includes(u)) || '');
const ICO = {
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  rutina: 'M7 6v12M17 6v12M3 9v6M21 9v6M7 12h10',
  sede: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  medalla: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.500 14 7 22l5-3 5 3-1.500-8',
};
const cifras = computed(() => {
  const e = entrenador.value;
  return [
    horarios.value.length && { etiqueta: tx('Hoy atiende', 'Available today'), valor: deHoy.value ? `${deHoy.value.entrada} – ${deHoy.value.salida}` : tx('No atiende', 'Not available'), icono: ICO.reloj },
    { etiqueta: tx('Rutinas para ti', 'Workouts for you'), valor: e?.planesAsignados || 0, icono: ICO.rutina, tono: e?.planesAsignados ? 'ok' : undefined },
    e?.sedeNombre && { etiqueta: tx('Sede', 'Branch'), valor: e.sedeNombre, icono: ICO.sede },
    e?.aniosExperiencia != null && { etiqueta: t('yearsExp'), valor: e.aniosExperiencia, icono: ICO.medalla },
    e?.alumnosEntrenados != null && { etiqueta: t('studentsTrained'), valor: e.alumnosEntrenados },
    e?.resenas.length && { etiqueta: t('avgRating'), valor: promedio.value },
  ].filter(Boolean);
});
const contactos = computed(() => {
  const e = entrenador.value, r = e?.redes || {};
  return [
    e?.celular && { nombre: t('phone'), texto: e.celular, enlace: `tel:${e.celular}` },
    r.instagram && { nombre: 'Instagram', texto: r.instagram, enlace: `https://instagram.com/${encodeURIComponent(r.instagram.replace('@', ''))}`, fuera: true },
    r.tiktok && { nombre: 'TikTok', texto: r.tiktok },
    r.facebook && { nombre: 'Facebook', texto: r.facebook },
  ].filter(Boolean);
});
const volver = () => router.back();
onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  void cargarDetalle();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
});
watch(() => route.params.id, () => {
  entrenador.value = null;
  void cargarDetalle();
});
</script>

<template>
  <div class="mp">
    <button type="button" class="mp-enlace volver" @click="volver"><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>{{ t('back') }}</button>

    <template v-if="entrenador">
      <section id="tutorial-trainer-header" class="mp-panel te-cabeza">
        <div class="te-portada"><img v-if="portada" :src="portada" alt="" @error="rotas.push(portada)" /></div>
        <div class="te-datos">
          <span class="mp-avatar te-foto"><img v-if="entrenador.foto" :src="entrenador.foto" alt="" @error="entrenador.foto = null" /><template v-else>{{ (entrenador.nombres[0] || '') + (entrenador.apellidoP[0] || '') }}</template></span>
          <div class="te-quien">
            <h1 class="ff-keep">{{ nombreCompleto }}</h1>
            <p>{{ [$tx('Entrenador', 'Trainer'), entrenador.sedeNombre, entrenador.ciudad].filter(Boolean).join(' · ') }}</p>
            <div class="mp-etqs">
              <span v-if="entrenador.esMiEntrenador" class="mp-etq ok">{{ $tx('Tu entrenador', 'Your trainer') }}</span>
              <span v-if="horarios.length" class="mp-etq" :class="{ ok: atiendeAhora }">{{ atiendeAhora ? $tx('Atiende ahora', 'Available now') : $tx('Fuera de horario', 'Off hours') }}</span>
              <span v-if="entrenador.resenas.length" class="mp-etq aviso">★ {{ promedio }} ({{ entrenador.resenas.length }})</span>
            </div>
          </div>
          <div v-if="entrenador.celular" class="mp-acciones">
            <FfButton @click="contactarWhatsapp">{{ t('contactWhatsapp') }}</FfButton>
            <a :href="`tel:${entrenador.celular}`" class="mp-redondo" :aria-label="t('call')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="TEL" /></svg></a>
          </div>
        </div>
      </section>

      <FfResumen v-if="cifras.length" id="tutorial-trainer-stats" :datos="cifras" />

      <AssignedPlans id="tutorial-trainer-plans" :entrenador-id="entrenador.id" :titulo="$tx('Rutinas que te asignó', 'Routines assigned to you')" :ocultar-si-vacio="!entrenador.planesAsignados" />

      <div class="te-tres">
        <section id="tutorial-trainer-bio" class="mp-panel">
          <header class="mp-cab"><h2>{{ t('aboutTitle') }}</h2></header>
          <p class="te-texto" :class="{ tenue: !entrenador.bio }">{{ entrenador.bio || $tx('Todavía no escribe su presentación. Pregúntale por su forma de entrenar o pídele una rutina.', 'No introduction yet. Ask about their training style or request a workout.') }}</p>
          <template v-if="entrenador.especialidades?.length">
            <h3 class="te-sub">{{ t('specialtiesTitle') }}</h3>
            <div class="mp-etqs"><span v-for="esp in entrenador.especialidades" :key="esp" class="mp-etq acento">{{ esp }}</span></div>
          </template>
          <template v-if="entrenador.certificaciones?.length">
            <h3 class="te-sub">{{ t('certsTitle') }}</h3>
            <ul class="mp-datos"><li v-for="cert in entrenador.certificaciones" :key="cert"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg><span>{{ cert }}</span></li></ul>
          </template>
        </section>
        <section class="mp-panel">
          <header class="mp-cab"><h2>{{ t('scheduleTitle') }}</h2></header>
          <p v-if="!horarios.length" class="mp-sub">{{ $tx('Horario no registrado.', 'No schedule registered.') }}</p>
          <ul v-else class="mp-filas"><li v-for="h in horarios" :key="h.dia + h.entrada" class="te-par" :class="{ hoy: h.n >= 0 && h.hoy }"><span class="te-dia">{{ h.dia }}</span><b>{{ h.entrada }} – {{ h.salida }}</b></li></ul>
        </section>
        <section v-if="contactos.length" id="tutorial-trainer-contact" class="mp-panel">
          <header class="mp-cab"><h2>{{ t('contactTitle') }}</h2></header>
          <ul class="mp-filas"><li v-for="c in contactos" :key="c.nombre" class="te-par"><span>{{ c.nombre }}</span><a v-if="c.enlace" :href="c.enlace" :target="c.fuera ? '_blank' : undefined" rel="noopener noreferrer">{{ c.texto }}</a><b v-else>{{ c.texto }}</b></li></ul>
        </section>
      </div>

      <section v-if="ubicacionMapa" id="tutorial-trainer-location" class="mp-panel">
        <header class="mp-cab"><div><h2>{{ t('locationTitle') }}</h2><p>{{ entrenador.sedeDireccion || entrenador.sedeNombre }}</p></div><a v-if="mapsDirectionsUrl" class="mp-enlace" :href="mapsDirectionsUrl" target="_blank" rel="noopener noreferrer">{{ t('howToGetThere') }}</a></header>
        <iframe v-if="mapaGoogleSrc" :key="entrenador.sedeId" class="te-mapa" :src="mapaGoogleSrc" :title="`${t('locationTitle')}: ${entrenador.sedeNombre}`" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
      </section>

      <section v-if="entrenador.resenas.length" id="tutorial-trainer-reviews" class="mp-panel">
        <header class="mp-cab"><h2>{{ t('reviewsTitle') }}</h2><span>★ {{ promedio }}</span></header>
        <ul class="mp-filas">
          <li v-for="res in entrenador.resenas" :key="res.id" class="te-resena">
            <span class="mp-avatar">{{ res.iniciales }}</span>
            <div><strong>{{ res.nombre }}</strong><small><span :aria-label="`${res.calificacion}/5`">{{ '★'.repeat(res.calificacion) }}{{ '☆'.repeat(Math.max(0, 5 - res.calificacion)) }}</span> {{ res.fecha }}</small><p>{{ res.comentario }}</p></div>
          </li>
        </ul>
      </section>
    </template>

    <template v-else-if="cargando"><div class="mp-hueso"></div><div class="mp-hueso"></div></template>
    <div v-else class="mp-vacio" :role="errorApi ? 'alert' : undefined">
      <strong>{{ errorApi || t('notFoundTitle') }}</strong><span v-if="!errorApi">{{ t('notFoundDesc') }}</span>
      <FfButton variante="secundario" @click="errorApi ? cargarDetalle() : volver()">{{ errorApi ? $tx('Reintentar', 'Retry') : t('back') }}</FfButton>
    </div>
  </div>
</template>

<style scoped>
.volver { justify-self: start; }
.te-cabeza { padding: 0; gap: 0; overflow: hidden; }
.te-portada { position: relative; height: clamp(170px, 24vw, 280px); background: radial-gradient(90% 160% at 85% 0%, color-mix(in srgb, var(--ui-accent) 38%, transparent), transparent 60%), color-mix(in srgb, var(--ui-primary) 32%, var(--ui-surface)); }
.te-portada img { display: block; width: 100%; height: 100%; object-fit: cover; }
.te-portada::after { content: ''; position: absolute; inset: 45% 0 0; background: linear-gradient(transparent, var(--ui-surface)); }
.te-datos { position: relative; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 16px 22px; margin-top: -64px; padding: 0 28px 26px; }
.mp-avatar.te-foto { width: 132px; height: 132px; font-size: 2.4rem; box-shadow: 0 0 0 5px var(--ui-surface); }
.te-quien { flex: 1 1 260px; min-width: 0; display: grid; gap: 6px; }
.te-quien h1 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(1.6rem, 1.2rem + 1.4vw, 2.2rem); font-weight: 600; line-height: 1.15; overflow-wrap: anywhere; }
.te-quien p { margin: 0; color: var(--ui-text); }
.te-texto { margin: 0; max-width: 70ch; line-height: 1.65; white-space: pre-line; }
.te-tres { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 20px; }
.te-tres > * { min-width: 0; }
.te-sub { margin: 6px 0 -4px; color: var(--ui-title); font-size: 0.98rem; font-weight: 600; }
.tenue { color: var(--ui-muted); }
.te-par.hoy span { color: var(--ui-accent); font-weight: 600; }
.te-mapa { width: 100%; height: 360px; border: 0; border-radius: var(--ui-radius); }
.te-par { justify-content: space-between; }
.te-par span { color: var(--ui-muted); }
.te-par :is(b, a) { min-width: 0; color: var(--ui-title); font-weight: 600; text-align: right; overflow-wrap: anywhere; }
.te-par a { color: var(--ui-accent); }
.te-resena { align-items: flex-start !important; }
.te-resena div { min-width: 0; }
.te-resena strong { display: block; color: var(--ui-title); }
.te-resena small { color: var(--ui-muted); font-size: 0.88rem; }
.te-resena small span { color: var(--ui-warning); }
.te-resena p { margin: 6px 0 0; line-height: 1.55; }
.mp-vacio strong { color: var(--ui-title); }
@media (max-width: 760px) {
  .te-datos { margin-top: -48px; padding: 0 16px 18px; }
  .te-datos .mp-acciones { width: 100%; }
  .mp-avatar.te-foto { width: 96px; height: 96px; font-size: 1.8rem; }
  .te-quien { flex-basis: 100%; }
  .te-mapa { height: 280px; }
}
.te-dia { text-transform: capitalize; }
</style>
