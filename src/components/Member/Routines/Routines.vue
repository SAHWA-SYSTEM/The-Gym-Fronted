<script setup>
import { ahoraLocal } from '@/utils/region';
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue';
import { useLang } from '../useLang.js';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import { nombreEjercicio } from './nombresEjercicio.js';
import RoutineDetailModal from '../Modals/RoutineDetailModal.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { solicitudMiembro } from '../memberSesion.js';
import { urlMedioORespaldo } from '@/utils/medios';
import { cargarCatalogoEjercicios } from '@/utils/catalogoEjercicios';

const { lang } = useLang();

const toastRef = ref(null);
const notify = (message, type = 'success', duration = 4000) => {
  toastRef.value?.notify(message, type, duration);
};

const clienteId = ref('default');
const userProfile = ref({
  age: null,
  weight: null,
  height: null,
  gender: 'male',
  goal: 'hypertrophy'
});

const hasCalculated = ref(false);
const guardandoPerfil = ref(false);
const calculationTriggerKey = ref(0);

const perfilStorageKey = () => `sahwa_rutinas_perfil_${clienteId.value}`;
const favsStorageKey = () => `sahwa_rutinas_favs_${clienteId.value}`;

const guardarRespaldoLocalPerfil = () => {
  try {
    localStorage.setItem(perfilStorageKey(), JSON.stringify(userProfile.value));
  } catch { /* ignorar */ }
};

const leerRespaldoLocalPerfil = () => {
  try {
    const raw = localStorage.getItem(perfilStorageKey());
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && typeof p === 'object' ? p : null;
  } catch {
    return null;
  }
};

const guardarRespaldoLocalFavs = (lista) => {
  try {
    localStorage.setItem(favsStorageKey(), JSON.stringify(lista));
  } catch { /* ignorar */ }
};

const leerRespaldoLocalFavs = () => {
  try {
    const raw = localStorage.getItem(favsStorageKey());
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
};

const calcularEdadDesdeNacimiento = (fechaNac) => {
  if (!fechaNac) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fechaNac).trim());
  if (!m) return null;
  const anioNac = Number(m[1]);
  const mesNac = Number(m[2]);
  const diaNac = Number(m[3]);
  if (!anioNac || !mesNac || !diaNac) return null;

  const hoy = ahoraLocal();
  let edad = hoy.getFullYear() - anioNac;
  const mesActual = hoy.getMonth() + 1;
  const diaActual = hoy.getDate();
  if (mesActual < mesNac || (mesActual === mesNac && diaActual < diaNac)) {
    edad--;
  }
  return edad >= 10 && edad <= 100 ? edad : null;
};

const normalizarAlturaCm = (val) => {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n < 3 ? Math.round(n * 100) : Math.round(n);
};

const getImageSrc = (routine) => {
  // En la app nativa los GIFs del catálogo se piden al sitio web (utils/medios.ts).
  return urlMedioORespaldo(routine?.image || routine?.gif_url);
};

const inferirNivel = (item, index) => {
  if (item.level && item.level !== 'Sin nivel') return item.level;
  const eq = String(item.equipment || '').toLowerCase();
  if (eq === 'body weight' || eq === 'assisted' || eq === 'band') return 'Principiante';
  if (eq === 'dumbbell' || eq === 'kettlebell' || eq === 'medicine ball') return 'Intermedio';
  if (eq === 'barbell' || eq === 'leverage machine' || eq === 'cable' || eq === 'smith machine') return 'Avanzado';
  const niveles = ['Principiante', 'Intermedio', 'Avanzado'];
  return niveles[index % niveles.length];
};

