<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import { solicitudMiembro } from '../memberSesion.js';

const router = useRouter();
const currentLang = ref(localStorage.getItem('member-idioma') || 'es');

// Información real: entrenadores de este gimnasio, agrupados por sede.
const entrenadoresMiSede = ref([]);
const entrenadoresLocales = ref([]);
const cargando = ref(true);
const errorApi = ref('');
const fotosRotas = reactive(new Set());
const portadasRotas = reactive(new Set());
/** Su portada; si no ha subido una, la del gimnasio. */
const portada = (e) => [e.fotoPortada, e.portadaGym].find((u) => u && !portadasRotas.has(u)) || '';
async function cargarEntrenadores() {
  cargando.value = true;
  errorApi.value = '';
  try {
    const datos = await solicitudMiembro('/api/member/entrenadores');
    entrenadoresMiSede.value = Array.isArray(datos.mi_sede) ? datos.mi_sede : [];
    entrenadoresLocales.value = Array.isArray(datos.otras_sedes) ? datos.otras_sedes : [];
  } catch (e) {
    entrenadoresMiSede.value = [];
    entrenadoresLocales.value = [];
    errorApi.value = e?.message || 'No se pudieron cargar los entrenadores.';
  } finally {
    cargando.value = false;
  }
}
const nombreCompleto = (e) => [e.nombres, e.apellidoP, e.apellidoM].filter(Boolean).join(' ');
const iniciales = (e) => `${e.nombres?.[0] || ''}${e.apellidoP?.[0] || ''}`.toUpperCase();

/* =========================================================
   FILTROS, BÚSQUEDA Y ORDEN
========================================================= */
const PAGE_SIZE = 40;

const searchQuery = ref('');
const sortBy = ref('relevance');   /* relevance | name | experience */
const pageLocal = ref(1);

