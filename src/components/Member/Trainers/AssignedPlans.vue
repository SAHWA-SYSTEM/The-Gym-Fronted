<script setup>
import { regionActual, zonaActual } from '@/utils/region';
// Rutinas / planes que el entrenador asignó al socio (GET /api/member/planes).
// Muestra el plan activo por días, permite marcar sesiones como hechas (las ve el entrenador como adherencia)
// y lista los planes anteriores. Con `entrenadorId` solo muestra los planes de ese entrenador.
import { traducir } from '@/i18n/traducir';
import { enlaceWhatsApp } from '@/utils/whatsapp';
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import '../miembro.css';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import { solicitudMiembro } from '../memberSesion.js';

const props = defineProps({
  entrenadorId: { type: Number, default: 0 },
  titulo: { type: String, default: '' },
  ocultarSiVacio: { type: Boolean, default: false },
});
const emit = defineEmits(['cargado']);

const lang = ref(localStorage.getItem('member-idioma') || 'es');
const tx = (es, en) => (lang.value === 'en' ? traducir(es, en) : es);
const onLang = (e) => { if (e.detail?.idioma) lang.value = e.detail.idioma; };

const cargando = ref(true);
const error = ref('');
const planes = ref([]);
const hoy = ref(new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() }));
const bloqueSel = ref(0);

const activo = computed(() => planes.value.find((p) => p.estado === 'activo') || null);
const anteriores = computed(() => planes.value.filter((p) => p !== activo.value));
const bloque = computed(() => activo.value?.bloques?.[bloqueSel.value] || null);

const DIAS = { lunes: ['Lunes', 'Monday'], martes: ['Martes', 'Tuesday'], miercoles: ['Miércoles', 'Wednesday'], jueves: ['Jueves', 'Thursday'], viernes: ['Viernes', 'Friday'], sabado: ['Sábado', 'Saturday'], domingo: ['Domingo', 'Sunday'] };
const diaTexto = (d) => (DIAS[d] ? DIAS[d][lang.value === 'en' ? 1 : 0] : '');
const NIVELES = { principiante: ['Principiante', 'Beginner'], intermedio: ['Intermedio', 'Intermediate'], avanzado: ['Avanzado', 'Advanced'] };
const nivelTexto = (n) => (NIVELES[n] ? NIVELES[n][lang.value === 'en' ? 1 : 0] : '');
const fecha = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(regionActual(), { day: 'numeric', month: 'short' });
};
const iniciales = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '•';