const calculateRoutines = async () => {
  if (guardandoPerfil.value) return;
  const age = Number(userProfile.value.age) || 22;
  const weight = Number(userProfile.value.weight) || 70;
  const height = normalizarAlturaCm(userProfile.value.height) || 170;

  const limpio = {
    age,
    weight,
    height,
    gender: userProfile.value.gender === 'female' ? 'female' : 'male',
    goal: userProfile.value.goal || 'hypertrophy',
  };
  userProfile.value = limpio;
  guardarRespaldoLocalPerfil();
  hasCalculated.value = true;
  calculationTriggerKey.value++;
  guardandoPerfil.value = true;

  try {
    const resp = await solicitudMiembro('/api/member/rutinas/perfil', {
      method: 'PUT',
      body: JSON.stringify({ perfil: limpio, ...limpio }),
    });
    if (resp?.perfil && typeof resp.perfil === 'object') {
      userProfile.value = { ...limpio, ...resp.perfil };
      guardarRespaldoLocalPerfil();
    }
    notify(t.value.calculatedToast, 'success');
  } catch (e) {
    console.warn('No se pudo persistir perfil en API, guardado local:', e);
    notify(t.value.calculatedToast, 'success');
  } finally {
    guardandoPerfil.value = false;
  }
};

const calculatedIMC = computed(() => {
  if (!userProfile.value.height || !userProfile.value.weight) return '0.0';
  const heightM = Number(userProfile.value.height) / 100;
  return (Number(userProfile.value.weight) / (heightM * heightM)).toFixed(1);
});

const imcCategory = computed(() => {
  const imc = parseFloat(calculatedIMC.value);
  if (!imc) return '';
  if (imc < 18.5) return lang.value === 'es' ? 'Bajo peso' : 'Underweight';
  if (imc < 25) return lang.value === 'es' ? 'Peso normal' : 'Normal weight';
  if (imc < 30) return lang.value === 'es' ? 'Sobrepeso' : 'Overweight';
  return lang.value === 'es' ? 'Obesidad' : 'Obesity';
});

