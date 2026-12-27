<script setup>
import { regionActual, zonaActual } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import FfMedidas from '@/components/ui/FfMedidas.vue';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import ContadorRacha from '@/components/ui/ContadorRacha.vue';
import { ref, computed, defineAsyncComponent, onMounted, onUnmounted } from 'vue';
import MascotasColeccion from '@/components/MascotasColeccion.vue';
import MascotaViva from '@/components/mascota/MascotaViva.vue';
import MascotaFoto from '@/components/mascota/MascotaFoto.vue';
import RankingMascotas from '@/components/mascota/RankingMascotas.vue';
import { useGuardarApariencia } from '@/components/mascota/guardarApariencia';
import { ETAPAS, etapaVisible, generoDe, indiceEtapa, nombreEtapa, ropaGanada } from '@/components/mascota/catalogo';
import CuerpoViva from '@/components/cuerpo/CuerpoViva.vue';
const EscanerCuerpo = defineAsyncComponent(() => import('@/components/cuerpo/EscanerCuerpo.vue'));
import GraficaProgreso from '@/components/ui/GraficaProgreso.vue';
import FfButton from '@/components/ui/FfButton.vue';
import '../miembro.css';
import { solicitudMiembro } from '../memberSesion.js';
import { construirCalendarioMes } from '@/utils/calendarioAsistencia';
import CoachTips from './CoachTips.vue';

const currentLang = ref(localStorage.getItem('member-idioma') || 'es');
const handleLangChange = (e) => { if (e.detail?.idioma) currentLang.value = e.detail.idioma; };
const traducciones = {
  es: {
    statsTitlePrefix: 'Mis',
    statsTitleHighlight: 'Estadísticas',
    statsSubtitle: 'Tu progreso, tu constancia y tu evolución física en un solo lugar.',
    myProfileTag: 'Mi Perfil',
    retry: 'Reintentar',
    errorDefault: 'No se pudieron cargar las estadísticas',
    ageSuffix: 'años',
    bodyCompositionTitle: 'Composición corporal',
    heightLabel: 'Estatura',
    bodyFatLabel: 'Grasa corporal',
    muscleMassLabel: 'Masa muscular',
    physiqueTitle: 'Tu físico',
    weightProgressTitle: 'Progreso de peso',
    strengthProgressTitle: 'Progreso de fuerza',
    calendarHeaderTitle: 'Calendario de asistencia',
    calendarDaysAttended: 'días asistidos',
    legendAttended: 'Asististe',
    legendMissed: 'Faltaste',
    legendClosed: 'Sin apertura',
    legendToday: 'Hoy',
    streakSub: 'Cada día de asistencia hace crecer a tu compañero',
    statusToday: '¡Asistencia registrada hoy!',
    statusClosedToday: 'Hoy sin apertura · Tu racha sigue intacta',
    statusPending: 'Tu racha te extraña',
    motivationTip: 'Tu racha no se pierde, pero no crecerá si faltas.',
    motivationClosedTip: 'Hoy la sede permanece cerrada; no afecta tu racha.',
    nameLabel: 'Nombre',
    saveNameBtn: 'Guardar',
    cancelNameBtn: 'Cancelar',
    nameSavedMsg: 'Nombre guardado',
    weekdays: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
    locale: 'es-ES',
  },
  en: {
    statsTitlePrefix: 'My',
    statsTitleHighlight: 'Stats',
    statsSubtitle: 'Your progress, consistency and physical evolution in one place.',
    myProfileTag: 'My Profile',
    retry: 'Retry',
    errorDefault: 'Could not load the statistics',
    ageSuffix: 'years old',
    bodyCompositionTitle: 'Body composition',
    heightLabel: 'Height',
    bodyFatLabel: 'Body fat',
    muscleMassLabel: 'Muscle mass',
    physiqueTitle: 'Your physique',
    weightProgressTitle: 'Weight progress',
    strengthProgressTitle: 'Strength progress',
    calendarHeaderTitle: 'Attendance calendar',
    calendarDaysAttended: 'days attended',
    legendAttended: 'Attended',
    legendMissed: 'Missed',
    legendClosed: 'No opening',
    legendToday: 'Today',
    streakSub: 'Every day you show up, your companion grows',
    statusToday: 'Attendance registered today!',
    statusClosedToday: 'No opening today · Your streak is safe',
    statusPending: 'Your streak misses you',
    motivationTip: 'Your streak is safe, but it won\'t grow if you miss days.',
    motivationClosedTip: 'The gym is closed today; your streak stays intact.',
    nameLabel: 'Name',
    saveNameBtn: 'Save',
    cancelNameBtn: 'Cancel',
    nameSavedMsg: 'Name saved',
    weekdays: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    locale: 'en-US',
  },
};

