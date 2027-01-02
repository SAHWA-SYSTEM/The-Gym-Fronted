<script setup>
import { ahoraLocal } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import { ref, reactive, computed, onMounted } from 'vue';
import { useLang } from '../useLang.js';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import { nombreEjercicio } from './nombresEjercicio.js';
import RoutineDetailModal from '../Modals/RoutineDetailModal.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { solicitudMiembro } from '../memberSesion.js';
import { urlMedio } from '@/utils/medios';
import { cargarCatalogoEjercicios } from '@/utils/catalogoEjercicios';

const { lang } = useLang();

const props = defineProps({
  savedRoutines: { type: Array, default: () => [] },
  routineLibrary: { type: Array, default: () => [] },
  userProfile: {
    type: Object,
    default: () => ({ age: null, weight: null, height: null, gender: 'male', goal: 'hypertrophy' })
  },
  initialWeeklyPlan: { type: Object, default: null }
});

const emit = defineEmits(['save-weekly-plan']);

const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const toastRef = ref(null);
const notify = (message, type = 'success', duration = 4000) => {
  toastRef.value?.notify(message, type, duration);
};

const todayKey = dayKeys[(ahoraLocal().getDay() + 6) % 7];

const traducciones = {
  es: {
    savedToast: 'Plan semanal guardado correctamente.',
    saveErrorToast: 'No se pudo guardar en el servidor. Revisa el error e inténtalo de nuevo.',
    generatedToast: 'Semana generada y guardada correctamente.',
    addedToast: (day) => `Ejercicio agregado al ${day.toLowerCase()}.`,
    movedToast: (day) => `Ejercicio movido al ${day.toLowerCase()}.`,
    removedToast: 'Ejercicio quitado del día.',
    clearedToast: 'Día vaciado correctamente.',
    summaryTrainingDays: 'Días de entrenamiento',
    summaryRestDays: 'Días de descanso',
    summaryExercises: 'Ejercicios asignados',
    todayLabel: 'Hoy',
    restShort: 'descanso',
    generateBtn: 'Armar por mí',
    saveBtn: 'Guardar semana',
    savingBtn: 'Guardando…',
    libraryTitle: 'Ejercicios guardados',
    searchPlaceholder: 'Buscar ejercicio',
    addToDayBtn: 'Añadir a día',
    moveTitle: 'Mover a otro día',
    removeTitle: 'Quitar de este día',
    noMatchFilter: 'Ninguna rutina coincide con la búsqueda.',
    exercisesShort: 'ejercicios',
    resultsLabel: 'ejercicios',
    restDayLabel: 'Día de descanso',
    restDayBoxText: 'No hay ejercicios programados para este día. El cuerpo también entrena descansando.',
    dropHint: 'Agrega ejercicios desde tus guardados con el botón +.',
    clearDayBtn: 'Vaciar día',
    emptyGlobalTitle: 'Aún no guardas ejercicios',
    emptyGlobalDesc: 'Guarda los que te gusten y aparecerán aquí.',
    modalGenerateTitle: 'Armar por mí',
    modalGenerateDesc: 'Elige los días que entrenas y repartimos los ejercicios para trabajar todo el cuerpo.',
    chooseDaysLabel: 'Días de entrenamiento',
    chooseDaysHint: (n) => (n === 0 ? 'Elige al menos un día.' : `${n} de entrenamiento y ${7 - n} de descanso.`),
    sourceLabel: 'De dónde tomarlos',
    sourceSaved: 'Mis guardados',
    sourceLibrary: 'Todo el catálogo',
    sourceBoth: 'Ambos',
    goalPerDay: 'Objetivo por día',
    generateConfirmBtn: 'Armar semana',
    cancelBtn: 'Cancelar',
    setsShort: 'series',
    days: { mon: 'Lunes', tue: 'Martes', wed: 'Miércoles', thu: 'Jueves', fri: 'Viernes', sat: 'Sábado', sun: 'Domingo' },
    daysShort: { mon: 'Lun', tue: 'Mar', wed: 'Mié', thu: 'Jue', fri: 'Vie', sat: 'Sáb', sun: 'Dom' },
    levelBeginner: 'Principiante',
    levelIntermediate: 'Intermedio',
    levelAdvanced: 'Avanzado',
    goals: {
      hypertrophy: 'Ganar músculo',
      strength: 'Ganar fuerza',
      endurance: 'Resistencia',
      fat_loss: 'Bajar grasa'
    },
    cats: {
      chest: 'Pecho', back: 'Espalda', 'upper legs': 'Piernas Sup.', 'upper arms': 'Brazos',
      shoulders: 'Hombros', waist: 'Cintura', 'lower legs': 'Piernas Inf.'
    }
  },
  en: {
    savedToast: 'Weekly plan saved successfully.',
    saveErrorToast: 'Could not save to server. Check the error and try again.',
    generatedToast: 'Week generated and saved successfully.',
    addedToast: (day) => `Routine added to ${day}.`,
    movedToast: (day) => `Routine moved to ${day}.`,
    removedToast: 'Routine removed from the day.',
    clearedToast: 'Day cleared successfully.',
    summaryTrainingDays: 'Training days',
    summaryRestDays: 'Rest days',
    summaryExercises: 'Assigned exercises',
    todayLabel: 'Today',
    restShort: 'rest',
    generateBtn: 'Build it for me',
    saveBtn: 'Save Weekly Plan',
    savingBtn: 'Saving…',
    libraryTitle: 'My Saved Routines',
    searchPlaceholder: 'Search routine...',
    addToDayBtn: 'Add to day',
    moveTitle: 'Move to another day',
    removeTitle: 'Remove from this day',
    noMatchFilter: 'No routines match your search.',
    exercisesShort: 'ex.',
    resultsLabel: 'scheduled exercises',
    restDayLabel: 'Rest day',
    restDayBoxText: 'No exercises scheduled for this day. The body trains by resting too.',
    dropHint: 'Drag a routine from the library or use the + button to fill this day.',
    clearDayBtn: 'Clear day',
    emptyGlobalTitle: "You don't have any saved routines yet",
    emptyGlobalDesc: 'Go to the catalog, calculate your recommended routines and save the ones you want to train. They will show up here to build your week.',
    modalGenerateTitle: 'Build it for me',
    modalGenerateDesc: 'Pick which days you want to train; the rest will be marked as rest days. The system builds a balanced routine based on your profile.',
    chooseDaysLabel: 'Training days',
    chooseDaysHint: (n) => (n === 0 ? 'Select at least one day.' : `${n} training day(s), ${7 - n} rest day(s).`),
    sourceLabel: 'Exercise source',
    sourceSaved: 'Saved only',
    sourceLibrary: 'Full catalog',
    sourceBoth: 'Both',
    goalPerDay: 'Goal per day',
    generateConfirmBtn: 'Generate Routine',
    cancelBtn: 'Cancel',
    setsShort: 'sets',
    days: { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' },
    daysShort: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' },
    levelBeginner: 'Beginner',
    levelIntermediate: 'Intermediate',
    levelAdvanced: 'Advanced',
    goals: {
      hypertrophy: 'Hypertrophy (Growth)',
      strength: 'Max Strength',
      endurance: 'Endurance',
      fat_loss: 'Fat Loss / Toning'
    },
    cats: {
      chest: 'Chest', back: 'Back', 'upper legs': 'Upper Legs', 'upper arms': 'Arms',
      shoulders: 'Shoulders', waist: 'Waist', 'lower legs': 'Lower Legs'
    }
  }
};

const tx = (es, en) => (lang.value === 'en' ? traducir(es, en) : es);
const t = computed(() => traducciones[lang.value] || traducciones.es);

const inferirNivel = (item, index) => {
  if (item.level && item.level !== 'Sin nivel') return item.level;
  const eq = String(item.equipment || '').toLowerCase();
  if (eq === 'body weight' || eq === 'assisted' || eq === 'band') return 'Principiante';
  if (eq === 'dumbbell' || eq === 'kettlebell' || eq === 'medicine ball') return 'Intermedio';
  if (eq === 'barbell' || eq === 'leverage machine' || eq === 'cable' || eq === 'smith machine') return 'Avanzado';
  return ['Principiante', 'Intermedio', 'Avanzado'][index % 3];
};

const selectedRoutine = ref(null);

const viewRoutineDetails = (routine) => {
  selectedRoutine.value = routine;
};

const translateLevel = (level) => {
  if (level === 'Principiante') return t.value.levelBeginner;
  if (level === 'Intermedio') return t.value.levelIntermediate;
  if (level === 'Avanzado') return t.value.levelAdvanced;
  return level || t.value.levelIntermediate;
};

const dayGoals = reactive({
  mon: 'hypertrophy', tue: 'hypertrophy', wed: 'hypertrophy', thu: 'hypertrophy', fri: 'hypertrophy', sat: 'hypertrophy', sun: 'hypertrophy'
});

const getPrescribedSets = (routine, day = selectedDay.value) => {
  const age = props.userProfile?.age || 28;
  const goal = dayGoals[day] || props.userProfile?.goal || 'hypertrophy';
  if (age < 15 || age >= 60) return '2 - 3';
  if (goal === 'strength') return '4 - 5';
  if (routine.category === 'cardio' || routine.category === 'waist') return '3';
  return '3 - 4';
};

const getPrescribedReps = (routine, day = selectedDay.value) => {
  const goal = dayGoals[day] || props.userProfile?.goal || 'hypertrophy';
  const cat = routine.category;
  const eq = routine.equipment;
  if (goal === 'strength') {
    if (cat === 'upper legs' || cat === 'chest' || cat === 'back') {
      return eq === 'body weight' ? '10 - 12 reps' : '4 - 6 reps';
    }
    return '6 - 8 reps';
  }
  if (goal === 'endurance' || goal === 'fat_loss') {
    if (cat === 'waist' || cat === 'lower legs') return '20 - 25 reps';
    return '15 - 20 reps';
  }
  if (cat === 'upper arms' || cat === 'shoulders') return '12 - 15 reps';
  if (cat === 'lower legs') return '15 - 20 reps';
  if (cat === 'upper legs') return eq === 'barbell' ? '8 - 10 reps' : '10 - 12 reps';
  return '10 - 12 reps';
};

const getPrescribedRest = (routine, day = selectedDay.value) => {
  const goal = dayGoals[day] || props.userProfile?.goal || 'hypertrophy';
  if (goal === 'strength') return '120s - 180s';
  if (goal === 'fat_loss') return '30s - 45s';
  if (routine.category === 'upper legs') return '90s - 120s';
  return '60s - 90s';
};

const getRoutineDescription = (routine) => {
  const currentLang = lang.value;
  if (routine.instructions && routine.instructions[currentLang]) return routine.instructions[currentLang];
  return routine.instructions?.es || routine.instructions?.en || 'Realiza el movimiento de forma controlada.';
};

const getRoutineInstructionsList = (routine) => {
  const currentLang = lang.value;
  if (routine.instruction_steps && routine.instruction_steps[currentLang]) return routine.instruction_steps[currentLang];
  if (routine.instruction_steps && routine.instruction_steps.es) return routine.instruction_steps.es;
  return [getRoutineDescription(routine)];
};

const getRoutineMediaSrc = (routine) => {
  if (!routine) return '';
  // En la app nativa los GIFs del catálogo se piden al sitio web (utils/medios.ts).
  return urlMedio(routine.gif_url || routine.gifUrl || routine.image || routine.img);
};

const createEmptyPlan = () => {
  const plan = {};
  dayKeys.forEach((d) => {
    plan[d] = { isRest: true, routines: [] };
  });
  return plan;
};

const clienteId = ref('default');
const weeklyPlan = reactive(createEmptyPlan());
const misGuardadas = ref([]);
const biblioteca = ref([]);
const guardando = ref(false);

const selectedDay = ref(todayKey);
const sinGuardar = ref(false);

const showGenerateModal = ref(false);
const genSelectedDays = ref(['mon', 'wed', 'fri']);
const genSource = ref('saved');

const planStorageKey = () => `sahwa_weekly_plan_${clienteId.value}`;
const favsStorageKey = () => `sahwa_rutinas_favs_${clienteId.value}`;

const guardarRespaldoPlanLocal = (planObj) => {
  sinGuardar.value = true;
  try {
    localStorage.setItem(planStorageKey(), JSON.stringify(planObj));
  } catch { /* ignorar */ }
};

const leerRespaldoPlanLocal = () => {
  try {
    const raw = localStorage.getItem(planStorageKey());
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && typeof p === 'object' ? p : null;
  } catch {
    return null;
  }
};

const leerRespaldoFavsLocal = () => {
  try {
    const raw = localStorage.getItem(favsStorageKey());
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
};

const aplicarPlanEnEstado = (p) => {
  if (!p || typeof p !== 'object') return;
  for (const day of dayKeys) {
    const record = p[day];
    if (record) {
      weeklyPlan[day] = {
        isRest: Boolean(record.isRest),
        routines: Array.isArray(record.routines) ? record.routines : []
      };
    }
  }
};

const buildPlanPayload = () => {
  const payload = {};
  for (const day of dayKeys) {
    const isRest = Boolean(weeklyPlan[day]?.isRest);
    const routines = isRest
      ? []
      : (weeklyPlan[day]?.routines || []).map((r) => ({
          ...r,
          sets: getPrescribedSets(r, day),
          reps: getPrescribedReps(r, day),
          rest: getPrescribedRest(r, day)
        }));
    payload[day] = { isRest, routines };
  }
  return payload;
};

const cargandoPlan = ref(true);
const cargarPlan = async () => {
  try {
    const [semanaRes, rutinasRes, catalogo] = await Promise.all([
      solicitudMiembro('/api/member/rutinas/semana').catch(() => ({})),
      solicitudMiembro('/api/member/rutinas').catch(() => ({})),
      cargarCatalogoEjercicios().catch(() => [])
    ]);

    if (rutinasRes?.cliente?.id || rutinasRes?.cliente?.ID_Cliente) {
      clienteId.value = String(rutinasRes.cliente.id || rutinasRes.cliente.ID_Cliente);
    }

    const lista = Array.isArray(catalogo) ? catalogo : [];
    biblioteca.value = lista.map((r, i) => ({
      ...r,
      id: String(r.id ?? i + 1),
      name: r.name || 'Ejercicio sin nombre',
      category: r.category || r.body_part || 'other',
      body_part: r.body_part || r.category || 'general',
      target: r.target || r.muscle_group || 'general',
      level: inferirNivel(r, i)
    }));

    const favsApi = Array.isArray(rutinasRes?.favoritos) ? rutinasRes.favoritos.map(String) : [];
    const favsLocal = leerRespaldoFavsLocal();
    const ids = new Set(favsApi.length ? favsApi : favsLocal);
    misGuardadas.value = biblioteca.value.filter((r) => ids.has(String(r.id)));

    const planLocal = leerRespaldoPlanLocal();
    const planSemanaApi = semanaRes?.plan && typeof semanaRes.plan === 'object' && Object.keys(semanaRes.plan).length
      ? semanaRes.plan
      : null;
    const planRutinasApi = rutinasRes?.plan && typeof rutinasRes.plan === 'object' && Object.keys(rutinasRes.plan).length
      ? rutinasRes.plan
      : null;

    aplicarPlanEnEstado(planSemanaApi || planRutinasApi || planLocal);
  } catch (e) {
    console.warn('Error cargando plan semanal:', e);
    aplicarPlanEnEstado(leerRespaldoPlanLocal());
  } finally {
    cargandoPlan.value = false;
  }
};

onMounted(() => { void cargarPlan(); });

const openGenerateModal = () => {
  if (!misGuardadas.value.length && biblioteca.value.length && genSource.value === 'saved') {
    genSource.value = 'both';
  }
  showGenerateModal.value = true;
};

const toggleGenDay = (day) => {
  const index = genSelectedDays.value.indexOf(day);
  if (index > -1) genSelectedDays.value.splice(index, 1);
  else genSelectedDays.value.push(day);
};

const makeInstanceId = (routine) => `${routine.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const ZONAS = ['chest', 'back', 'upper legs', 'shoulders', 'waist', 'upper arms', 'lower legs'];
const generateWeeklyPlan = async () => {
  if (guardando.value) return;
  guardando.value = true;
  const poolBase =
    genSource.value === 'saved'
      ? misGuardadas.value
      : genSource.value === 'library'
        ? biblioteca.value
        : [...misGuardadas.value, ...biblioteca.value];

  const pool = poolBase.length ? poolBase : biblioteca.value;

  // Cada día toma ejercicios de zonas distintas y sigue donde se quedó el anterior, sin repetir en la semana.
  const usados = new Set();
  let diasElegidos = 0;
  const elegirDelDia = (n) => {
    const hoy = [];
    for (let i = 0; i < 5; i++) {
      const fuera = pool.filter((r) => !hoy.some((x) => x.id === r.id));
      const nuevos = fuera.filter((r) => !usados.has(r.id));
      const libres = nuevos.length ? nuevos : fuera; // con pocos guardados se repiten entre días, nunca en el mismo
      const zona = libres.filter((r) => r.category === ZONAS[(n * 5 + i) % ZONAS.length]);
      const lista = zona.length ? zona : libres;
      if (!lista.length) break;
      const r = lista[Math.floor(Math.random() * lista.length)];
      usados.add(r.id);
      hoy.push({ ...r, instanceId: makeInstanceId(r) });
    }
    return hoy;
  };

  dayKeys.forEach((day) => {
    if (genSelectedDays.value.includes(day)) {
      weeklyPlan[day].isRest = false;
      weeklyPlan[day].routines = elegirDelDia(diasElegidos++);
    } else {
      weeklyPlan[day].isRest = true;
      weeklyPlan[day].routines = [];
    }
  });

  showGenerateModal.value = false;
  const planSnapshot = buildPlanPayload();
  guardarRespaldoPlanLocal(planSnapshot);

  try {
    await solicitudMiembro('/api/member/rutinas/semana', {
      method: 'PUT',
      body: JSON.stringify({ plan: planSnapshot })
    });
    sinGuardar.value = false;
    notify(t.value.generatedToast, 'success');
  } catch (e) {
    console.error('Error guardando plan generado:', e);
    const detalle = e instanceof Error && e.message ? ` (${e.message})` : '';
    notify(`${t.value.saveErrorToast}${detalle}`, 'warning', 6000);
  } finally {
    guardando.value = false;
  }
};

const saveWeeklyPlan = async () => {
  if (guardando.value) return;
  guardando.value = true;
  const plan = buildPlanPayload();
  guardarRespaldoPlanLocal(plan);

  try {
    await solicitudMiembro('/api/member/rutinas/semana', {
      method: 'PUT',
      body: JSON.stringify({ plan })
    });
    emit('save-weekly-plan', plan);
    sinGuardar.value = false;
    notify(t.value.savedToast, 'success');
  } catch (e) {
    console.error('Error guardando plan semanal:', e);
    const detalle = e instanceof Error && e.message ? ` (${e.message})` : '';
    notify(`${t.value.saveErrorToast}${detalle}`, 'warning', 6000);
  } finally {
    guardando.value = false;
  }
};

const summary = computed(() => {
  let trainingDays = 0;
  let restDays = 0;
  let totalExercises = 0;
  dayKeys.forEach((d) => {
    if (weeklyPlan[d].isRest) restDays++;
    else trainingDays++;
    totalExercises += weeklyPlan[d].routines.length;
  });
  return { trainingDays, restDays, totalExercises };
});

const libraryFilterText = ref('');
const filteredLibraryRoutines = computed(() =>
  misGuardadas.value.filter((r) => {
    if (!libraryFilterText.value) return true;
    return r.name.toLowerCase().includes(libraryFilterText.value.toLowerCase());
  })
);

const addRoutineToDay = (day, routine) => {
  weeklyPlan[day].isRest = false;
  weeklyPlan[day].routines.push({ ...routine, instanceId: makeInstanceId(routine) });
  guardarRespaldoPlanLocal(buildPlanPayload());
  selectedDay.value = day;
  notify(t.value.addedToast(t.value.days[day]), 'success');
};

const removeRoutineFromDay = (day, index) => {
  weeklyPlan[day].routines.splice(index, 1);
  guardarRespaldoPlanLocal(buildPlanPayload());
  notify(t.value.removedToast, 'info');
};

const moveRoutineToDay = (fromDay, index, targetDay, routine) => {
  if (fromDay === targetDay) {
    return;
  }
  weeklyPlan[fromDay].routines.splice(index, 1);
  weeklyPlan[targetDay].isRest = false;
  weeklyPlan[targetDay].routines.push(routine);
  guardarRespaldoPlanLocal(buildPlanPayload());
  selectedDay.value = targetDay;
  notify(t.value.movedToast(t.value.days[targetDay]), 'info');
};

const clearDay = (day) => {
  weeklyPlan[day].routines = [];
  guardarRespaldoPlanLocal(buildPlanPayload());
  notify(t.value.clearedToast, 'info');
};

const onToggleRest = (day) => {
  if (weeklyPlan[day].isRest) weeklyPlan[day].routines = [];
  guardarRespaldoPlanLocal(buildPlanPayload());
};

const draggingItem = ref(null);
const onDragStart = (event, routine, source) => {
  draggingItem.value = { routine, source };
  event.dataTransfer.effectAllowed = 'move';
};

const onDropToDay = (_event, day) => {
  if (!draggingItem.value) return;
  const { routine, source } = draggingItem.value;
  if (source.type === 'day' && source.day === day) {
    draggingItem.value = null;
    return;
  }
  weeklyPlan[day].isRest = false;
  if (source.type === 'day') {
    weeklyPlan[source.day].routines.splice(source.index, 1);
    weeklyPlan[day].routines.push(routine);
  } else {
    weeklyPlan[day].routines.push({ ...routine, instanceId: makeInstanceId(routine) });
  }
  guardarRespaldoPlanLocal(buildPlanPayload());
  draggingItem.value = null;
  notify(t.value.addedToast(t.value.days[day]), 'success');
};

</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <FfEncabezado id="tutorial-1" icono="calendario" :titulo="tx('Mi', 'My')" :acento="tx('semana', 'week')" :detalle="tx('Elige un día y arma lo que vas a entrenar.', 'Pick a day and build what you will train.')">
      <div id="tutorial-3" class="mp-acciones">
        <FfButton variante="secundario" @click="openGenerateModal">{{ t.generateBtn }}</FfButton>
        <FfButton :cargando="guardando" :texto-cargando="t.savingBtn" @click="saveWeeklyPlan">{{ t.saveBtn }}</FfButton>
      </div>
    </FfEncabezado>

    <FfResumen id="tutorial-2" :datos="[{ etiqueta: t.summaryTrainingDays, valor: summary.trainingDays, tono: summary.trainingDays ? 'ok' : undefined }, { etiqueta: t.summaryRestDays, valor: summary.restDays }, { etiqueta: t.summaryExercises, valor: summary.totalExercises }]" />

    <div v-if="sinGuardar" class="mp-nota aviso se-aviso" role="status"><span>{{ tx('Tienes cambios sin guardar.', 'You have unsaved changes.') }}</span><button type="button" class="mp-enlace" :disabled="guardando" @click="saveWeeklyPlan">{{ t.saveBtn }}</button></div>

    <div id="tutorial-5" class="se-dias" role="tablist" :aria-label="t.summaryTrainingDays">
      <button v-for="day in dayKeys" :key="day" type="button" role="tab" :aria-selected="selectedDay === day" :aria-label="`${t.days[day]}: ${weeklyPlan[day].isRest ? t.restShort : `${weeklyPlan[day].routines.length} ${t.resultsLabel}`}`" :class="{ hoy: day === todayKey, lleno: !weeklyPlan[day].isRest && weeklyPlan[day].routines.length }" @click="selectedDay = day" @dragover.prevent @drop="onDropToDay($event, day)">
        <span>{{ t.daysShort[day] }}</span><b>{{ weeklyPlan[day].isRest ? '–' : weeklyPlan[day].routines.length }}</b><small>{{ day === todayKey ? t.todayLabel : weeklyPlan[day].isRest ? t.restShort : t.exercisesShort }}</small>
      </button>
    </div>

    <div class="mp-fila">
      <section id="tutorial-6" class="mp-panel mp-7" @dragover.prevent @drop="onDropToDay($event, selectedDay)">
        <header class="mp-cab">
          <div><h2>{{ t.days[selectedDay] }}</h2><p>{{ weeklyPlan[selectedDay].isRest ? t.restDayLabel : `${weeklyPlan[selectedDay].routines.length} ${t.resultsLabel}` }}</p></div>
          <label class="se-descanso"><input v-model="weeklyPlan[selectedDay].isRest" type="checkbox" role="switch" @change="onToggleRest(selectedDay)" /><span>{{ t.restDayLabel }}</span></label>
        </header>

        <div v-if="weeklyPlan[selectedDay].isRest" class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.800A9 9 0 1 1 11.200 3 7 7 0 0 0 21 12.800z" /></svg><span>{{ t.restDayBoxText }}</span></div>
        <div v-else-if="!weeklyPlan[selectedDay].routines.length" class="mp-vacio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span>{{ t.dropHint }}</span></div>
        <template v-else>
          <ol id="tutorial-7" class="mp-filas se-lista">
            <li v-for="(r, i) in weeklyPlan[selectedDay].routines" :key="r.instanceId || r.id" draggable="true" @dragstart="onDragStart($event, r, { type: 'day', day: selectedDay, index: i })">
              <button type="button" class="se-ej" @click="viewRoutineDetails(r)"><img :src="getRoutineMediaSrc(r)" alt="" loading="lazy" @error="(e) => { e.target.style.visibility = 'hidden'; }" /><span><strong>{{ r.name }}</strong><small>{{ getPrescribedSets(r) }} {{ t.setsShort }}, {{ getPrescribedReps(r) }}</small></span></button>
              <FfSelector class="se-mover" :model-value="selectedDay" :etiqueta="`${t.moveTitle}: ${r.name}`" :opciones="dayKeys.map((d) => ({ valor: d, texto: t.days[d] }))" @update:model-value="(d) => moveRoutineToDay(selectedDay, i, d, r)" />
              <button type="button" class="mp-redondo" :aria-label="`${t.removeTitle}: ${r.name}`" @click="removeRoutineFromDay(selectedDay, i)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg></button>
            </li>
          </ol>
          <button type="button" class="mp-enlace se-vaciar" @click="clearDay(selectedDay)">{{ t.clearDayBtn }}</button>
        </template>
      </section>

      <section id="tutorial-4" class="mp-panel mp-5">
        <header class="mp-cab"><div><h2>{{ t.libraryTitle }}</h2><p>{{ tx(`Agrégalos al ${t.days[selectedDay].toLowerCase()}`, `Add them to ${t.days[selectedDay]}`) }}</p></div><RouterLink class="mp-enlace" to="/Member/routines">{{ tx('Ver más ejercicios', 'More exercises') }}</RouterLink></header>
        <FfField v-if="misGuardadas.length > 6" v-model="libraryFilterText" type="search" :placeholder="t.searchPlaceholder" :aria-label="t.searchPlaceholder" />
        <div v-if="cargandoPlan" class="mp-hueso" role="status"></div>
        <div v-else-if="!misGuardadas.length" id="tutorial-8" class="mp-vacio"><strong>{{ t.emptyGlobalTitle }}</strong><span>{{ t.emptyGlobalDesc }}</span><FfButton variante="secundario" :to="{ path: '/Member/routines' }">{{ tx('Buscar ejercicios', 'Find exercises') }}</FfButton></div>
        <p v-else-if="!filteredLibraryRoutines.length" class="mp-vacio">{{ t.noMatchFilter }}</p>
        <ul v-else class="mp-filas se-lista se-guardados">
          <li v-for="r in filteredLibraryRoutines" :key="r.id" draggable="true" @dragstart="onDragStart($event, r, { type: 'library' })">
            <button type="button" class="se-ej" @click="viewRoutineDetails(r)"><img :src="getRoutineMediaSrc(r)" alt="" loading="lazy" @error="(e) => { e.target.style.visibility = 'hidden'; }" /><span><strong>{{ r.name }}</strong><small>{{ nombreEjercicio(r.target, lang) }}</small></span></button>
            <button type="button" class="mp-redondo" :aria-label="`${t.addToDayBtn}: ${r.name}`" @click="addRoutineToDay(selectedDay, r)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
          </li>
        </ul>
      </section>
    </div>

    <FfDialogo v-if="showGenerateModal" :titulo="t.modalGenerateTitle" ancho="md" :ocupado="guardando" @cerrar="showGenerateModal = false">
      <div class="se-gen">
        <p>{{ t.modalGenerateDesc }}</p>
        <div><h3>{{ t.chooseDaysLabel }}</h3><div class="mp-chips" role="group" :aria-label="$tx('Días', 'Days')"><button v-for="d in dayKeys" :key="d" type="button" class="mp-chip" :aria-pressed="genSelectedDays.includes(d)" @click="toggleGenDay(d)">{{ t.daysShort[d] }}</button></div><small>{{ t.chooseDaysHint(genSelectedDays.length) }}</small></div>
        <div><h3>{{ t.sourceLabel }}</h3><div class="mp-chips" role="radiogroup" :aria-label="t.sourceLabel"><button v-for="o in [['saved', t.sourceSaved], ['library', t.sourceLibrary], ['both', t.sourceBoth]]" :key="o[0]" type="button" role="radio" class="mp-chip" :aria-checked="genSource === o[0]" @click="genSource = o[0]">{{ o[1] }}</button></div></div>
        <div v-if="genSelectedDays.length"><h3>{{ t.goalPerDay }}</h3><ul class="mp-filas"><li v-for="d in dayKeys.filter((x) => genSelectedDays.includes(x))" :key="d"><span class="se-dia">{{ t.days[d] }}</span><FfSelector v-model="dayGoals[d]" class="se-meta" :etiqueta="`${t.goalPerDay}: ${t.days[d]}`" :opciones="Object.entries(t.goals).map(([valor, texto]) => ({ valor, texto }))" /></li></ul></div>
        <p v-if="summary.totalExercises" class="mp-nota aviso"><span>{{ tx('Esto reemplaza lo que ya tienes en tu semana.', 'This replaces what you already have in your week.') }}</span></p>
      </div>
      <template #pie><FfButton variante="secundario" @click="showGenerateModal = false">{{ t.cancelBtn }}</FfButton><FfButton :disabled="!genSelectedDays.length" :cargando="guardando" @click="generateWeeklyPlan">{{ t.generateConfirmBtn }}</FfButton></template>
    </FfDialogo>

    <RoutineDetailModal v-if="selectedRoutine" :routine="selectedRoutine" :t="t" :description="getRoutineDescription(selectedRoutine)" :instructionsList="getRoutineInstructionsList(selectedRoutine)" :prescribedSets="getPrescribedSets(selectedRoutine, selectedDay)" :prescribedReps="getPrescribedReps(selectedRoutine, selectedDay)" :prescribedRest="getPrescribedRest(selectedRoutine, selectedDay)" :translateLevel="translateLevel" @close="selectedRoutine = null" />
  </div>
</template>

<style scoped>
.se-aviso { align-items: center; justify-content: space-between; }
.se-dias { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 10px; }
.se-dias button { min-width: 0; min-height: 96px; display: grid; justify-items: center; align-content: center; gap: 3px; padding: 10px 4px; border: 1px solid color-mix(in srgb, var(--ui-text) 10%, transparent); border-radius: var(--ui-radius); background: var(--ui-surface); color: var(--ui-muted); font: inherit; font-size: 0.92rem; cursor: pointer; }
.se-dias b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.6rem; font-weight: 600; line-height: 1.1; }
.se-dias small { font-size: 0.82rem; }
.se-dias .hoy span, .se-dias .hoy small { color: var(--ui-accent); font-weight: 600; }
.se-dias .lleno { background: color-mix(in srgb, var(--ui-accent) 13%, var(--ui-surface)); }
.se-dias button[aria-selected='true'] { border-color: transparent; background: var(--ui-primary); }
.se-dias button[aria-selected='true'] :is(span, b, small) { color: var(--ui-on-primary); }
.se-descanso { display: flex; align-items: center; gap: 10px; min-height: 44px; color: var(--ui-text); font-weight: 600; cursor: pointer; }
.se-descanso input { width: 22px; height: 22px; accent-color: var(--ui-primary); }
ol.se-lista { padding: 0; }
.se-lista > li { gap: 10px; }
.se-ej { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.se-ej img { width: 60px; height: 60px; flex: none; object-fit: cover; border-radius: 12px; background: color-mix(in srgb, var(--ui-text) 9%, transparent); }
.se-ej span { min-width: 0; }
.se-ej strong { display: block; color: var(--ui-title); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.se-ej strong::first-letter { text-transform: uppercase; }
.se-ej small { color: var(--ui-muted); font-size: 0.9rem; }
.se-mover { flex: 0 0 140px; }
.se-guardados { max-height: 560px; overflow-y: auto; scrollbar-width: thin; }
.se-vaciar { align-self: flex-start; }
.se-gen { display: grid; gap: 22px; }
.se-gen p { margin: 0; line-height: 1.5; }
.se-gen h3 { margin: 0 0 10px; color: var(--ui-title); font-family: var(--ff-font-body); font-size: 1rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.se-gen small { display: block; margin-top: 8px; color: var(--ui-muted); font-size: 0.9rem; }
.se-dia { flex: 1; color: var(--ui-title); font-weight: 600; }
.se-meta { flex: 0 1 220px; }
@media (max-width: 760px) {
  .se-dias { gap: 5px; }
  .se-dias button { min-height: 78px; padding: 8px 0; border-radius: 12px; }
  .se-dias b { font-size: 1.3rem; }
  .se-dias small { display: none; }
  #tutorial-7 > li { flex-wrap: wrap; }
  #tutorial-7 .se-ej { flex: 1 1 100%; }
  .se-mover { flex: 1; }
}
</style>