const traducciones = {
  es: {
    savedLabel: 'guardados',
    mainTitle1: 'Ejercicios',
    mainTitle2: 'para ti',
    heroDesc: 'Elige tu objetivo y guarda los que quieras para armar tu semana.',
    profileTitle: 'Tus datos y objetivo',
    ageLabel: 'Edad',
    weightLabel: 'Peso',
    heightLabel: 'Altura',
    genderLabel: 'Género',
    genderMale: 'Masculino',
    genderFemale: 'Femenino',
    goalLabel: 'Objetivo Principal',
    goalHypertrophy: 'Ganar músculo',
    goalStrength: 'Ganar fuerza',
    goalEndurance: 'Resistencia',
    goalFatLoss: 'Bajar grasa',
    imcLabel: 'IMC',
    calculateBtnText: 'Guardar y ver ejercicios',
    savingBtnText: 'Guardando…',
    bodyPartFilterLabel: 'Zona Corporal',
    bodyPartAll: 'Todo',
    difficultyLabel: 'Dificultad',
    levelAll: 'Todos los niveles',
    levelBeginner: 'Principiante',
    levelIntermediate: 'Intermedio',
    levelAdvanced: 'Avanzado',
    equipmentLabel: 'Equipamiento',
    equipmentAll: 'Todo el equipo',
    loadingText: 'Calculando y sincronizando rutinas según tu tipo de cuerpo...',
    noResultsCategory: 'No hay ejercicios con los filtros actuales para esta zona.',
    muscleLabel: 'Músculo',
    viewDetails: 'Cómo se hace',
    targetLabel: 'Objetivo',
    bodyPartLabel: 'Parte del cuerpo',
    instructionsTitle: 'Instrucciones Paso a Paso',
    setsLabel: 'Series sugeridas',
    repsLabel: 'Repeticiones adaptadas',
    restLabel: 'Descanso óptimo',
    removeRoutineBtn: 'Quitar de mis rutinas',
    addRoutineBtn: 'Añadir a mis rutinas',
    closeBtn: 'Cerrar',
    profileSub: 'Con esto ajustamos las series y repeticiones.',
    yearsUnit: 'años',
    filtersTitle: 'Filtrar catálogo',
    clearFilters: 'Limpiar filtros',
    routineSavedToast: 'Rutina guardada en tus rutinas.',
    routineRemovedToast: 'Rutina quitada de tus guardados.',
    calculatedToast: 'Rutinas calculadas según tu perfil.',
    goalHints: {
      hypertrophy: 'Más masa muscular',
      strength: 'Cargas altas, pocas reps',
      endurance: 'Más repeticiones',
      fat_loss: 'Quema y definición'
    },
    setsShort: 'series',
    repsShort: 'repeticiones',
    prevBtn: 'Anteriores',
    nextBtn: 'Siguientes',
    of: 'de',
    cats: {
      chest: 'Pecho',
      back: 'Espalda',
      'upper legs': 'Piernas y glúteos',
      'upper arms': 'Brazos',
      shoulders: 'Hombros',
      waist: 'Abdomen',
      'lower legs': 'Pantorrillas'
    },
    catsShort: {
      chest: 'Pecho', back: 'Espalda', 'upper legs': 'Piernas', 'upper arms': 'Brazos',
      shoulders: 'Hombros', waist: 'Abdomen', 'lower legs': 'Pantorrillas'
    },
    tips: {
      chest: 'Empujes para un pecho más fuerte.',
      back: 'Jalones y remos que mejoran tu postura.',
      'upper legs': 'Los músculos más grandes: aquí se gasta más energía.',
      'upper arms': 'Bíceps y tríceps.',
      shoulders: 'Dan estabilidad a todo lo que levantas.',
      waist: 'Un centro fuerte protege tu espalda baja.',
      'lower legs': 'Más repeticiones, movimiento completo.'
    }
  },
  en: {
    savedLabel: 'saved',
    mainTitle1: 'Exercises',
    mainTitle2: 'for you',
    heroDesc: 'Pick your goal and save the ones you want for your week.',
    profileTitle: 'Your data and goal',
    ageLabel: 'Age',
    weightLabel: 'Weight',
    heightLabel: 'Height',
    genderLabel: 'Gender',
    genderMale: 'Male',
    genderFemale: 'Female',
    goalLabel: 'Main Goal',
    goalHypertrophy: 'Build muscle',
    goalStrength: 'Max Strength',
    goalEndurance: 'Endurance',
    goalFatLoss: 'Lose fat',
    imcLabel: 'BMI',
    calculateBtnText: 'Save and see exercises',
    savingBtnText: 'Calculating…',
    bodyPartFilterLabel: 'Body Zone',
    bodyPartAll: 'All',
    difficultyLabel: 'Difficulty',
    levelAll: 'All levels',
    levelBeginner: 'Beginner',
    levelIntermediate: 'Intermediate',
    levelAdvanced: 'Advanced',
    equipmentLabel: 'Equipment',
    equipmentAll: 'All Equipment',
    loadingText: 'Calculating and syncing routines based on your body type...',
    noResultsCategory: 'No exercises match the current filters for this zone.',
    muscleLabel: 'Muscle',
    viewDetails: 'How to do it',
    targetLabel: 'Target',
    bodyPartLabel: 'Body Part',
    instructionsTitle: 'Step-by-Step Instructions',
    setsLabel: 'Suggested Sets',
    repsLabel: 'Adapted Repetitions',
    restLabel: 'Optimal Rest',
    removeRoutineBtn: 'Remove from routines',
    addRoutineBtn: 'Add to routines',
    closeBtn: 'Close',
    profileSub: 'We use this to adjust sets and reps.',
    yearsUnit: 'years',
    filtersTitle: 'Filter catalog',
    clearFilters: 'Clear filters',
    routineSavedToast: 'Routine saved to your routines.',
    routineRemovedToast: 'Routine removed from your saved list.',
    calculatedToast: 'Routines calculated for your profile.',
    goalHints: {
      hypertrophy: 'More muscle mass',
      strength: 'Heavy loads, low reps',
      endurance: 'Higher repetitions',
      fat_loss: 'Burn and definition'
    },
    setsShort: 'sets',
    repsShort: 'repetitions',
    prevBtn: 'Previous',
    nextBtn: 'Next',
    of: 'of',
    cats: {
      chest: 'Chest (Pectorals)',
      back: 'Back & Lats',
      'upper legs': 'Upper Legs (Quads / Glutes)',
      'upper arms': 'Arms (Biceps & Triceps)',
      shoulders: 'Shoulders (Deltoids)',
      waist: 'Waist & Abs',
      'lower legs': 'Lower Legs (Calves)'
    },
    catsShort: {
      chest: 'Chest', back: 'Back', 'upper legs': 'Upper legs', 'upper arms': 'Arms',
      shoulders: 'Shoulders', waist: 'Abs', 'lower legs': 'Calves'
    },
    tips: {
      chest: 'Great for chest expansion and horizontal pushing power.',
      back: 'Focused on pulling movements to improve posture and thickness.',
      'upper legs': 'High energy demand zone; critical for basal metabolism.',
      'upper arms': 'Targeted work for arm pump and definition.',
      shoulders: 'Provides visual width and joint stability.',
      waist: 'Core strengthening to protect the lower back.',
      'lower legs': 'High endurance exercises for calf support.'
    }
  }
};