const t = computed(() => traducciones[currentLang.value] || traducciones.es);
const cargando = ref(true);
const errorApi = ref('');
const hoyISO = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zonaActual(), year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
};
const hoy = ref(hoyISO());
const usuarioReal = ref(null);
const fotoError = ref(false);
const mascotaReal = ref({ tipo: 'perro', genero: '', nombre: 'Mi mascota', nivel: 'Nivel 1', apariencia: null });
const medidasReales = ref(null);
const registrosCalculos = ref([]);
const fechasAsistencia = ref([]);
const fechasSinApertura = ref([]);
const hoySinApertura = ref(false);
const fechaInscripcion = ref(null);
const rachaInfo = ref({ dias: 0, activoHoy: false });


const editandoNombre = ref(false);
const borradorNombre = ref('');
const guardandoNombre = ref(false);
const nombreGuardadoAviso = ref(false);
let avisoTimer = null;

const claveNombreLocal = () => {
  const cid = usuarioReal.value?.id ?? 'default';
  return `sahwa_pet_name_${cid}`;
};

const iniciarEdicionNombre = () => {
  borradorNombre.value = mascotaReal.value.nombre || '';
  editandoNombre.value = true;
};

const cancelarEdicionNombre = () => {
  editandoNombre.value = false;
  borradorNombre.value = '';
};

const guardarNombreMascota = async () => {
  const limpio = String(borradorNombre.value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!limpio || guardandoNombre.value) return;
  guardandoNombre.value = true;
  errorApi.value = '';
  try {
    const data = await solicitudMiembro('/api/member/mascota/nombre', {
      method: 'PUT',
      body: JSON.stringify({ nombre: limpio }),
    });
    const nombreFinal = data?.mascota?.nombre || limpio;
    mascotaReal.value = { ...mascotaReal.value, nombre: nombreFinal };
    try { localStorage.setItem(claveNombreLocal(), nombreFinal); } catch {}
    editandoNombre.value = false;
    nombreGuardadoAviso.value = true;
    if (avisoTimer) clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => { nombreGuardadoAviso.value = false; }, 2200);
  } catch (e) {
    errorApi.value = e?.message || 'No se pudo guardar el nombre en la base de datos.';
  } finally {
    guardandoNombre.value = false;
  }
};

const txt = (es, en) => (currentLang.value === 'en' ? traducir(es, en) : es);
const { guardar: guardarApariencia, error: aparienciaError } = useGuardarApariencia((a) => solicitudMiembro('/api/member/mascota/apariencia', { method: 'PUT', body: JSON.stringify(a) }));
const cambiarApariencia = (a) => { mascotaReal.value = { ...mascotaReal.value, apariencia: a }; guardarApariencia(a); };
const cargarRanking = () => solicitudMiembro('/api/member/mascota/ranking');

const etapaIdx = computed(() => indiceEtapa(rachaInfo.value.dias));
const etapaVista = computed(() => etapaVisible(rachaInfo.value.dias, mascotaReal.value.apariencia));
const ropaMascota = computed(() => ropaGanada(mascotaReal.value.apariencia?.ropa, rachaInfo.value.dias));
const siguienteEtapa = computed(() => ETAPAS[etapaIdx.value + 1] ?? null);
const faltanMeta = computed(() => (siguienteEtapa.value ? siguienteEtapa.value.dias - rachaInfo.value.dias : 0));
const progresoMeta = computed(() => {
  if (!siguienteEtapa.value) return 100;
  const desde = ETAPAS[etapaIdx.value].dias;
  return Math.round(((rachaInfo.value.dias - desde) * 100) / (siguienteEtapa.value.dias - desde));
});
/** Últimos siete días, hoy al final. */
const semana = computed(() => {
  const vino = new Set(fechasAsistencia.value), cerro = new Set(fechasSinApertura.value), base = new Date(`${hoy.value}T12:00:00Z`);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base.getTime() - (6 - i) * 86400000), iso = d.toISOString().slice(0, 10), esHoy = i === 6;
    const estado = vino.has(iso) || (esHoy && rachaInfo.value.activoHoy) ? 'vino' : cerro.has(iso) || (esHoy && hoySinApertura.value) ? 'cerro' : esHoy ? 'hoy' : 'no';
    return { iso, esHoy, estado, letra: t.value.weekdays[d.getUTCDay()], titulo: { vino: t.value.legendAttended, cerro: t.value.legendClosed, hoy: t.value.legendToday, no: txt('Sin asistencia', 'No check-in') }[estado] };
  });
});
/** Visitas de las últimas ocho semanas (lunes a domingo), con los días reales de asistencia. */
const visitasSemana = computed(() => {
  const base = new Date(`${hoy.value}T12:00:00Z`), lunes = base.getTime() - ((base.getUTCDay() + 6) % 7) * 86400000;
  const fmt = (ms) => new Date(ms).toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return Array.from({ length: 8 }, (_, i) => {
    const ini = lunes - (7 - i) * 7 * 86400000, a = new Date(ini).toISOString().slice(0, 10), b = new Date(ini + 6 * 86400000).toISOString().slice(0, 10);
    return { etiqueta: i === 7 ? txt('Esta semana', 'This week') : txt(`Semana del ${fmt(ini)}`, `Week of ${fmt(ini)}`), valor: fechasAsistencia.value.filter((f) => f >= a && f <= b).length };
  });
});
const haySemanas = computed(() => visitasSemana.value.some((v) => v.valor > 0));