const normalize = (str) =>
  (str || '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const query = computed(() => normalize(searchQuery.value.trim()));

const matchesQuery = (ent) =>
  !query.value ||
  normalize(nombreCompleto(ent)).includes(query.value) ||
  normalize(ent.especialidad).includes(query.value) ||
  normalize(ent.ciudad).includes(query.value) ||
  normalize(ent.estado).includes(query.value) ||
  normalize(ent.sedeNombre).includes(query.value);

const sortList = (list) => {
  const copy = [...list];
  if (sortBy.value === 'name') {
    copy.sort((a, b) => nombreCompleto(a).localeCompare(nombreCompleto(b)));
  } else if (sortBy.value === 'experience') {
    copy.sort((a, b) => (b.aniosExperiencia || 0) - (a.aniosExperiencia || 0));
  }
  return copy;
};

const hasActiveFilters = computed(() => !!query.value || sortBy.value !== 'relevance');
const clearFilters = () => { searchQuery.value = ''; sortBy.value = 'relevance'; };
const filteredMiSede = computed(() => sortList(entrenadoresMiSede.value.filter(matchesQuery)));
const filteredLocales = computed(() => sortList(entrenadoresLocales.value.filter(matchesQuery)));

/* Paginación de entrenadores de otras sedes */
const totalPagesLocal = computed(() => Math.max(1, Math.ceil(filteredLocales.value.length / PAGE_SIZE)));
const pagedLocales = computed(() => {
  const start = (pageLocal.value - 1) * PAGE_SIZE;
  return filteredLocales.value.slice(start, start + PAGE_SIZE);
});
const rangeStart = computed(() => (filteredLocales.value.length ? (pageLocal.value - 1) * PAGE_SIZE + 1 : 0));
const rangeEnd = computed(() => Math.min(pageLocal.value * PAGE_SIZE, filteredLocales.value.length));

watch([searchQuery, sortBy], () => { pageLocal.value = 1; });
watch(totalPagesLocal, (n) => { if (pageLocal.value > n) pageLocal.value = n; });

const goPageLocal = (n) => {
  pageLocal.value = Math.min(Math.max(1, n), totalPagesLocal.value);
  nextTick(() => {
    document.getElementById('tutorial-other-headquarters')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
};

const hayEntrenadores = computed(() => entrenadoresMiSede.value.length + entrenadoresLocales.value.length > 0);
const grupos = computed(() => [
  { id: 'tutorial-my-headquarters', propia: true, titulo: t('miSedeTitle'), detalle: t('miSedeSub'), total: filteredMiSede.value.length, lista: filteredMiSede.value },
  { id: 'tutorial-other-headquarters', propia: false, titulo: t('localesTitle'), detalle: t('localesSub'), total: filteredLocales.value.length, lista: pagedLocales.value },
].filter((g) => g.total));

/** Con uno por sede, los dos grupos van lado a lado para no dejar media pantalla vacía. */
const pocos = computed(() => grupos.value.length === 2 && grupos.value.every((g) => g.total === 1));

const irADetalle = (id) => {
  router.push({ name: 'member-trainers-chat', params: { id } });
};

const telUrl = (ent) => `tel:${String(ent.celular || '').replace(/[^\d+]/g, '')}`;

/* =========================================================
   i18n
========================================================= */
const traducciones = {
  es: {
    pageTitle: 'Nuestros entrenadores',
    pageDesc: 'Conoce a los entrenadores registrados en tu sede y en otras sucursales del mismo gimnasio.',
    searchPlaceholder: 'Busca por nombre, especialidad, sede o ciudad…',
    sortBy: 'Ordenar',
    sortRelevance: 'Relevancia',
    sortName: 'Nombre (A-Z)',
    sortExperience: 'Más experiencia',
    clearFilters: 'Limpiar filtros',
    miSedeTitle: 'Entrenadores en tu sede',
    miSedeSub: 'El equipo que entrena contigo todos los días.',
    localesTitle: 'Entrenadores en otras sedes',
    localesSub: 'Otras sucursales de la ciudad incluidas en tu membresía.',
    yearsExp: 'años de experiencia',
    viewProfile: 'Ver perfil',
    call: 'Llamar',
    pagination: 'Paginación de entrenadores',
    pagerOf: 'de',
    prevPage: 'Página anterior',
    nextPage: 'Página siguiente',
    noResultsTitle: 'No encontramos entrenadores con ese criterio',
    noResultsDesc: 'Intenta buscar por otra especialidad, ciudad o nombre, o quita algunos filtros.'
  },
  en: {
    pageTitle: 'Our Trainers',
    pageDesc: 'Meet the trainers registered at your branch and other branches of the same gym.',
    searchPlaceholder: 'Search by name, specialty, branch or city…',
    sortBy: 'Sort',
    sortRelevance: 'Relevance',
    sortName: 'Name (A-Z)',
    sortExperience: 'Most experience',
    clearFilters: 'Clear filters',
    miSedeTitle: 'Trainers at Your Gym',
    miSedeSub: 'The team that trains with you every day.',
    localesTitle: 'Trainers at other branches',
    localesSub: 'Other branches in the city included in your membership.',
    yearsExp: 'years of experience',
    viewProfile: 'View profile',
    call: 'Call',
    pagination: 'Trainers pagination',
    pagerOf: 'of',
    prevPage: 'Previous page',
    nextPage: 'Next page',
    noResultsTitle: "We couldn't find any trainers matching that",
    noResultsDesc: 'Try a different specialty, city or name, or remove some filters.'
  }
};

const t = (key) => {
  const langTable = traducciones[currentLang.value] || traducciones.es;
  return langTable[key] ?? traducciones.es[key] ?? key;
};

const titleParts = computed(() => {
  const words = t('pageTitle').split(' ');
  const last = words.pop();
  return { first: words.join(' '), last };
});

const handleLangChange = (e) => {
  const nuevo = e?.detail?.idioma || localStorage.getItem('member-idioma');
  if (nuevo) currentLang.value = nuevo;
};

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  void cargarEntrenadores();
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
});
</script>

<template>
  <div class="mp">
    <FfEncabezado id="tutorial-dashboard-header" icono="usuarios" :titulo="titleParts.first" :acento="titleParts.last" :detalle="t('pageDesc')" />

    <div v-if="errorApi" class="mp-nota peligro" role="alert"><span>{{ errorApi }} <button type="button" class="mp-enlace" @click="cargarEntrenadores">{{ $tx('Reintentar', 'Retry') }}</button></span></div>

    <div v-if="cargando" class="mp-tarjetas" role="status" :aria-label="$tx('Cargando entrenadores', 'Loading trainers')"><div v-for="n in 3" :key="n" class="mp-hueso alto"></div></div>

    <template v-else-if="!errorApi">
      <div v-if="hayEntrenadores" id="tutorial-dashboard-search" class="mp-barra">
        <FfField v-model="searchQuery" class="mp-busca" type="search" :placeholder="t('searchPlaceholder')" :aria-label="t('searchPlaceholder')" />
        <FfSelector v-model="sortBy" con-etiqueta :etiqueta="t('sortBy')" :opciones="[{ valor: 'relevance', texto: t('sortRelevance') }, { valor: 'name', texto: t('sortName') }, { valor: 'experience', texto: t('sortExperience') }]" />
        <button v-if="hasActiveFilters" type="button" class="mp-enlace" @click="clearFilters">{{ t('clearFilters') }}</button>
      </div>

      <div class="en-grupos" :class="{ pocos: pocos }">
      <section v-for="g in grupos" :id="g.id" :key="g.id" class="en-grupo">
        <header class="mp-cab"><div><h2>{{ g.titulo }}</h2><p>{{ g.detalle }}</p></div><span>{{ g.total }}</span></header>
        <div class="mp-tarjetas">
          <article v-for="ent in g.lista" :key="ent.id" class="mp-tarjeta en-tarjeta">
            <div class="en-portada" :class="{ sola: !portada(ent) }">
              <img v-if="portada(ent)" :src="portada(ent)" alt="" loading="lazy" @error="portadasRotas.add(portada(ent))" />
              <span v-if="ent.esMiEntrenador" class="mp-etq ok">{{ $tx('Tu entrenador', 'Your trainer') }}</span>
            </div>
            <div class="mp-cuerpo">
              <div class="en-quien">
                <span class="mp-avatar en-foto"><img v-if="ent.foto && !fotosRotas.has(ent.id)" :src="ent.foto" alt="" loading="lazy" @error="fotosRotas.add(ent.id)" /><template v-else>{{ iniciales(ent) }}</template></span>
                <div>
                  <h3 class="mp-nombre">{{ nombreCompleto(ent) }}</h3>
                  <p class="mp-sub">{{ $tx('Entrenador', 'Trainer') }} · {{ ent.sedeNombre }}</p>
                </div>
              </div>
              <div v-if="ent.especialidades?.length" class="mp-etqs"><span v-for="e in ent.especialidades.slice(0, 3)" :key="e" class="mp-etq acento">{{ e }}</span></div>
              <ul class="mp-datos">
                <li v-if="!g.propia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg><span>{{ [ent.sedeNombre, ent.ciudad].filter(Boolean).join(', ') }}</span></li>
                <li v-if="ent.horaEntrada"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" /></svg><span>{{ ent.horaEntrada }} – {{ ent.horaSalida }}</span></li>
                <li v-if="ent.aniosExperiencia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13.500 6.500 21 12 18l5.500 3-1.500-7.500M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z" /></svg><span>{{ ent.aniosExperiencia }} {{ t('yearsExp') }}</span></li>
              </ul>
              <div class="mp-acciones">
                <FfButton variante="secundario" @click="irADetalle(ent.id)">{{ t('viewProfile') }}</FfButton>
                <a v-if="ent.celular" class="mp-redondo" :href="telUrl(ent)" :aria-label="`${t('call')}: ${nombreCompleto(ent)}`"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L15 13.500l5 1.500v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z" /></svg></a>
              </div>
            </div>
          </article>
        </div>
        <nav v-if="!g.propia && totalPagesLocal > 1" class="en-paginas" :aria-label="t('pagination')">
          <button type="button" class="mp-redondo" :disabled="pageLocal === 1" :aria-label="t('prevPage')" @click="goPageLocal(pageLocal - 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button>
          <span>{{ rangeStart }}–{{ rangeEnd }} {{ t('pagerOf') }} {{ filteredLocales.length }}</span>
          <button type="button" class="mp-redondo" :disabled="pageLocal === totalPagesLocal" :aria-label="t('nextPage')" @click="goPageLocal(pageLocal + 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></button>
        </nav>
      </section>
      </div>

      <div v-if="!grupos.length" class="mp-vacio">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" /></svg>
        <span>{{ hayEntrenadores ? t('noResultsTitle') : $tx('Tu gimnasio aún no registra entrenadores.', 'Your gym has not registered trainers yet.') }}</span>
        <FfButton v-if="hayEntrenadores" variante="secundario" @click="clearFilters">{{ t('clearFilters') }}</FfButton>
      </div>
    </template>
  </div>
</template>

<style scoped>
.mp-hueso.alto { min-height: 330px; }
.en-grupos { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px 20px; }
@media (min-width: 900px) { .en-grupos.pocos { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.en-grupo .mp-tarjetas { grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); }
.pocos .mp-tarjetas { grid-template-columns: minmax(0, 1fr); }
.en-portada { position: relative; height: 150px; flex: none; overflow: hidden; background: radial-gradient(120% 160% at 85% 0%, color-mix(in srgb, var(--ui-accent) 38%, transparent), transparent 60%), color-mix(in srgb, var(--ui-primary) 32%, var(--ui-surface)); }
.en-portada img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s var(--ui-ease); }
.en-portada::after { content: ''; position: absolute; inset: 40% 0 0; background: linear-gradient(transparent, var(--ui-surface)); }
.en-portada .mp-etq { position: absolute; z-index: 1; top: 12px; right: 12px; background: color-mix(in srgb, var(--ui-bg) 84%, transparent); }
.en-tarjeta { transition: border-color 0.2s; }
.en-tarjeta:hover { border-color: color-mix(in srgb, var(--ui-accent) 45%, transparent); }
.en-tarjeta:hover .en-portada img { transform: scale(1.04); }
@media (prefers-reduced-motion: reduce) { .en-portada img { transition: none; } .en-tarjeta:hover .en-portada img { transform: none; } }
.en-grupo { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.en-quien { position: relative; display: flex; align-items: flex-end; gap: 14px; min-width: 0; margin-top: -58px; }
.en-quien > div { min-width: 0; }
.mp-avatar.en-foto { width: 88px; height: 88px; font-size: 1.6rem; box-shadow: 0 0 0 4px var(--ui-surface); }
.en-paginas { display: flex; align-items: center; justify-content: center; gap: 14px; color: var(--ui-muted); font-size: 0.92rem; }
</style>