const t = computed(() => traducciones[lang.value] || traducciones.es);

const goalOptions = computed(() => [
  { value: 'hypertrophy', label: t.value.goalHypertrophy, hint: t.value.goalHints.hypertrophy, icon: 'M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11' },
  { value: 'strength', label: t.value.goalStrength, hint: t.value.goalHints.strength, icon: 'M13 2L3 14h9l-1 8 10-12h-9z' },
  { value: 'endurance', label: t.value.goalEndurance, hint: t.value.goalHints.endurance, icon: 'M22 12h-4l-3 9L9 3l-3 9H2' },
  { value: 'fat_loss', label: t.value.goalFatLoss, hint: t.value.goalHints.fat_loss, icon: 'M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-4 3 0-3-1-6-4-8 0 4-3 6-3 11 0 4 3 7 7 8z' }
]);

const activeEquipment = ref('all');
const activeLevel = ref('Todos');
const activeBodyPartFilter = ref('all');
const selectedRoutine = ref(null);

const levelOptions = computed(() => [
  { value: 'Todos', label: t.value.levelAll },
  { value: 'Principiante', label: t.value.levelBeginner },
  { value: 'Intermedio', label: t.value.levelIntermediate },
  { value: 'Avanzado', label: t.value.levelAdvanced }
]);

const hasActiveFilters = computed(
  () => activeBodyPartFilter.value !== 'all' || activeLevel.value !== 'Todos' || activeEquipment.value !== 'all'
);

const clearFilters = () => {
  activeBodyPartFilter.value = 'all';
  activeLevel.value = 'Todos';
  activeEquipment.value = 'all';
};

const mySavedRoutines = ref([]);
const guardandoFavorito = ref(false);
const routineLibrary = ref([]);
const loadingExercises = ref(true);

const equipmentList = [
  'body weight', 'dumbbell', 'cable', 'barbell', 'leverage machine',
  'band', 'smith machine', 'kettlebell', 'weighted'
];

const equipo = (x) => nombreEjercicio(x, lang.value);

const targetCategoriesKeys = ['chest', 'back', 'upper legs', 'upper arms', 'shoulders', 'waist', 'lower legs'];

const perPage = ref(4);
const pages = reactive({});
const calcPerPage = () => {
  const w = window.innerWidth;
  perPage.value = w >= 1200 ? 5 : w >= 900 ? 4 : w >= 620 ? 3 : 2;
};

const totalPages = (g) => Math.max(1, Math.ceil(g.routines.length / perPage.value));
const pageOf = (g) => Math.min(pages[g.id] || 0, totalPages(g) - 1);

const visibleRoutines = (g) => {
  const start = pageOf(g) * perPage.value;
  return g.routines.slice(start, start + perPage.value);
};

const rangeLabel = (g) => {
  const start = pageOf(g) * perPage.value + 1;
  const end = Math.min(start + perPage.value - 1, g.routines.length);
  return `${start}–${end} ${t.value.of} ${g.routines.length}`;
};

const goPage = (g, delta) => {
  const next = pageOf(g) + delta;
  if (next < 0 || next >= totalPages(g)) return;
  pages[g.id] = next;
};

let touchStartX = null;
const onTouchStart = (e) => { touchStartX = e.changedTouches[0].clientX; };
const onTouchEnd = (e, g) => {
  if (touchStartX == null) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  touchStartX = null;
  if (Math.abs(dx) > 50) goPage(g, dx < 0 ? 1 : -1);
};

watch([activeBodyPartFilter, activeLevel, activeEquipment, calculationTriggerKey], () => {
  Object.keys(pages).forEach((k) => delete pages[k]);
});