/* Día de la semana de hoy → bloque sugerido. */
const hoyDia = computed(() => ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'][new Date(`${hoy.value}T12:00:00`).getDay()]);
const hechoHoy = (i) => !!activo.value?.registros?.some((r) => r.bloque === i && r.fecha === hoy.value);
const registroHoy = (i) => activo.value?.registros?.find((r) => r.bloque === i && r.fecha === hoy.value) || null;
const vecesHecho = (i) => activo.value?.registros?.filter((r) => r.bloque === i).length || 0;

async function cargar() {
  cargando.value = true;
  error.value = '';
  try {
    const q = props.entrenadorId > 0 ? `?entrenador=${props.entrenadorId}` : '';
    const d = await solicitudMiembro(`/api/member/planes${q}`);
    planes.value = Array.isArray(d.planes) ? d.planes : [];
    if (d.hoy) hoy.value = d.hoy;
    const sugerido = activo.value?.bloques?.findIndex((b) => b.dia === hoyDia.value) ?? -1;
    const max = (activo.value?.bloques?.length || 1) - 1;
    bloqueSel.value = sugerido >= 0 ? sugerido : Math.min(bloqueSel.value, Math.max(0, max));
    emit('cargado', planes.value.length);
  } catch (e) {
    error.value = e?.message || tx('No se pudieron cargar tus rutinas.', 'Could not load your routines.');
  } finally { cargando.value = false; }
}

/* Registrar sesión */
const form = reactive({ abierto: false, esfuerzo: 7, comentario: '' });
const enviando = ref(false);
const aviso = ref('');
async function registrar() {
  if (!activo.value || enviando.value) return;
  enviando.value = true;
  aviso.value = '';
  try {
    const r = await solicitudMiembro(`/api/member/planes/${activo.value.id}/registros`, {
      method: 'POST',
      body: JSON.stringify({ bloque: bloqueSel.value, esfuerzo: form.esfuerzo, comentario: form.comentario.trim() || null }),
    });
    aviso.value = r?.message || tx('¡Sesión registrada!', 'Session logged!');
    Object.assign(form, { abierto: false, esfuerzo: 7, comentario: '' });
    await cargar();
  } catch (e) { error.value = e?.message || tx('No se pudo registrar la sesión.', 'Could not log the session.'); }
  finally { enviando.value = false; }
}
async function deshacer() {
  const reg = registroHoy(bloqueSel.value);
  if (!reg || enviando.value || !activo.value) return;
  enviando.value = true;
  try { await solicitudMiembro(`/api/member/planes/${activo.value.id}/registros/${reg.id}`, { method: 'DELETE' }); aviso.value = ''; await cargar(); }
  catch (e) { error.value = e?.message || tx('No se pudo deshacer.', 'Could not undo.'); }
  finally { enviando.value = false; }
}

const contactar = (e) => {
  const enlace = enlaceWhatsApp(e?.celular, tx(`Hola ${e.nombre.split(' ')[0]}, tengo una duda sobre mi rutina.`, `Hi ${e.nombre.split(' ')[0]}, I have a question about my routine.`));
  if (enlace) window.open(enlace, '_blank', 'noopener');
};

watch(() => props.entrenadorId, cargar);
onMounted(() => { window.addEventListener('idioma-changed', onLang); void cargar(); });
onUnmounted(() => window.removeEventListener('idioma-changed', onLang));
</script>

<template>
  <section v-if="!(ocultarSiVacio && !cargando && !planes.length && !error)" class="ap" aria-live="polite">
    <header class="mp-cab"><div><h2>{{ titulo || tx('Tu plan de entrenamiento', 'Your training plan') }}</h2><p>{{ tx('Lo asigna tu entrenador', 'Assigned by your trainer') }}</p></div><button v-if="!cargando" type="button" class="mp-redondo" :aria-label="tx('Actualizar', 'Refresh')" @click="cargar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.700L21 8M21 3v5h-5" /></svg></button></header>

    <div v-if="cargando" class="mp-hueso" role="status"></div>
    <div v-else-if="error && !planes.length" class="mp-vacio" role="alert"><span>{{ error }}</span></div>
    <div v-else-if="!activo && !anteriores.length" class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.500 6.500v11M17.500 6.500v11M3 9.500v5M21 9.500v5M6.500 12h11" /></svg><strong>{{ tx('Aún no tienes un plan asignado', 'No plan assigned yet') }}</strong><span>{{ tx('Cuando tu entrenador te asigne uno, verás aquí tus ejercicios por día.', 'When your trainer assigns one, you will see your exercises by day here.') }}</span></div>

    <template v-else>
      <p v-if="error" class="mp-nota peligro" role="alert"><span>{{ error }}</span></p>
      <p v-if="aviso" class="mp-nota ok" role="status"><span>{{ aviso }}</span></p>

      <article v-if="activo" class="mp-panel">
        <div class="ap-plan">
          <div class="ap-textos">
            <h3>{{ activo.nombre }}</h3>
            <div class="mp-etqs"><span v-if="activo.nivel" class="mp-etq">{{ nivelTexto(activo.nivel) }}</span><span class="mp-etq">{{ activo.dias_por_semana }} {{ tx('días por semana', 'days a week') }}</span><span v-if="activo.duracion_semanas" class="mp-etq">{{ activo.duracion_semanas }} {{ tx('semanas', 'weeks') }}</span></div>
            <p v-if="activo.objetivo"><b>{{ tx('Objetivo', 'Goal') }}:</b> {{ activo.objetivo }}</p>
            <p v-if="activo.descripcion">{{ activo.descripcion }}</p>
          </div>
          <div class="ap-avance"><strong>{{ activo.adherencia ?? 0 }}%</strong><span>{{ tx('de constancia en 28 días', 'consistency in 28 days') }}</span><div class="mp-medidor"><i :style="{ width: `${activo.adherencia ?? 0}%` }"></i></div><span>{{ activo.sesiones_semana }} {{ tx(activo.sesiones_semana === 1 ? 'sesión esta semana' : 'sesiones esta semana', 'sessions this week') }}</span></div>
        </div>

        <div v-if="activo.entrenador" class="ap-coach">
          <span class="mp-avatar"><img v-if="activo.entrenador.foto" :src="activo.entrenador.foto" alt="" /><template v-else>{{ iniciales(activo.entrenador.nombre) }}</template></span>
          <div><strong>{{ activo.entrenador.nombre }}</strong><small>{{ [activo.entrenador.especialidad, `${tx('desde', 'since')} ${fecha(activo.fecha_inicio)}`].filter(Boolean).join(', ') }}</small></div>
          <FfButton v-if="activo.entrenador.celular" variante="secundario" @click="contactar(activo.entrenador)">{{ tx('Preguntar', 'Ask') }}</FfButton>
        </div>

        <div class="mp-chips" role="tablist" :aria-label="tx('Días del plan', 'Plan days')">
          <button v-for="(b, i) in activo.bloques" :key="i" type="button" role="tab" :aria-selected="bloqueSel === i" class="mp-chip" @click="bloqueSel = i; form.abierto = false">{{ b.dia ? diaTexto(b.dia) : `${tx('Día', 'Day')} ${i + 1}` }}<svg v-if="hechoHoy(i)" class="mp-ico" viewBox="0 0 24 24" :aria-label="tx('Hecha', 'Done')"><path d="M20 6 9 17l-5-5" /></svg></button>
        </div>

        <div v-if="bloque" class="ap-bloque">
          <div class="ap-bloque-cab">
            <div><h3>{{ bloque.nombre }}</h3><small>{{ bloque.ejercicios.length }} {{ tx('ejercicios', 'exercises') }}, {{ tx(vecesHecho(bloqueSel) === 1 ? 'hecha 1 vez' : `hecha ${vecesHecho(bloqueSel)} veces`, `done ${vecesHecho(bloqueSel)} times`) }}</small></div>
            <FfButton v-if="hechoHoy(bloqueSel)" variante="secundario" :disabled="enviando" @click="deshacer">{{ tx('Deshacer', 'Undo') }}</FfButton>
            <FfButton v-else-if="!form.abierto" :disabled="enviando" @click="form.abierto = true">{{ tx('Marcar como hecha', 'Mark as done') }}</FfButton>
          </div>

          <form v-if="form.abierto && !hechoHoy(bloqueSel)" class="ap-registro" @submit.prevent="registrar">
            <label class="ap-esfuerzo"><span>{{ tx('¿Qué tan intensa fue?', 'How hard was it?') }} <b>{{ form.esfuerzo }} {{ tx('de', 'of') }} 10</b></span><input v-model.number="form.esfuerzo" type="range" min="1" max="10" step="1" /></label>
            <FfField v-model="form.comentario" :label="tx('Comentario para tu entrenador (opcional)', 'Note for your trainer (optional)')" maxlength="300" autocapitalize="sentences" :placeholder="tx('Subí a 50 kg en sentadilla', 'Went up to 50 kg on squats')" />
            <div class="mp-acciones"><FfButton variante="secundario" :disabled="enviando" @click="form.abierto = false">{{ tx('Volver', 'Back') }}</FfButton><FfButton type="submit" :cargando="enviando" :texto-cargando="tx('Guardando…', 'Saving…')">{{ tx('Guardar sesión', 'Save session') }}</FfButton></div>
          </form>

          <ol class="mp-filas">
            <li v-for="(e, k) in bloque.ejercicios" :key="k" class="ap-ejercicio">
              <span class="ap-num">{{ k + 1 }}</span>
              <div><strong>{{ e.nombre }}</strong><p>{{ [e.series && `${e.series} ${tx('series', 'sets')}`, e.repeticiones && `${e.repeticiones} reps`, e.carga, e.descanso && `${tx('descanso', 'rest')} ${e.descanso}`].filter(Boolean).join(' · ') }}</p><small v-if="e.notas">{{ e.notas }}</small></div>
            </li>
          </ol>
        </div>
      </article>

      <section v-if="activo?.registros?.length" class="mp-panel">
        <header class="mp-cab"><h3>{{ tx('Tus últimas sesiones', 'Your recent sessions') }}</h3></header>
        <ul class="mp-filas"><li v-for="r in activo.registros.slice(0, 6)" :key="r.id" class="ap-ejercicio"><div><strong>{{ activo.bloques[r.bloque]?.nombre || tx('Sesión', 'Session') }}</strong><p>{{ fecha(r.fecha) }}<template v-if="r.comentario">. {{ r.comentario }}</template></p></div><span v-if="r.esfuerzo" class="mp-etq">{{ tx('Esfuerzo', 'Effort') }} {{ r.esfuerzo }}/10</span></li></ul>
      </section>

      <section v-if="anteriores.length" class="mp-panel">
        <header class="mp-cab"><h3>{{ tx('Planes anteriores', 'Previous plans') }}</h3></header>
        <ul class="mp-filas"><li v-for="p in anteriores.slice(0, 8)" :key="p.id" class="ap-ejercicio"><div><strong>{{ p.nombre }}</strong><p>{{ [p.entrenador?.nombre, fecha(p.fecha_inicio) + (p.fecha_fin ? ` – ${fecha(p.fecha_fin)}` : '')].filter(Boolean).join(', ') }}</p></div><span class="mp-etq" :class="{ aviso: p.estado === 'pausado' }">{{ p.estado === 'pausado' ? tx('En pausa', 'Paused') : tx('Finalizado', 'Finished') }}</span></li></ul>
      </section>
    </template>
  </section>
</template>

<style scoped>
.ap { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.ap h3 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; line-height: 1.2; letter-spacing: 0; text-transform: none; overflow-wrap: anywhere; }
.ap-plan { display: flex; flex-wrap: wrap; gap: 20px 32px; }
.ap-textos { flex: 1 1 320px; min-width: 0; display: grid; align-content: start; gap: 10px; }
.ap-textos h3 { font-size: 1.6rem; }
.ap-textos p { margin: 0; line-height: 1.55; white-space: pre-line; }
.ap-textos b { color: var(--ui-title); }
.ap-avance { flex: 0 1 230px; display: grid; align-content: start; gap: 6px; color: var(--ui-muted); font-size: 0.92rem; }
.ap-avance strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 2.4rem; font-weight: 600; line-height: 1; }
.ap-coach { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.ap-coach > div { flex: 1 1 150px; min-width: 0; }
.ap-coach strong, .ap-ejercicio strong { display: block; color: var(--ui-title); font-weight: 600; overflow-wrap: anywhere; }
.ap-coach small, .ap-ejercicio small, .ap-bloque-cab small { color: var(--ui-muted); font-size: 0.9rem; }
.ap-bloque { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.ap-bloque-cab { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.ap-bloque-cab > div { flex: 1 1 200px; min-width: 0; }
.ap-registro { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.ap-esfuerzo { display: grid; gap: 8px; color: var(--ui-label); font-weight: 600; }
.ap-esfuerzo span { display: flex; justify-content: space-between; gap: 12px; }
.ap-esfuerzo b { color: var(--ui-title); }
.ap-esfuerzo input { width: 100%; min-height: 32px; accent-color: var(--ui-primary); }
ol.mp-filas { padding: 0; list-style: none; }
.ap-ejercicio > div { flex: 1; min-width: 0; }
.ap-ejercicio p { margin: 2px 0 0; color: var(--ui-text); font-size: 0.94rem; }
.ap-num { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--ui-accent) 16%, transparent); color: var(--ui-accent); font-weight: 600; }
@media (max-width: 760px) { .ap-avance { flex: 1 1 100%; } .ap-bloque-cab > .ff-ui-btn { width: 100%; } }
</style>