const ultimoValorCalculo = (campo) => {
  for (const r of registrosCalculos.value) {
    const v = r?.[campo];
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return null;
};

/* ---------- Usuario ---------- */
const user = computed(() => {
  const c = usuarioReal.value || {};
  const m = medidasReales.value || {};

  const pesoActualNum = ultimoValorCalculo('Peso') ?? m.peso_actual ?? null;
  const pesoInicialNum = m.peso_inicial ?? (registrosCalculos.value.length ? registrosCalculos.value[registrosCalculos.value.length - 1]?.Peso : null) ?? pesoActualNum;

  const alturaRaw = ultimoValorCalculo('Altura') ?? m.altura_m ?? null;
  const alturaM = alturaRaw !== null && Number(alturaRaw) > 0
    ? (Number(alturaRaw) > 3 ? Number(alturaRaw) / 100 : Number(alturaRaw))
    : null;

  const grasaNum = ultimoValorCalculo('Grasa_Corporal') ?? m.grasa_corporal ?? null;
  const musculoNum = ultimoValorCalculo('Masa_Muscular') ?? m.masa_muscular ?? null;
  const caloriasNum = ultimoValorCalculo('Calorias_Meta') ?? null;
  const aguaNum = ultimoValorCalculo('Agua_Litros') ?? null;
  const oneRMNum = ultimoValorCalculo('One_RM') ?? null;
  const generoRaw = ultimoValorCalculo('Genero') ?? c.sexo ?? null;

  let imcNum = m.imc ?? null;
  if ((imcNum === null || imcNum === undefined || imcNum === '') && pesoActualNum && alturaM && alturaM > 0) {
    imcNum = Number(pesoActualNum) / (alturaM * alturaM);
  }

  const f = (v, s = '') => v === null || v === undefined || v === '' || !Number.isFinite(Number(v))
    ? '—'
    : `${Number(v).toLocaleString(regionActual(), { maximumFractionDigits: 2 })}${s}`;

  return {
    crudo: { peso: Number(pesoActualNum) || null, pesoInicial: Number(pesoInicialNum) || null, estatura: alturaM, grasa: Number(grasaNum) || null, musculo: Number(musculoNum) || null, edad: c.edad ?? null },
    nombre: c.nombre || '—',
    id: c.id || '—',
    foto: c.foto_url || null,
    edad: c.edad ?? null,
    sexo: /^(f|female|femenino|mujer)$/i.test(String(generoRaw ?? '').trim()) ? 'F' : /^(m|male|masculino|hombre)$/i.test(String(generoRaw ?? '').trim()) ? 'M' : null,
    pesoInicial: f(pesoInicialNum, ' kg'),
    pesoActual: f(pesoActualNum, ' kg'),
    estatura: f(alturaM, ' m'),
    grasaCorporal: f(grasaNum, '%'),
    masaMuscular: f(musculoNum, ' kg'),
    caloriasPromedio: f(caloriasNum, ' kcal'),
    aguaCorporal: f(aguaNum, ' L'),
    imc: f(imcNum),
    aumentoFuerza: f(oneRMNum, ' kg'),
    asistenciaPorcentaje: porcentajeMes.value,
  };
});

const initials = computed(() => (user.value.nombre || '?').split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase());
const cuerpoMedidas = computed(() => Object.fromEntries([['pecho', 'Pecho'], ['cintura', 'Cintura'], ['brazo', 'Brazo'], ['pierna', 'Piernas']].map(([k, campo]) => [k, Number(ultimoValorCalculo(campo)) || null])));
const escaneando = ref(false);
const guardarMedidas = (m) => solicitudMiembro('/api/member/calculos', { method: 'POST', body: JSON.stringify(m) });
const escaneoListo = () => { escaneando.value = false; void cargarEstadisticas(); };
const cuerpoAhora = computed(() => ({ sexo: user.value.sexo, ...user.value.crudo }));
/** Solo se compara cuando el peso cambió de verdad; la grasa de entonces no se conoce y se estima con el IMC. */
const cuerpoInicio = computed(() => {
  const { peso, pesoInicial, estatura } = user.value.crudo;
  return peso && pesoInicial && estatura && Math.abs(peso - pesoInicial) >= 1 ? { ...cuerpoAhora.value, peso: pesoInicial, grasa: null } : null;
});

/* ---------- Calendario ---------- */
const mesISO = computed(() => hoy.value.slice(0, 7));
const anioActual = computed(() => Number(hoy.value.slice(0, 4)));
const mesActual = computed(() => Number(hoy.value.slice(5, 7)));
const etiquetaMes = computed(() => {
  const d = new Date(`${mesISO.value}-01T12:00:00`);
  const s = d.toLocaleDateString(t.value.locale, { month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
});
const resumenCalendario = computed(() =>
  construirCalendarioMes({
    anio: anioActual.value,
    mes: mesActual.value,
    hoy: hoy.value,
    fechasAsistencia: fechasAsistencia.value,
    fechaInscripcion: fechaInscripcion.value,
    fechasSinApertura: fechasSinApertura.value,
    hoySinApertura: hoySinApertura.value,
  })
);
const diasCalendario = computed(() => resumenCalendario.value.dias);
const celdasCalendario = computed(() => [
  ...Array.from({ length: new Date(anioActual.value, mesActual.value - 1, 1).getDay() }, () => null),
  ...diasCalendario.value
]);
const diasAsistidosMes = computed(() => resumenCalendario.value.asistidos);
const diasFaltoMes = computed(() => resumenCalendario.value.faltas);
const diasCerradosMes = computed(() => resumenCalendario.value.cerrados);
const diasRegistradosMes = computed(() => resumenCalendario.value.registrados);
const porcentajeMes = computed(() => resumenCalendario.value.porcentaje);
const rachaActualMes = computed(() => diasAsistidosMes.value);
const rachaProtegidaHoy = computed(() => rachaInfo.value.activoHoy || hoySinApertura.value);
const tituloDiaCalendario = (item) => {
  if (!item) return '';
  if (item.estado === 'asistio') return `${item.fecha} · ${t.value.legendAttended}`;
  if (item.estado === 'cerrado') return `${item.fecha} · ${t.value.legendClosed}`;
  if (item.estado === 'falto') return `${item.fecha} · ${t.value.legendMissed}`;
  if (item.estado === 'hoy') return `${item.fecha} · ${t.value.legendToday}`;
  return item.fecha;
};

/* ---------- Gráficas ---------- */
const fechaCorta = (v) => { const d = new Date(`${String(v || '').slice(0, 10)}T12:00:00`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short', year: 'numeric' }); };
const cambioDe = (serie, u) => { if (serie.length < 2) return ''; const d = Math.round((serie.at(-1).valor - serie[0].valor) * 10) / 10; return d ? `${d > 0 ? '+' : '−'}${Math.abs(d)}${u}` : txt('Sin cambio', 'No change'); };
const pesoHistorico = computed(() => {
  const base = medidasReales.value?.historial_peso || [];
  if (base.length) return base.map(m => ({ etiqueta: fechaCorta(m.fecha), valor: Number(m.peso) }));
  return [...registrosCalculos.value]
    .reverse()
    .filter(r => Number(r.Peso) > 0)
    .map(r => ({ etiqueta: fechaCorta(r.Fecha_Medicion), valor: Number(r.Peso) }));
});
const fuerzaHistorico = computed(() =>
  [...registrosCalculos.value]
    .reverse()
    .filter(r => Number(r.One_RM) > 0)
    .map(r => ({ etiqueta: fechaCorta(r.Fecha_Medicion), valor: Number(r.One_RM) }))
);
/** Reparto del peso en grasa, músculo y lo demás. El músculo solo aparece si se midió. */
const composicion = computed(() => {
  const { grasa, musculo, peso } = user.value.crudo;
  if (!grasa) return [];
  const m = musculo && peso ? Math.min(100 - grasa, (musculo / peso) * 100) : 0;
  return [
    { id: 'grasa', etiqueta: t.value.bodyFatLabel, valor: grasa },
    ...(m ? [{ id: 'musculo', etiqueta: t.value.muscleMassLabel, valor: m }] : []),
    { id: 'resto', etiqueta: m ? txt('Agua, huesos y órganos', 'Water, bones and organs') : txt('Músculo, agua y huesos', 'Muscle, water and bones'), valor: Math.max(0, 100 - grasa - m) },
  ].map((x) => ({ ...x, valor: Math.round(x.valor * 10) / 10 }));
});

async function cargarEstadisticas() {
  cargando.value = true; errorApi.value = '';
  try {
    const [r, calcRes] = await Promise.all([
      solicitudMiembro('/api/member/estadisticas'),
      solicitudMiembro('/api/member/calculos').catch(() => ({ registros: [] }))
    ]);
    usuarioReal.value = r.cliente || null;
    fotoError.value = false;
    mascotaReal.value = {
      tipo: r.mascota?.tipo || 'perro',
      genero: generoDe(r.mascota?.genero),
      nombre: r.mascota?.nombre || 'Mi mascota',
      nivel: r.mascota?.nivel || 'Nivel 1',
      apariencia: r.mascota?.apariencia || null
    };
    medidasReales.value = r.medidas || null;
    registrosCalculos.value = Array.isArray(calcRes?.registros) ? calcRes.registros : [];
    fechasAsistencia.value = Array.isArray(r.asistencia?.fechas) ? r.asistencia.fechas : [];
    fechasSinApertura.value = Array.isArray(r.asistencia?.fechas_sin_apertura_mes) ? r.asistencia.fechas_sin_apertura_mes : [];
    hoySinApertura.value = Boolean(r.asistencia?.hoy_sin_apertura);
    fechaInscripcion.value = r.fecha_inscripcion || null;
    rachaInfo.value = { dias: Number(r.asistencia?.dias_acumulados || 0), activoHoy: Boolean(r.asistencia?.asistio_hoy) };
    hoy.value = hoyISO();
  } catch (e) { errorApi.value = e?.message || t.value.errorDefault; }
  finally { cargando.value = false; }
}

onMounted(() => { window.addEventListener('idioma-changed', handleLangChange); void cargarEstadisticas(); });
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  if (avisoTimer) clearTimeout(avisoTimer);
});
</script>

<template>
  <main class="mp">
    <FfEncabezado id="mst-header" icono="grafica" :ruta="t.myProfileTag" :titulo="t.statsTitlePrefix" :acento="t.statsTitleHighlight" :detalle="t.statsSubtitle" />

    <div v-if="errorApi" class="st-error" role="alert"><span>{{ errorApi }}</span><FfButton variante="secundario" tamano="sm" @click="cargarEstadisticas">{{ t.retry }}</FfButton></div>

    <!-- RACHA: lo primero que se ve -->
    <section id="mst-streak" class="mp-panel st-racha" :aria-busy="cargando || undefined">
      <div class="st-cifra">
        <ContadorRacha :dias="rachaInfo.dias" :unidad="rachaInfo.dias === 1 ? txt('día', 'day') : txt('días', 'days')" :activo="rachaProtegidaHoy" />
        <p :class="{ ok: rachaInfo.activoHoy }">{{ rachaInfo.activoHoy ? t.statusToday : (hoySinApertura ? t.statusClosedToday : t.statusPending) }}</p>
      </div>
      <div class="st-semana">
        <h2>{{ txt('Tus últimos 7 días', 'Your last 7 days') }}</h2>
        <ol>
          <li v-for="d in semana" :key="d.iso" :class="[d.estado, { 'es-hoy': d.esHoy }]" :title="`${d.iso}: ${d.titulo}`">
            <span class="st-punto"><svg v-if="d.estado === 'vino'" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.500 19 7.500" /></svg><svg v-else-if="d.estado === 'cerro'" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13.5A8 8 0 1 1 10.5 4a6.300 6.300 0 0 0 9.5 9.500z" /></svg></span>
            <span aria-hidden="true">{{ d.esHoy ? t.legendToday : d.letra }}</span><span class="sr-only">{{ d.titulo }}</span>
          </li>
        </ol>
        <p>{{ !rachaInfo.activoHoy && hoySinApertura ? t.motivationClosedTip : t.motivationTip }}</p>
      </div>
      <div class="st-meta">
        <MascotaFoto comparar :tipo="mascotaReal.tipo" :genero="mascotaReal.genero" :etapa="etapaVista" :ropa="ropaMascota" />
        <div>
          <p v-if="siguienteEtapa"><strong>{{ faltanMeta }} {{ faltanMeta === 1 ? txt('día', 'day') : txt('días', 'days') }}</strong> {{ txt('para que', 'until') }} {{ mascotaReal.nombre }} {{ txt('llegue a', 'becomes') }} {{ txt(...nombreEtapa(etapaIdx + 1, mascotaReal.genero)).toLowerCase() }}</p>
          <p v-else><strong>{{ mascotaReal.nombre }}</strong> {{ txt('llegó a su etapa más alta', 'reached its highest stage') }}</p>
          <div class="st-barra" role="progressbar" :aria-valuenow="progresoMeta" aria-valuemin="0" aria-valuemax="100" :aria-label="txt('Avance a la siguiente etapa', 'Progress to the next stage')"><i :style="{ width: `${progresoMeta}%` }"></i></div>
        </div>
        <MascotaFoto v-if="siguienteEtapa" comparar :tipo="mascotaReal.tipo" :genero="mascotaReal.genero" :etapa="etapaIdx + 1" oculta />
      </div>
    </section>

    <!-- MASCOTA -->
    <section id="mst-pet" class="mp-panel">
      <header class="mp-cab">
        <div><h2>{{ txt('Tu mascota', 'Your pet') }}</h2><p>{{ t.streakSub }}</p></div>
        <form v-if="editandoNombre" class="st-nombre" @submit.prevent="guardarNombreMascota">
          <input v-model="borradorNombre" type="text" maxlength="40" autocapitalize="words" autocomplete="off" enterkeyhint="done" :aria-label="t.nameLabel" :disabled="guardandoNombre" @keyup.esc="cancelarEdicionNombre" />
          <FfButton type="submit" tamano="sm" :disabled="guardandoNombre">{{ guardandoNombre ? txt('Guardando…', 'Saving…') : t.saveNameBtn }}</FfButton>
          <FfButton variante="secundario" tamano="sm" :disabled="guardandoNombre" @click="cancelarEdicionNombre">{{ t.cancelNameBtn }}</FfButton>
        </form>
        <span v-else-if="nombreGuardadoAviso" role="status">{{ t.nameSavedMsg }}</span>
        <button v-else type="button" class="mp-enlace" @click="iniciarEdicionNombre">{{ txt('Cambiar nombre', 'Rename') }}</button>
      </header>
      <p v-if="aparienciaError" class="st-error" role="alert">{{ txt('El cambio quedó solo en este dispositivo. Revisa tu conexión e inténtalo otra vez.', 'The change stayed on this device only. Check your connection and try again.') }}</p>
      <MascotaViva completa :cuenta="user.id" :nombre="mascotaReal.nombre" :nivel="mascotaReal.nivel" :tipo="mascotaReal.tipo" :genero="mascotaReal.genero" :racha="rachaInfo.dias" :activo-hoy="rachaProtegidaHoy" :apariencia="mascotaReal.apariencia" @apariencia="cambiarApariencia" />
    </section>

    <div class="mp-fila">
      <section id="mst-ranking" class="mp-panel mp-7"><RankingMascotas v-if="!cargando" titulo :cargar="cargarRanking" /></section>
      <section class="mp-panel mp-5"><MascotasColeccion :dias-totales="rachaInfo.dias" :tipo="mascotaReal.tipo" :genero="mascotaReal.genero" :nombre="mascotaReal.nombre" :cuenta="user.id" :apariencia="mascotaReal.apariencia" /></section>
    </div>

    <!-- CUERPO -->
    <div class="mp-fila">
      <section id="mst-avatar" class="mp-panel mp-5">
        <header class="mp-cab"><div><h2>{{ t.physiqueTitle }}</h2><p>{{ txt('Una figura hecha con tu peso, tu grasa y tus medidas', 'A figure built from your weight, body fat and measurements') }}</p></div></header>
        <CuerpoViva v-if="!cargando" :ahora="cuerpoAhora" :inicio="cuerpoInicio" :medidas="cuerpoMedidas" />
        <FfButton v-if="!cargando" @click="escaneando = true"><span class="st-escanear"><svg viewBox="0 0 24 24" class="st-ico" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M12 7.500a1.600 1.600 0 1 0 0-.01M8.500 12h7M12 11v3l-2 4M12 14l2 4" /></svg>{{ txt('Escanear mi cuerpo', 'Scan my body') }}</span></FfButton>
        <EscanerCuerpo v-if="escaneando" :datos="cuerpoAhora" :guardar="guardarMedidas" @cerrar="escaneando = false" @guardado="escaneoListo" />
      </section>
      <section id="mst-profile" class="mp-panel mp-7">
        <header class="mp-cab st-quien">
          <img v-if="user.foto && !fotoError" :src="user.foto" alt="" @error="fotoError = true" /><span v-else class="st-iniciales" aria-hidden="true">{{ initials }}</span>
          <div><h2>{{ user.nombre }}</h2><p>ID {{ user.id }}<template v-if="user.edad !== null">, {{ user.edad }} {{ t.ageSuffix }}</template></p></div>
        </header>
        <FfMedidas
          :peso-inicial="user.pesoInicial" :peso-actual="user.pesoActual" :imc="user.imc"
          :otras="[
            { etiqueta: t.heightLabel, valor: user.estatura },
            { etiqueta: t.bodyFatLabel, valor: user.grasaCorporal },
            { etiqueta: t.muscleMassLabel, valor: user.masaMuscular },
            { etiqueta: txt('Agua al día', 'Water per day'), valor: user.aguaCorporal },
            { etiqueta: txt('Calorías al día', 'Calories per day'), valor: user.caloriasPromedio },
            { etiqueta: txt('Fuerza máxima', 'Max strength'), valor: user.aumentoFuerza },
          ]"
        />
        <div id="mst-composition" class="st-comp">
          <h3>{{ t.bodyCompositionTitle }}</h3>
          <template v-if="composicion.length">
            <div class="st-comp-barra" aria-hidden="true"><i v-for="x in composicion" :key="x.id" :class="x.id" :style="{ flexGrow: x.valor }"></i></div>
            <ul><li v-for="x in composicion" :key="x.id"><i :class="x.id" aria-hidden="true"></i>{{ x.etiqueta }}<b>{{ x.valor }}%</b></li></ul>
          </template>
          <p v-else>{{ txt('Registra tu porcentaje de grasa para ver cómo se reparte tu peso.', 'Record your body fat percentage to see how your weight is distributed.') }}</p>
        </div>
        <FfButton :to="{ path: '/Member/body-calculator' }" variante="secundario">{{ txt('Actualizar mis medidas', 'Update my measurements') }}</FfButton>
      </section>
    </div>

    <!-- ASISTENCIA -->
    <div class="mp-fila">
      <section id="mst-calendar" class="mp-panel mp-6">
        <header class="mp-cab"><h2>{{ t.calendarHeaderTitle }}</h2><span>{{ etiquetaMes }} {{ anioActual }}</span></header>
        <div>
          <p class="st-mes"><b>{{ diasAsistidosMes }}/{{ diasRegistradosMes }} {{ t.calendarDaysAttended }}</b><span>{{ porcentajeMes }}%</span></p>
          <div class="st-barra ok"><i :style="{ width: `${porcentajeMes}%` }"></i></div>
        </div>
        <div class="st-cal">
          <span v-for="(d, i) in t.weekdays" :key="`s${i}`" class="st-cal-sem" aria-hidden="true">{{ d }}</span>
          <div v-for="(item, index) in celdasCalendario" :key="index" class="day-cell" :class="item ? [item.estado, { 'es-hoy': item.esHoy }] : 'vacio'" :title="tituloDiaCalendario(item)">
            <template v-if="item">{{ item.dia }}
              <span v-if="['asistio', 'falto', 'cerrado'].includes(item.estado)" class="day-icon" :class="item.estado"><svg viewBox="0 0 24 24" aria-hidden="true"><path v-if="item.estado === 'asistio'" d="M5 12.5 10 17.500 19 7.500" /><path v-else-if="item.estado === 'cerrado'" d="M20 13.5A8 8 0 1 1 10.5 4a6.300 6.300 0 0 0 9.5 9.500z" /><path v-else d="m7 7 10 10M17 7 7 17" /></svg></span>
            </template>
          </div>
        </div>
        <ul class="st-leyenda">
          <li><i class="asistio"></i>{{ t.legendAttended }} <b>{{ diasAsistidosMes }}</b></li>
          <li v-if="diasCerradosMes > 0"><i class="cerrado"></i>{{ t.legendClosed }} <b>{{ diasCerradosMes }}</b></li>
          <li><i class="falto"></i>{{ t.legendMissed }} <b>{{ diasFaltoMes }}</b></li>
        </ul>
      </section>
      <section id="mst-weekly" class="mp-panel mp-6">
        <header class="mp-cab"><div><h2>{{ txt('Visitas por semana', 'Visits per week') }}</h2><p>{{ txt('Tus últimas ocho semanas', 'Your last eight weeks') }}</p></div></header>
        <GraficaProgreso v-if="haySemanas" class="st-alta" tipo="barras" :datos="visitasSemana" :unidad="txt(' visitas', ' visits')" :descripcion="txt('Visitas por semana en las últimas ocho semanas', 'Visits per week in the last eight weeks')" />
        <p v-else class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V11M10 20V4M16 20v-6M21 20H3" /></svg>{{ txt('Aquí verás tus visitas de cada semana en cuanto registres tu primera asistencia.', 'Your weekly visits will show here after your first check-in.') }}</p>
      </section>
    </div>

    <!-- PROGRESO -->
    <div class="mp-fila">
      <section id="mst-weight" class="mp-panel mp-6">
        <header class="mp-cab"><h2>{{ t.weightProgressTitle }}</h2><span v-if="pesoHistorico.length > 1">{{ cambioDe(pesoHistorico, ' kg') }}</span></header>
        <GraficaProgreso v-if="pesoHistorico.length" :datos="pesoHistorico" unidad=" kg" :descripcion="t.weightProgressTitle" />
        <p v-else class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v16h18M7 15l4-4 3 3 5-6" /></svg>{{ txt('Guarda tu peso en la calculadora corporal y aquí verás cómo cambia.', 'Save your weight in the body calculator to see how it changes here.') }}</p>
      </section>
      <section id="mst-strength" class="mp-panel mp-6">
        <header class="mp-cab"><h2>{{ t.strengthProgressTitle }}</h2><span v-if="fuerzaHistorico.length > 1">{{ cambioDe(fuerzaHistorico, ' kg') }}</span></header>
        <GraficaProgreso v-if="fuerzaHistorico.length" :datos="fuerzaHistorico" unidad=" kg" :descripcion="t.strengthProgressTitle" />
        <p v-else class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.500v11M17.5 6.500v11M3 9v6M21 9v6M6.5 12h11" /></svg>{{ txt('Calcula tu fuerza máxima y aquí verás tu avance.', 'Calculate your max strength to see your progress here.') }}</p>
      </section>
    </div>

    <CoachTips :lang="currentLang" />
  </main>
</template>

<style scoped>
.st-escanear { display: inline-flex; align-items: center; gap: 10px; }
.st-ico { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.st-error { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0; padding: 12px 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-danger) 14%, transparent); color: var(--ui-title); font-size: 0.92rem; }

/* Racha */
.st-racha { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 24px 40px; background: radial-gradient(60% 120% at 0% 0%, color-mix(in srgb, var(--ui-warning) 20%, transparent), transparent 70%), var(--ui-surface); }
.st-cifra { display: grid; justify-items: center; gap: 10px; padding: 4px 12px; }
.st-cifra p { margin: 0; padding: 7px 14px; border-radius: 999px; background: color-mix(in srgb, var(--ui-text) 9%, transparent); color: var(--ui-title); font-size: 0.86rem; font-weight: 600; text-align: center; }
.st-cifra p.ok { background: color-mix(in srgb, var(--ui-success) 18%, transparent); }
.st-semana { min-width: 0; }
.st-semana h2 { margin: 0 0 14px; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.18rem; font-weight: 600; }
.st-semana ol { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; max-width: 560px; margin: 0; padding: 0; list-style: none; }
.st-semana li { display: grid; justify-items: center; gap: 6px; color: var(--ui-muted); font-size: 0.8rem; font-weight: 600; }
.st-semana li.es-hoy { color: var(--ui-title); }
.st-punto { width: min(46px, 100%); aspect-ratio: 1; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--ui-text) 9%, transparent); }
.st-punto svg { width: 52%; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.vino .st-punto { background: var(--ui-warning); color: var(--ui-bg); }
.cerro .st-punto { color: var(--ui-muted); }
.cerro .st-punto svg { stroke-width: 2; }
.es-hoy .st-punto { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.st-semana > p { margin: 14px 0 0; color: var(--ui-muted); font-size: 0.88rem; }
.st-meta { grid-column: 1 / -1; display: grid; grid-template-columns: 76px minmax(0, 1fr) 76px; align-items: center; gap: 14px; padding: 8px 14px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.st-meta p { margin: 0 0 9px; font-size: 0.95rem; line-height: 1.4; }
.st-meta p strong { color: var(--ui-title); }
.st-barra { height: 10px; overflow: hidden; border-radius: 99px; background: color-mix(in srgb, var(--ui-text) 13%, transparent); }
.st-barra i { display: block; height: 100%; min-width: 10px; border-radius: inherit; background: var(--ui-warning); transition: width 0.7s var(--ui-ease); }
.st-barra.ok i { background: var(--ui-success); }

/* Nombre de la mascota */
.st-nombre { display: flex; flex-wrap: wrap; gap: 8px; }
.st-nombre input { flex: 1 1 170px; min-width: 0; }

/* Medidas */
.st-quien { flex-wrap: nowrap; justify-content: flex-start; }
.st-quien img, .st-iniciales { flex: none; width: 60px; height: 60px; border-radius: 50%; object-fit: cover; }
.mp .mp-cab > .st-iniciales { display: grid; place-items: center; background: color-mix(in srgb, var(--ui-accent) 22%, transparent); color: var(--ui-title); font: 600 1.2rem var(--ff-font-heading); }
.st-comp h3 { margin: 0 0 12px; color: var(--ui-title); font-size: 1rem; font-weight: 600; }
.st-comp p { margin: 0; color: var(--ui-muted); font-size: 0.92rem; }
.st-comp-barra { display: flex; gap: 3px; }
.st-comp-barra i { flex: 1 1 0; height: 16px; border-radius: 6px; }
.st-comp i.grasa { background: var(--ui-warning); }
.st-comp i.musculo { background: var(--ui-success); }
.st-comp i.resto { background: color-mix(in srgb, var(--ui-text) 26%, transparent); }
.st-comp ul { display: grid; gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; font-size: 0.92rem; }
.st-comp li { display: flex; align-items: center; gap: 10px; }
.st-comp li i { width: 11px; height: 11px; border-radius: 50%; }
.st-comp li b { margin-left: auto; color: var(--ui-title); font-variant-numeric: tabular-nums; }

/* Calendario */
.st-mes { display: flex; justify-content: space-between; margin: 0 0 8px; color: var(--ui-muted); font-size: 0.92rem; }
.st-mes b { color: var(--ui-title); font-weight: 600; }
.st-cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.st-cal-sem { color: var(--ui-muted); font-size: 0.8rem; font-weight: 600; text-align: center; }
.day-cell { position: relative; aspect-ratio: 1; max-height: 58px; width: 100%; display: grid; place-items: center; border-radius: 12px; color: var(--ui-muted); font-size: 0.95rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.day-cell.asistio { background: color-mix(in srgb, var(--ui-success) 24%, transparent); color: var(--ui-title); }
.day-cell.falto { background: color-mix(in srgb, var(--ui-danger) 14%, transparent); color: var(--ui-text); }
.day-cell.cerrado { background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.day-cell.es-hoy { box-shadow: inset 0 0 0 2px var(--ui-accent); color: var(--ui-title); }
.day-icon { position: absolute; right: 4px; bottom: 4px; width: 14px; height: 14px; }
.day-icon svg { display: block; width: 100%; fill: none; stroke: currentColor; stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }
.day-icon.asistio { color: var(--ui-success); }
.day-icon.falto { color: var(--ui-danger); }
.st-leyenda { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 0; padding: 0; list-style: none; font-size: 0.88rem; }
.st-leyenda li { display: flex; align-items: center; gap: 7px; }
.st-leyenda i { width: 11px; height: 11px; border-radius: 4px; background: color-mix(in srgb, var(--ui-text) 22%, transparent); }
.st-leyenda i.asistio { background: var(--ui-success); }
.st-leyenda i.falto { background: var(--ui-danger); }
.st-leyenda b { color: var(--ui-title); }
@media (min-width: 1000px) { .st-alta { --alto: 300px; } }

@media (max-width: 760px) {
  .st-racha { grid-template-columns: minmax(0, 1fr); gap: 22px; }
  .st-semana h2 { text-align: center; }
  .st-semana > p { text-align: center; }
  .st-meta { grid-template-columns: 58px minmax(0, 1fr) 58px; gap: 8px; margin-inline: -4px; padding: 10px 8px; }
  .st-meta p { font-size: 0.88rem; }
  .day-cell { border-radius: 10px; font-size: 0.88rem; }
  .day-icon { right: 2px; bottom: 2px; width: 12px; height: 12px; }
}
@media (prefers-reduced-motion: reduce) { .st-barra i { transition: none; } }
</style>