const cargarPreferencias = async () => {
  try {
    const [rutinasRes, perfilRes] = await Promise.all([
      solicitudMiembro('/api/member/rutinas').catch(() => ({})),
      solicitudMiembro('/api/member/perfil').catch(() => ({})),
    ]);

    const perfilApi = perfilRes?.perfil || {};
    if (perfilApi?.id || perfilApi?.ID_Cliente || rutinasRes?.cliente?.id) {
      clienteId.value = String(perfilApi?.id || perfilApi?.ID_Cliente || rutinasRes?.cliente?.id);
    }

    const favsLocal = leerRespaldoLocalFavs();
    const favsApi = Array.isArray(rutinasRes?.favoritos) ? rutinasRes.favoritos.map(String) : [];
    mySavedRoutines.value = favsApi.length ? favsApi : favsLocal;

    const local = leerRespaldoLocalPerfil();
    const edadDesdePerfilApi = calcularEdadDesdeNacimiento(
      perfilApi?.fechaNacimiento || perfilApi?.Fecha_Nacimiento
    );
    const pesoDesdePerfilApi = perfilApi?.peso ? Number(perfilApi.peso) : null;
    const alturaDesdePerfilApi = normalizarAlturaCm(perfilApi?.altura);

    const age = rutinasRes?.perfil?.age ?? local?.age ?? edadDesdePerfilApi ?? 22;
    const weight = rutinasRes?.perfil?.weight ?? local?.weight ?? pesoDesdePerfilApi ?? 70;
    const height = normalizarAlturaCm(rutinasRes?.perfil?.height ?? local?.height ?? alturaDesdePerfilApi) ?? 170;
    const gender = rutinasRes?.perfil?.gender ?? local?.gender ?? 'male';
    const goal = rutinasRes?.perfil?.goal ?? local?.goal ?? 'hypertrophy';

    userProfile.value = {
      age: Number(age),
      weight: Number(weight),
      height: Number(height),
      gender: gender === 'female' ? 'female' : 'male',
      goal: goal || 'hypertrophy',
    };

    hasCalculated.value = true;
  } catch (error) {
    console.warn('Error cargando preferencias:', error);
    userProfile.value = {
      age: 22,
      weight: 70,
      height: 170,
      gender: 'male',
      goal: 'hypertrophy',
    };
    mySavedRoutines.value = leerRespaldoLocalFavs();
    hasCalculated.value = true;
  }
};

const cargarCatalogo = async () => {
  try {
    // En la app nativa viene del sitio web y queda guardado en el teléfono (utils/catalogoEjercicios.ts).
    const data = await cargarCatalogoEjercicios();

    routineLibrary.value = data.map((item, index) => ({
      id: item.id || String(index + 1),
      name: item.name || 'Ejercicio sin nombre',
      category: item.category || item.body_part || 'other',
      body_part: item.body_part || item.category || 'general',
      equipment: item.equipment || 'other',
      target: item.target || item.muscle_group || 'general',
      level: inferirNivel(item, index),
      image: item.image || '',
      gif_url: item.gif_url || '',
      instructions: item.instructions || {},
      instruction_steps: item.instruction_steps || {}
    }));
  } catch (error) {
    console.error('Error al cargar exercises.json:', error);
    notify(lang.value === 'en' ? 'We could not load the exercise catalog. Check your connection and try again.' : 'No pudimos cargar el catálogo de ejercicios. Revisa tu conexión e intenta de nuevo.', 'error');
  } finally {
    loadingExercises.value = false;
  }
};

onMounted(() => {
  calcPerPage();
  window.addEventListener('resize', calcPerPage);
  void cargarPreferencias();
  void cargarCatalogo();
});

onUnmounted(() => {
  window.removeEventListener('resize', calcPerPage);
});

const translateLevel = (level) => {
  if (level === 'Principiante') return t.value.levelBeginner;
  if (level === 'Intermedio') return t.value.levelIntermediate;
  if (level === 'Avanzado') return t.value.levelAdvanced;
  return level || t.value.levelIntermediate;
};

const getPrescribedSets = (routine) => {
  const age = userProfile.value.age;
  const goal = userProfile.value.goal;
  if (age !== null && (age < 15 || age >= 60)) return '2 - 3';
  if (goal === 'strength') return '4 - 5';
  if (routine.category === 'cardio' || routine.category === 'waist') return '3';
  return '3 - 4';
};

const getPrescribedReps = (routine) => {
  const goal = userProfile.value.goal;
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

const getPrescribedRest = (routine) => {
  const goal = userProfile.value.goal;
  if (goal === 'strength') return '120s - 180s';
  if (goal === 'fat_loss') return '30s - 45s';
  if (routine.category === 'upper legs') return '90s - 120s';
  return '60s - 90s';
};

const getBodyPartCustomTip = (catId) => t.value.tips[catId] || 'Rutina recomendada para desarrollo equilibrado.';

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

const categorizedRoutines = computed(() => {
  const _trigger = calculationTriggerKey.value;
  const profile = userProfile.value;
  const imc = parseFloat(calculatedIMC.value) || 21;

  const categoriesToProcess = activeBodyPartFilter.value === 'all'
    ? targetCategoriesKeys
    : [activeBodyPartFilter.value];

  return categoriesToProcess.map((catKey) => {
    const matchingRoutines = routineLibrary.value.filter((routine) => {
      const matchesCategory = routine.category === catKey || routine.body_part === catKey;
      const matchesEquipment = activeEquipment.value === 'all' || routine.equipment === activeEquipment.value;
      const matchesLevel = activeLevel.value === 'Todos' || routine.level === activeLevel.value;

      if (!matchesCategory || !matchesEquipment || !matchesLevel) return false;
      if (profile.age && profile.age < 16 && routine.equipment === 'barbell' && routine.level === 'Avanzado') return false;
      if (imc < 18.5 && profile.goal === 'fat_loss' && routine.equipment === 'leverage machine' && routine.level === 'Avanzado') return false;
      return true;
    });

    return {
      id: catKey,
      name: t.value.cats[catKey] || catKey,
      routines: matchingRoutines
    };
  });
});

const isRoutineSaved = (id) => mySavedRoutines.value.includes(String(id));

const toggleSaveRoutine = async (routine) => {
  if (guardandoFavorito.value) return;
  guardandoFavorito.value = true;
  const anterior = [...mySavedRoutines.value];
  const id = String(routine.id);
  const estabaGuardada = anterior.includes(id);
  const actualizada = estabaGuardada ? anterior.filter((x) => x !== id) : [...anterior, id];
  mySavedRoutines.value = actualizada;
  guardarRespaldoLocalFavs(actualizada);

  try {
    const d = await solicitudMiembro('/api/member/rutinas/favoritos', {
      method: 'PUT',
      body: JSON.stringify({ favoritos: actualizada }),
    });
    if (Array.isArray(d?.favoritos)) {
      mySavedRoutines.value = d.favoritos.map(String);
      guardarRespaldoLocalFavs(mySavedRoutines.value);
    }
    notify(estabaGuardada ? t.value.routineRemovedToast : t.value.routineSavedToast, 'success');
  } catch (error) {
    console.warn('No se pudo sincronizar favorito en API, guardado local:', error);
    notify(estabaGuardada ? t.value.routineRemovedToast : t.value.routineSavedToast, 'success');
  } finally {
    guardandoFavorito.value = false;
  }
};

const viewRoutineDetails = (routine) => {
  selectedRoutine.value = routine;
};
</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <FfEncabezado id="tutorial-1" icono="pulso" :titulo="t.mainTitle1" :acento="t.mainTitle2" :detalle="t.heroDesc" />

    <section id="tutorial-2" class="mp-panel">
      <header class="mp-cab"><div><h2>{{ t.profileTitle }}</h2><p>{{ t.profileSub }}</p></div></header>
      <div id="tutorial-3" class="ru-datos">
        <FfField v-model="userProfile.age" type="number" inputmode="numeric" min="10" max="100" :label="t.ageLabel" :suffix="t.yearsUnit" />
        <FfField v-model="userProfile.weight" type="number" inputmode="decimal" step="0.1" min="30" max="250" :label="t.weightLabel" suffix="kg" />
        <FfField v-model="userProfile.height" type="number" inputmode="numeric" min="100" max="230" :label="t.heightLabel" suffix="cm" />
        <FfSelector v-model="userProfile.gender" con-etiqueta :etiqueta="t.genderLabel" :opciones="[{ valor: 'male', texto: t.genderMale }, { valor: 'female', texto: t.genderFemale }]" />
      </div>
      <div class="ru-meta" role="radiogroup" :aria-label="t.goalLabel">
        <button v-for="g in goalOptions" :key="g.value" type="button" role="radio" :aria-checked="userProfile.goal === g.value" @click="userProfile.goal = g.value"><svg class="mp-ico" viewBox="0 0 24 24" aria-hidden="true"><path :d="g.icon" /></svg><span><strong>{{ g.label }}</strong><small>{{ g.hint }}</small></span></button>
      </div>
      <div class="ru-pie">
        <p v-if="Number(calculatedIMC)">{{ t.imcLabel }} <b>{{ calculatedIMC }}</b> {{ imcCategory }}</p>
        <FfButton id="tutorial-4" :cargando="guardandoPerfil" :texto-cargando="t.savingBtnText" @click="calculateRoutines">{{ t.calculateBtnText }}</FfButton>
      </div>
    </section>

    <section id="tutorial-5" class="mp-barra" :aria-label="t.filtersTitle">
      <div class="mp-chips ru-zonas" role="radiogroup" :aria-label="t.bodyPartFilterLabel">
        <button v-for="bp in ['all', ...targetCategoriesKeys]" :key="bp" type="button" role="radio" class="mp-chip" :aria-checked="activeBodyPartFilter === bp" @click="activeBodyPartFilter = bp">{{ bp === 'all' ? t.bodyPartAll : t.catsShort[bp] }}</button>
      </div>
      <FfSelector v-model="activeLevel" :etiqueta="t.difficultyLabel" :opciones="levelOptions.map((o) => ({ valor: o.value, texto: o.label }))" />
      <FfSelector v-model="activeEquipment" :etiqueta="t.equipmentLabel" :opciones="[{ valor: 'all', texto: t.equipmentAll }, ...equipmentList.map((x) => ({ valor: x, texto: equipo(x) }))]" />
      <button v-if="hasActiveFilters" type="button" class="mp-enlace" @click="clearFilters">{{ t.clearFilters }}</button>
      <RouterLink id="tutorial-9" class="mp-enlace" to="/Member/my-routines">{{ mySavedRoutines.length }} {{ t.savedLabel }}</RouterLink>
    </section>

    <div v-if="loadingExercises || !hasCalculated" class="mp-hueso alto" role="status" :aria-label="t.loadingText"></div>
    <template v-else>
      <section v-for="(grupo, gi) in categorizedRoutines" :key="grupo.id" class="ru-zona" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd($event, grupo)">
        <header class="mp-cab">
          <div><h2 :id="gi === 0 ? 'tutorial-6' : null">{{ grupo.name }}</h2><p>{{ getBodyPartCustomTip(grupo.id) }}</p></div>
          <div v-if="totalPages(grupo) > 1" class="ru-paso">
            <span>{{ rangeLabel(grupo) }}</span>
            <button type="button" class="mp-redondo" :disabled="pageOf(grupo) === 0" :aria-label="t.prevBtn" @click="goPage(grupo, -1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button>
            <button type="button" class="mp-redondo" :disabled="pageOf(grupo) >= totalPages(grupo) - 1" :aria-label="t.nextBtn" @click="goPage(grupo, 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></button>
          </div>
        </header>
        <p v-if="!grupo.routines.length" class="mp-vacio">{{ t.noResultsCategory }}</p>
        <div v-else class="ru-lista" :style="{ '--n': perPage }">
          <article v-for="(r, i) in visibleRoutines(grupo)" :id="gi === 0 && i === 0 ? 'tutorial-7' : null" :key="r.id" class="mp-tarjeta ru-ej">
            <button type="button" class="ru-foto" :aria-label="`${t.viewDetails}: ${r.name}`" @click="viewRoutineDetails(r)"><img :src="getImageSrc(r)" :alt="r.name" loading="lazy" @error="(e) => { e.target.style.visibility = 'hidden'; }" /></button>
            <button type="button" class="mp-redondo ru-guardar" :aria-pressed="isRoutineSaved(r.id)" :aria-label="`${isRoutineSaved(r.id) ? t.removeRoutineBtn : t.addRoutineBtn}: ${r.name}`" :disabled="guardandoFavorito" @click="toggleSaveRoutine(r)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg></button>
            <div class="mp-cuerpo">
              <h3>{{ r.name }}</h3>
              <p>{{ getPrescribedSets(r) }} {{ t.setsShort }}, {{ getPrescribedReps(r) }}</p>
              <span class="mp-etq">{{ translateLevel(r.level) }}</span>
              <button :id="gi === 0 && i === 0 ? 'tutorial-8' : null" type="button" class="mp-enlace" @click="viewRoutineDetails(r)">{{ t.viewDetails }}</button>
            </div>
          </article>
        </div>
      </section>
    </template>

    <RoutineDetailModal v-if="selectedRoutine" :routine="selectedRoutine" :isSaved="isRoutineSaved(selectedRoutine.id)" :t="t" :description="getRoutineDescription(selectedRoutine)" :instructionsList="getRoutineInstructionsList(selectedRoutine)" :prescribedSets="getPrescribedSets(selectedRoutine)" :prescribedReps="getPrescribedReps(selectedRoutine)" :prescribedRest="getPrescribedRest(selectedRoutine)" :translateLevel="translateLevel" @close="selectedRoutine = null" @toggle-save="toggleSaveRoutine" />
  </div>
</template>

<style scoped>
.ru-datos { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: end; gap: 14px; }
.ru-meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.ru-meta button { min-width: 0; min-height: 68px; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: none; color: var(--ui-accent); font: inherit; text-align: left; cursor: pointer; }
.ru-meta button[aria-checked='true'] { border-color: var(--ui-primary); background: color-mix(in srgb, var(--ui-primary) 16%, transparent); }
.ru-meta button:focus-visible, .ru-foto:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.ru-meta .mp-ico { flex: none; }
.ru-meta span { min-width: 0; }
.ru-meta strong { display: block; color: var(--ui-title); font-weight: 600; line-height: 1.25; }
.ru-meta small { color: var(--ui-muted); font-size: 0.88rem; line-height: 1.3; }
.ru-pie { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.ru-pie p { margin: 0; }
.ru-pie b { color: var(--ui-title); }
.ru-pie .ff-ui-btn { margin-left: auto; }
.mp-hueso.alto { min-height: 320px; }
.ru-zona { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.ru-paso { flex: none; display: flex; align-items: center; gap: 8px; color: var(--ui-muted); font-size: 0.9rem; font-variant-numeric: tabular-nums; }
.ru-paso button:disabled { opacity: 0.4; }
.ru-lista { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 14px; }
.ru-ej { position: relative; }
.ru-foto { width: 100%; aspect-ratio: 1; display: block; padding: 0; overflow: hidden; border: 0; background: color-mix(in srgb, var(--ui-text) 8%, transparent); cursor: pointer; }
.ru-foto img { width: 100%; height: 100%; display: block; object-fit: cover; }
.ru-guardar { position: absolute; right: 10px; top: 10px; background: var(--ui-surface); }
.ru-guardar[aria-pressed='true'] { color: var(--ui-accent); }
.ru-guardar[aria-pressed='true'] svg { fill: currentColor; }
.ru-ej .mp-cuerpo { gap: 7px; justify-items: start; padding: 14px; }
.ru-ej h3 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-body); font-size: 1rem; font-weight: 600; line-height: 1.3; letter-spacing: 0; text-transform: none; overflow-wrap: anywhere; }
.ru-ej h3::first-letter { text-transform: uppercase; }
.ru-ej p { margin: 0; font-size: 0.92rem; }
.ru-ej .mp-enlace { margin-top: auto; }
@media (max-width: 1000px) { .ru-datos { grid-template-columns: repeat(3, minmax(0, 1fr)); } .ru-datos > .ff-sel { grid-column: 1 / -1; } }
@media (max-width: 1100px) { .ru-meta { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 760px) {
  .ru-datos { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 10px; }
  .ru-datos > .ff-sel { grid-column: 1 / -1; }
  .ru-meta { gap: 10px; }
  .ru-meta button { flex-direction: column; align-items: flex-start; gap: 6px; }
  .ru-pie .ff-ui-btn { width: 100%; }
  .ru-lista { gap: 10px; }
  .ru-ej .mp-cuerpo { padding: 12px; }
}
</style>
