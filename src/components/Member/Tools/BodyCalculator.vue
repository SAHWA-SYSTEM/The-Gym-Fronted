<script setup>
import { regionActual, ahoraLocal } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue';
import { useLang } from '../useLang.js';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import GraficaProgreso from '@/components/ui/GraficaProgreso.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { solicitudMiembro } from '../memberSesion.js';

const { lang } = useLang();

const toastRef = ref(null);
const notify = (message, type = 'success', duration = 4000) => {
  toastRef.value?.notify(message, type, duration);
};

const traducciones = {
  es: {
    badgeTag: 'Herramientas corporales', recordsLabel: 'registros',
    mainTitle1: 'Centro de cálculos', mainTitle2: 'corporales',
    heroDesc: 'Tu composición, medidas del perfil, nutrición, fuerza y zonas cardiacas en un solo lugar.',
    profileTitle: 'Perfil y hábitos', years: 'años',
    ageLabel: 'Edad', genderLabel: 'Género', genderMale: 'Masculino', genderFemale: 'Femenino',
    weightLabel: 'Peso', heightLabel: 'Altura', activityLabel: 'Actividad',
    activitySedentary: 'Sedentario', activityLight: 'Ligero', activityModerate: 'Moderado',
    activityActive: 'Activo', activityVeryActive: 'Muy activo',
    restingHrLabel: 'FC en reposo (bpm)', waterIntakeLabel: 'Agua tomada hoy',
    mealsSummaryLabel: 'Comidas / dieta del día', mealsPlaceholder: 'Ej. Pollo con arroz, avena y huevo',
    optionalPlaceholder: 'Opcional',
    tabComposition: 'Cuerpo', tabMetabolism: 'Nutrición', tabStrength: 'Fuerza', tabCardio: 'Cardio', tabHistory: 'Historial',
    bodyCompositionTitle: 'Composición y perímetros', bodyCompositionHint: 'Se guardan en tu historial y estadísticas',
    neckLabel: 'Cuello', waistLabel: 'Cintura', hipLabel: 'Cadera', wristLabel: 'Muñeca',
    chestLabel: 'Pecho / tórax', armsLabel: 'Brazos', legsLabel: 'Piernas',
    imcLabel: 'IMC', imcResultTitle: 'Índice de masa corporal',
    imcResultDesc: 'Relación entre peso y estatura. Es una referencia general, no mide la grasa directamente.',
    imcCats: { under: 'Bajo peso', normal: 'Peso normal', over: 'Sobrepeso', obese: 'Obesidad' },
    idealWeightLabel: 'Peso saludable estimado',
    bodyFatLabel: 'Grasa corporal', leanMassLabel: 'Masa magra', muscleMassLabel: 'Masa muscular', fatMassLabel: 'Masa grasa',
    whtrLabel: 'Cintura / altura', whrLabel: 'Cintura / cadera', frameSizeLabel: 'Estructura ósea',
    fatRanges: ['Esencial / Atlético', 'Fitness', 'Aceptable', 'Sobre el promedio', 'Alto'],
    healthy: 'Saludable', moderateRisk: 'Riesgo moderado', highRisk: 'Riesgo elevado', lowRisk: 'Bajo riesgo',
    small: 'Pequeña', medium: 'Mediana', large: 'Grande',
    somatotypeTitle: 'Somatotipo orientativo (según IMC)',
    somatotypeDescs: {
      ecto: 'Complexión delgada, suele costar más ganar peso o músculo.',
      meso: 'Complexión intermedia o atlética, buena respuesta al entrenamiento.',
      endo: 'Complexión robusta, responde bien al entrenamiento de fuerza.'
    },
    somatotypes: { ecto: 'Ectomorfo', meso: 'Mesomorfo', endo: 'Endomorfo' },
    saveRecordBtn: 'Guardar registro', savingBtn: 'Guardando…', savedBtn: 'Guardado',
    savedToast: 'Registro guardado.',
    localToast: 'No se pudo guardar en tu cuenta; quedó solo en este equipo.',
    deletedToast: 'Registro eliminado.', deleteError: 'No se pudo eliminar. Intenta de nuevo.',
    pendingTag: 'Solo en este equipo', confirmDelete: '¿Eliminar?',
    bmrCompareTitle: 'Metabolismo basal', bmrRecommendedTag: 'Recomendada',
    bmrNote: 'Mifflin-St Jeor suele ser la más precisa; Harris-Benedict es la referencia clásica.',
    tdeeLabel: 'Gasto diario', waterLabel: 'Agua',
    calorieGoalsTitle: 'Elige tu objetivo', goalCut: 'Bajar grasa', goalMaintainCal: 'Mantener', goalBulk: 'Subir músculo',
    macrosTitle: 'Macronutrientes', proteinLabel: 'Proteína', carbsLabel: 'Carbohidratos', fatsLabel: 'Grasas',
    strengthInputTitle: 'Repetición máxima (1RM)', exerciseLabel: 'Ejercicio', exercisePlaceholder: 'Ej. Press de banca',
    liftedWeightLabel: 'Peso levantado', repsLabel: 'Repeticiones',
    relativeStrengthLabel: 'Fuerza relativa', bodyWeightShort: 'peso corporal',
    percentTableTitle: 'Porcentajes de trabajo',
    maxHrLabel: 'Frecuencia cardiaca máxima', tanakaFormula: 'Fórmula de Tanaka (208 − 0.7 × edad)',
    hrZonesTitle: 'Zonas de entrenamiento',
    zoneNames: { z1: 'Recuperación', z2: 'Quema de grasa', z3: 'Aeróbica', z4: 'Anaeróbica', z5: 'Máximo esfuerzo' },
    karvonenNote: 'Calculado con Karvonen usando tu frecuencia en reposo.',
    karvonenHint: 'Agrega tu frecuencia en reposo para un cálculo más preciso (Karvonen).',
    emptyHistoryTitle: 'Aún no hay registros', emptyHistoryDesc: 'Guarda el primero para ver tu progreso.',
    firstRecordBtn: 'Crear mi primer registro',
    weightTrendTitle: 'Tendencia de peso', historyListTitle: 'Registros', deleteRecordBtn: 'Eliminar registro',
    disclaimer: 'Son estimaciones con fórmulas estándar y no sustituyen una evaluación profesional.'
  },
  en: {
    badgeTag: 'Body tools', recordsLabel: 'records',
    mainTitle1: 'Body calculation', mainTitle2: 'center',
    heroDesc: 'Your composition, profile measurements, nutrition, strength and heart rate zones in one place.',
    profileTitle: 'Profile & habits', years: 'yrs',
    ageLabel: 'Age', genderLabel: 'Gender', genderMale: 'Male', genderFemale: 'Female',
    weightLabel: 'Weight', heightLabel: 'Height', activityLabel: 'Activity',
    activitySedentary: 'Sedentary', activityLight: 'Light', activityModerate: 'Moderate',
    activityActive: 'Active', activityVeryActive: 'Very active',
    restingHrLabel: 'Resting HR (bpm)', waterIntakeLabel: 'Water today',
    mealsSummaryLabel: 'Meals / diet today', mealsPlaceholder: 'E.g. Chicken & rice, oats, eggs',
    optionalPlaceholder: 'Optional',
    tabComposition: 'Body', tabMetabolism: 'Nutrition', tabStrength: 'Strength', tabCardio: 'Cardio', tabHistory: 'History',
    bodyCompositionTitle: 'Composition & girths', bodyCompositionHint: 'Saved to your history and stats',
    neckLabel: 'Neck', waistLabel: 'Waist', hipLabel: 'Hip', wristLabel: 'Wrist',
    chestLabel: 'Chest', armsLabel: 'Arms', legsLabel: 'Legs',
    imcLabel: 'BMI', imcResultTitle: 'Body mass index',
    imcResultDesc: 'Ratio of weight to height. A general reference, it does not measure fat directly.',
    imcCats: { under: 'Underweight', normal: 'Normal weight', over: 'Overweight', obese: 'Obesity' },
    idealWeightLabel: 'Estimated healthy weight',
    bodyFatLabel: 'Body fat', leanMassLabel: 'Lean mass', muscleMassLabel: 'Muscle mass', fatMassLabel: 'Fat mass',
    whtrLabel: 'Waist / height', whrLabel: 'Waist / hip', frameSizeLabel: 'Bone frame',
    fatRanges: ['Essential / Athletic', 'Fitness', 'Acceptable', 'Above average', 'High'],
    healthy: 'Healthy', moderateRisk: 'Moderate risk', highRisk: 'High risk', lowRisk: 'Low risk',
    small: 'Small', medium: 'Medium', large: 'Large',
    somatotypeTitle: 'Indicative somatotype (from BMI)',
    somatotypeDescs: {
      ecto: 'Slim build, gaining weight or muscle tends to be harder.',
      meso: 'Medium or athletic build, responds well to training.',
      endo: 'Sturdy build, responds well to strength training.'
    },
    somatotypes: { ecto: 'Ectomorph', meso: 'Mesomorph', endo: 'Endomorph' },
    saveRecordBtn: 'Save record', savingBtn: 'Saving…', savedBtn: 'Saved',
    savedToast: 'Record saved.',
    localToast: 'Could not save to your account; kept on this device only.',
    deletedToast: 'Record deleted.', deleteError: 'Could not delete. Try again.',
    pendingTag: 'This device only', confirmDelete: 'Delete?',
    bmrCompareTitle: 'Basal metabolic rate', bmrRecommendedTag: 'Recommended',
    bmrNote: 'Mifflin-St Jeor is usually the most accurate; Harris-Benedict is the classic reference.',
    tdeeLabel: 'Daily burn', waterLabel: 'Water',
    calorieGoalsTitle: 'Pick your goal', goalCut: 'Lose fat', goalMaintainCal: 'Maintain', goalBulk: 'Build muscle',
    macrosTitle: 'Macronutrients', proteinLabel: 'Protein', carbsLabel: 'Carbs', fatsLabel: 'Fats',
    strengthInputTitle: 'One-rep max (1RM)', exerciseLabel: 'Exercise', exercisePlaceholder: 'E.g. Bench press',
    liftedWeightLabel: 'Weight lifted', repsLabel: 'Reps',
    relativeStrengthLabel: 'Relative strength', bodyWeightShort: 'body weight',
    percentTableTitle: 'Working percentages',
    maxHrLabel: 'Max heart rate', tanakaFormula: 'Tanaka formula (208 − 0.7 × age)',
    hrZonesTitle: 'Training zones',
    zoneNames: { z1: 'Recovery', z2: 'Fat burn', z3: 'Aerobic', z4: 'Anaerobic', z5: 'Max effort' },
    karvonenNote: 'Calculated with Karvonen using your resting heart rate.',
    karvonenHint: 'Add your resting heart rate for a more precise result (Karvonen).',
    emptyHistoryTitle: 'No records yet', emptyHistoryDesc: 'Save your first one to see your progress.',
    firstRecordBtn: 'Create my first record',
    weightTrendTitle: 'Weight trend', historyListTitle: 'Records', deleteRecordBtn: 'Delete record',
    disclaimer: 'These are estimates from standard formulas and do not replace a professional evaluation.'
  }
};
const t = computed(() => traducciones[lang.value] || traducciones.es);

const sinMovimiento = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// undefined/'' → NaN en un <input type=number> («The specified value NaN cannot be parsed»).
const esNumero = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const profile = reactive({ age: 22, gender: 'male', weight: 75, height: 175, activity: 'moderate', restingHR: null });
const habits = reactive({ waterLiters: null, mealsSummary: '' });
const measures = reactive({
  neck: null, waist: null, hip: null, wrist: null,
  chest: null, arms: null, legs: null,
  bodyFatManual: null, muscleMassManual: null
});
const strength = reactive({ exercise: '', weight: null, reps: 5 });
const macroGoal = ref('maintain');
const clienteId = ref('default');
const history = ref([]);
const cargando = ref(true);
const guardando = ref(false);
const guardado = ref(false);
const porBorrar = ref(null);

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const limitar = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : def;
};
const enRango = (v, min, max) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

const datos = computed(() => ({
  age: limitar(profile.age, 10, 100, 22),
  weight: limitar(profile.weight, 30, 250, 75),
  height: limitar(profile.height, 100, 230, 175),
  restingHR: enRango(profile.restingHR, 30, 120),
  gender: profile.gender === 'female' ? 'female' : 'male'
}));

const camposPerfil = computed(() => [
  { key: 'age', label: t.value.ageLabel, unit: t.value.years, min: 10, max: 100, step: 1, def: 22 },
  { key: 'weight', label: t.value.weightLabel, unit: 'kg', min: 30, max: 250, step: 0.5, def: 75 },
  { key: 'height', label: t.value.heightLabel, unit: 'cm', min: 100, max: 230, step: 1, def: 175 }
]);
const sumarAgua = (litros) => {
  habits.waterLiters = Math.min(12, Math.max(0, round((Number(habits.waterLiters) || 0) + litros, 2)));
};

const tx = (es, en) => (lang.value === 'en' ? traducir(es, en) : es);
const verTodos = ref(false);
/** Aviso si un dato quedó fuera de lo posible (vacío no cuenta como error). */
const fuera = (v, min, max) => (esNumero(v) && (Number(v) < Number(min) || Number(v) > Number(max)) ? tx(`Entre ${min} y ${max}`, `Between ${min} and ${max}`) : '');
const secciones = computed(() => [['mbc-cuerpo', tx('Cuerpo', 'Body')], ['mbc-medidas', tx('Medidas', 'Measurements')], ['mbc-energia', tx('Calorías', 'Calories')], ['mbc-fuerza', t.value.tabStrength], ['mbc-corazon', tx('Corazón', 'Heart')], ['mbc-historial', tx('Registros', 'Records')]]);
const irA = (id) => document.getElementById(id)?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
const camposMedidas = computed(() => [
  { k: 'neck', l: t.value.neckLabel, u: 'cm', min: 20, max: 60 },
  { k: 'chest', l: tx('Pecho', 'Chest'), u: 'cm', min: 20, max: 250 },
  { k: 'waist', l: t.value.waistLabel, u: 'cm', min: 40, max: 200 },
  { k: 'hip', l: t.value.hipLabel, u: 'cm', min: 40, max: 200 },
  { k: 'arms', l: t.value.armsLabel, u: 'cm', min: 10, max: 150 },
  { k: 'legs', l: t.value.legsLabel, u: 'cm', min: 10, max: 200 },
  { k: 'wrist', l: t.value.wristLabel, u: 'cm', min: 10, max: 25 },
  { k: 'bodyFatManual', l: t.value.bodyFatLabel, u: '%', min: 0, max: 100, p: comp.value.bodyFat !== null ? String(comp.value.bodyFat) : '' },
  { k: 'muscleMassManual', l: t.value.muscleMassLabel, u: 'kg', min: 0, max: 300, p: comp.value.leanMass !== null ? String(comp.value.leanMass) : '' },
]);

const comp = computed(() => {
  const { gender, weight: w, height: hCm } = datos.value;
  const m2 = (hCm / 100) ** 2;
  const imc = w / m2;
  const key = imc < 18.5 ? 'under' : imc < 25 ? 'normal' : imc < 30 ? 'over' : 'obese';

  const neck = enRango(measures.neck, 20, 60);
  const waist = enRango(measures.waist, 40, 200);
  const hip = enRango(measures.hip, 40, 200);
  const wrist = enRango(measures.wrist, 10, 25);
  const bodyFatManual = enRango(measures.bodyFatManual, 0, 100);
  const muscleMassManual = enRango(measures.muscleMassManual, 0, 300);

  let bodyFat = bodyFatManual;
  if (bodyFat === null && waist && neck) {
    if (gender === 'male' && waist > neck) {
      bodyFat = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(hCm)) - 450;
    } else if (gender === 'female' && hip && waist + hip > neck) {
      bodyFat = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(hCm)) - 450;
    }
    if (bodyFat !== null) bodyFat = Math.min(70, Math.max(round(bodyFat), 0));
  }

  let bodyFatCategory = '';
  if (bodyFat !== null) {
    const cortes = gender === 'male' ? [6, 14, 18, 25] : [14, 21, 25, 32];
    const i = cortes.findIndex((c) => bodyFat < c);
    bodyFatCategory = t.value.fatRanges[i === -1 ? 4 : i];
  }

  const leanMass = muscleMassManual !== null ? muscleMassManual : (bodyFat !== null ? round(w * (1 - bodyFat / 100)) : null);
  const fatMass = bodyFat !== null ? round(w * (bodyFat / 100)) : null;

  const whtr = waist ? round(waist / hCm, 2) : null;
  const whtrCategory = whtr === null ? '' : whtr < 0.5 ? t.value.healthy : whtr < 0.6 ? t.value.moderateRisk : t.value.highRisk;

  const whr = waist && hip ? round(waist / hip, 2) : null;
  const whrCategory = whr === null ? '' : whr <= (gender === 'male' ? 0.9 : 0.85) ? t.value.lowRisk : t.value.highRisk;

  let frameSize = null;
  if (wrist) {
    const r = hCm / wrist;
    const [alto, bajo] = gender === 'male' ? [10.4, 9.6] : [11, 10.1];
    frameSize = r > alto ? t.value.small : r >= bajo ? t.value.medium : t.value.large;
  }

  return {
    imc: imc.toFixed(1),
    imcCategory: t.value.imcCats[key],
    imcCategoryKey: key,
    idealWeightMin: round(18.5 * m2),
    idealWeightMax: round(24.9 * m2),
    bodyFat, bodyFatCategory, leanMass, fatMass, whtr, whtrCategory, whr, whrCategory, frameSize
  };
});

const tonoImc = computed(() => ({ under: 'acento', normal: 'ok', over: 'aviso', obese: 'peligro' })[comp.value.imcCategoryKey]);
const imcMarker = computed(() => {
  const v = Number(comp.value.imc);
  const tramos = [[10, 18.5], [18.5, 25], [25, 30], [30, 40]];
  const i = tramos.findIndex(([, max]) => v < max);
  if (i === -1) return 99;
  const [min, max] = tramos[i];
  return Math.max(1, i * 25 + ((v - min) / (max - min)) * 25);
});

const activityFactors = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, veryActive: 1.9 };

const metab = computed(() => {
  const { age, weight, height, gender } = datos.value;
  const bmrMifflin = 10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161);
  const bmrHarris = gender === 'male'
    ? 88.362 + 13.397 * weight + 4.799 * height - 5.677 * age
    : 447.593 + 9.247 * weight + 3.098 * height - 4.33 * age;
  const tdee = Math.round(bmrMifflin * (activityFactors[profile.activity] || 1.2));
  const extra = ['active', 'veryActive'].includes(profile.activity) ? 1.1 : 1;

  return {
    bmrMifflin: Math.round(bmrMifflin),
    bmrHarris: Math.round(bmrHarris),
    tdee,
    water: round((weight * 35 * extra) / 1000),
    calorieCut: Math.round(tdee * 0.8),
    calorieMaintain: tdee,
    calorieBulk: Math.round(tdee * 1.15)
  };
});
const aguaPct = computed(() => Math.min(((Number(habits.waterLiters) || 0) / metab.value.water) * 100, 100));

const metas = computed(() => [
  { key: 'cut', label: t.value.goalCut, kcal: metab.value.calorieCut },
  { key: 'maintain', label: t.value.goalMaintainCal, kcal: metab.value.calorieMaintain },
  { key: 'bulk', label: t.value.goalBulk, kcal: metab.value.calorieBulk }
]);

const macros = computed(() => {
  const w = datos.value.weight;
  const targetKcal = metas.value.find((g) => g.key === macroGoal.value).kcal;
  const proteinG = Math.round(w * (macroGoal.value === 'cut' ? 2 : 1.8));
  const fatsG = Math.round(w * 0.85);
  const proteinKcal = proteinG * 4;
  const fatsKcal = fatsG * 9;
  const carbsKcal = Math.max(0, targetKcal - proteinKcal - fatsKcal);
  return { proteinG, proteinKcal, fatsG, fatsKcal, carbsKcal, carbsG: Math.round(carbsKcal / 4), targetKcal };
});

const barrasMacros = computed(() => {
  const m = macros.value;
  const total = m.proteinKcal + m.carbsKcal + m.fatsKcal || 1;
  return [
    { label: t.value.proteinLabel, g: m.proteinG, kcal: m.proteinKcal, tone: 'var(--ui-primary)' },
    { label: t.value.carbsLabel, g: m.carbsG, kcal: m.carbsKcal, tone: 'var(--ui-warning)' },
    { label: t.value.fatsLabel, g: m.fatsG, kcal: m.fatsKcal, tone: 'var(--ui-success)' }
  ].map((x) => ({ ...x, pct: Math.round((x.kcal / total) * 100) }));
});

const strengthResults = computed(() => {
  const w = limitar(strength.weight, 0, 500, 0);
  const r = Math.round(limitar(strength.reps, 1, 15, 1));
  const epley = r === 1 ? w : w * (1 + r / 30);
  const brzycki = r === 1 ? w : w * (36 / (37 - r));
  const oneRM = round((epley + brzycki) / 2);
  return { epley: round(epley), brzycki: round(brzycki), oneRM, relativeStrength: round(oneRM / datos.value.weight, 2) };
});

const percentTable = computed(() =>
  [[100, 1], [95, 2], [93, 3], [90, 4], [87, 5], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15]].map(([pct, reps]) => ({
    pct, reps, weight: round(strengthResults.value.oneRM * (pct / 100))
  }))
);

const cardio = computed(() => {
  const { age, restingHR } = datos.value;
  const maxHR = Math.round(208 - 0.7 * age);
  const base = restingHR || 0;
  const bpm = (pct) => Math.round((maxHR - base) * (pct / 100) + base);
  const colores = ['var(--ui-muted)', 'var(--ui-success)', 'var(--ui-accent)', 'var(--ui-warning)', 'var(--ui-danger)'];
  const zones = colores.map((color, i) => {
    const pctMin = 50 + i * 10;
    const key = `z${i + 1}`;
    return { key, color, pctMin, pctMax: pctMin + 10, name: t.value.zoneNames[key], bpmMin: bpm(pctMin), bpmMax: bpm(pctMin + 10) };
  });
  return { maxHR, zones, usaKarvonen: Boolean(restingHR) };
});

const kpis = computed(() => [
  { etiqueta: t.value.imcLabel, valor: comp.value.imc, nota: comp.value.imcCategory, tono: { ok: 'ok', aviso: 'aviso', peligro: 'peligro' }[tonoImc.value] },
  { etiqueta: tx('Gastas al día', 'Daily burn'), valor: `${metab.value.tdee} kcal` },
  { etiqueta: tx('Grasa corporal', 'Body fat'), valor: comp.value.bodyFat === null ? '—' : `${comp.value.bodyFat}%`, nota: comp.value.bodyFatCategory },
  { etiqueta: tx('Fuerza máxima', 'Max strength'), valor: strengthResults.value.oneRM ? `${strengthResults.value.oneRM} kg` : '—' },
]);

const statsComposicion = computed(() => {
  const c = comp.value;
  const v = (x, sufijo = '') => (x === null || x === undefined ? '—' : `${x}${sufijo}`);
  return [
    { label: t.value.bodyFatLabel, value: v(c.bodyFat, '%'), sub: c.bodyFatCategory },
    { label: t.value.leanMassLabel, value: v(c.leanMass, ' kg'), sub: '' },
    { label: t.value.fatMassLabel, value: v(c.fatMass, ' kg'), sub: '' },
    { label: t.value.whtrLabel, value: v(c.whtr), sub: c.whtrCategory },
    { label: t.value.whrLabel, value: v(c.whr), sub: c.whrCategory },
    { label: t.value.frameSizeLabel, value: v(c.frameSize), sub: '' }
  ].filter((x) => x.value !== '—');
});

const aFecha = (iso) => {
  const s = String(iso);
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00` : s.replace(' ', 'T'));
};
const formatear = (iso, opciones) => {
  const d = aFecha(iso);
  return Number.isNaN(d.getTime())
    ? String(iso).slice(0, 10)
    : d.toLocaleDateString(regionActual(), opciones);
};
const formatShortDate = (iso) => formatear(iso, { day: 'numeric', month: 'short' });
const formatFullDate = (iso) => formatear(iso, { day: '2-digit', month: 'short', year: 'numeric' });
const ordenar = (lista) => [...lista].sort((a, b) => aFecha(a.date) - aFecha(b.date));

const historialConDelta = computed(() =>
  history.value
    .map((entry, i, lista) => {
      const previo = lista[i - 1];
      const delta = previo?.weight && entry.weight ? round(entry.weight - previo.weight) : null;
      return { ...entry, delta };
    })
    .reverse()
);

const puntosPeso = computed(() => history.value.filter((e) => Number(e.weight) > 0).slice(-12).map((e) => ({ etiqueta: formatShortDate(e.date), valor: Number(e.weight) })));
const detalleRegistro = (e) => [
  e.imc && `${t.value.imcLabel} ${e.imc}`, e.bodyFat != null && `${t.value.bodyFatLabel} ${e.bodyFat}%`, e.muscleMass != null && `${t.value.muscleMassLabel} ${e.muscleMass} kg`,
  e.chest && `${tx('Pecho', 'Chest')} ${e.chest} cm`, e.waist && `${t.value.waistLabel} ${e.waist} cm`, e.arms && `${t.value.armsLabel} ${e.arms} cm`, e.legs && `${t.value.legsLabel} ${e.legs} cm`,
  e.waterLiters && `${t.value.waterLabel} ${e.waterLiters} L`, e.oneRM && `${tx('Fuerza', 'Strength')} ${e.oneRM} kg`,
].filter(Boolean).join(' · ');

const claveLocal = () => `sahwa_body_calc_history_${clienteId.value}`;
const guardarLocal = () => {
  try { localStorage.setItem(claveLocal(), JSON.stringify(history.value)); } catch { /* ignorar */ }
};
const leerLocal = () => {
  try {
    const arr = JSON.parse(localStorage.getItem(claveLocal()) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
};

const normalizarRegistroApi = (row) => {
  const peso = Number(row.Peso ?? row.peso ?? 0) || 0;
  const altura = Number(row.Altura ?? row.altura ?? 0) || 0;
  const alturaCm = altura > 0 && altura < 3 ? altura * 100 : altura;
  return {
    id: row.ID_Medida ?? row.id,
    date: row.Fecha_Medicion ?? row.fecha ?? new Date().toISOString(),
    weight: peso,
    imc: alturaCm > 0 && peso > 0 ? (peso / (alturaCm / 100) ** 2).toFixed(1) : null,
    bodyFat: row.Grasa_Corporal ?? row.grasa_corporal ?? null,
    muscleMass: row.Masa_Muscular ?? row.masa_muscular ?? null,
    chest: row.Pecho ?? row.pecho ?? null,
    waist: row.Cintura ?? row.cintura ?? null,
    arms: row.Brazo ?? row.brazo ?? null,
    legs: row.Piernas ?? row.piernas ?? null,
    waterLiters: row.Agua_Litros ?? row.agua_litros ?? null,
    mealsSummary: row.Comidas_Resumen ?? row.comidas_resumen ?? '',
    caloriasMeta: row.Calorias_Meta ?? row.calorias_meta ?? null,
    oneRM: row.One_RM ?? row.one_rm ?? null,
    gender: row.Genero ?? row.genero ?? null,
    age: row.Edad ?? row.edad ?? null
  };
};

let timerGuardado;
const saveRecord = async () => {
  if (guardando.value || cargando.value) return;
  guardando.value = true;

  const { weight, height, age, gender } = datos.value;
  const agua = Number(habits.waterLiters) > 0 ? Number(habits.waterLiters) : null;
  const comidas = String(habits.mealsSummary || '').trim();
  const pechoVal = enRango(measures.chest, 20, 250);
  const cinturaVal = enRango(measures.waist, 40, 200);
  const brazosVal = enRango(measures.arms, 10, 150);
  const legsVal = enRango(measures.legs, 10, 200);
  const grasaVal = comp.value.bodyFat;
  const musculoVal = comp.value.leanMass;
  const oneRMVal = strengthResults.value.oneRM > 0 ? strengthResults.value.oneRM : null;

  const registro = {
    id: Date.now(),
    date: new Date().toISOString(),
    weight,
    imc: comp.value.imc,
    bodyFat: grasaVal,
    muscleMass: musculoVal,
    chest: pechoVal,
    waist: cinturaVal,
    arms: brazosVal,
    legs: legsVal,
    waterLiters: agua,
    mealsSummary: comidas,
    caloriasMeta: macros.value.targetKcal,
    oneRM: oneRMVal,
    gender,
    age
  };

  try {
    const resp = await solicitudMiembro('/api/member/calculos', {
      method: 'POST',
      body: JSON.stringify({
        peso: weight,
        altura: height / 100,
        grasaCorporal: grasaVal,
        masaMuscular: musculoVal,
        pecho: pechoVal,
        cintura: cinturaVal,
        brazos: brazosVal,
        legs: legsVal,
        aguaLitros: agua,
        caloriasMeta: registro.caloriasMeta,
        comidasResumen: comidas || null,
        oneRM: oneRMVal,
        genero: gender,
        edad: age
      })
    });
    if (resp?.id_medida) registro.id = resp.id_medida;
    history.value = [...history.value, registro];
    guardarLocal();
    guardado.value = true;
    clearTimeout(timerGuardado);
    timerGuardado = setTimeout(() => { guardado.value = false; }, 2200);
    notify(t.value.savedToast, 'success');
  } catch (e) {
    console.error('Error al guardar en /api/member/calculos:', e);
    registro.pending = true;
    history.value = [...history.value, registro];
    guardarLocal();
    const detalle = e instanceof Error && e.message ? ` (${e.message})` : '';
    notify(`${t.value.localToast}${detalle}`, 'warning', 6000);
  } finally {
    guardando.value = false;
  }
};

let timerBorrado;
const eliminandoId = ref(null);
const pedirBorrado = async (entry) => {
  if (eliminandoId.value !== null) return;
  clearTimeout(timerBorrado);
  if (porBorrar.value !== entry.id) {
    porBorrar.value = entry.id;
    timerBorrado = setTimeout(() => { porBorrar.value = null; }, 3000);
    return;
  }
  porBorrar.value = null;
  eliminandoId.value = entry.id;
  try {
    if (!entry.pending && Number(entry.id) < 1e12) {
      await solicitudMiembro(`/api/member/calculos/${entry.id}`, { method: 'DELETE' });
    }
    history.value = history.value.filter((e) => e.id !== entry.id);
    guardarLocal();
    notify(t.value.deletedToast, 'info');
  } catch {
    notify(t.value.deleteError, 'error');
  } finally {
    eliminandoId.value = null;
  }
};

const calcularEdad = (fecha) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fecha || '').trim());
  if (!m) return null;
  const [, y, mo, d] = m.map(Number);
  const hoy = ahoraLocal();
  let edad = hoy.getFullYear() - y;
  if (hoy.getMonth() + 1 < mo || (hoy.getMonth() + 1 === mo && hoy.getDate() < d)) edad--;
  return edad >= 10 && edad <= 100 ? edad : null;
};

const ultimoNoNulo = (lista, campo) => {
  for (let i = lista.length - 1; i >= 0; i--) {
    const v = lista[i]?.[campo];
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return null;
};

onMounted(async () => {
  try {
    const [estRes, perfilRes, calcRes] = await Promise.all(
      ['/api/member/estadisticas', '/api/member/perfil', '/api/member/calculos'].map((url) =>
        Promise.resolve(solicitudMiembro(url)).catch(() => null)
      )
    );
    const c = estRes?.cliente || {};
    const m = estRes?.medidas || {};
    const p = perfilRes?.perfil || {};
    if (c.id || p.id) clienteId.value = String(c.id || p.id);

    const remotos = Array.isArray(calcRes?.registros) ? calcRes.registros.map(normalizarRegistroApi) : [];
    const locales = leerLocal();
    history.value = ordenar(remotos.length ? [...remotos, ...locales.filter((e) => e.pending)] : locales);

    const edad = Number(c.edad ?? ultimoNoNulo(history.value, 'age') ?? calcularEdad(p.fechaNacimiento || p.Fecha_Nacimiento));
    if (edad) profile.age = edad;

    const genero = ultimoNoNulo(history.value, 'gender') || p.genero || p.Genero;
    if (genero === 'female' || genero === 'femenino') profile.gender = 'female';
    else if (genero === 'male' || genero === 'masculino') profile.gender = 'male';

    const peso = Number(ultimoNoNulo(history.value, 'weight') ?? m.peso_actual ?? p.peso);
    if (peso) profile.weight = peso;

    const altura = Number(m.altura_m ?? p.altura);
    if (altura) profile.height = Math.round(altura < 3 ? altura * 100 : altura);

    const grasa = ultimoNoNulo(history.value, 'bodyFat') ?? p.grasaCorporal;
    if (esNumero(grasa)) measures.bodyFatManual = Number(grasa);

    const musculo = ultimoNoNulo(history.value, 'muscleMass') ?? p.masaMuscular;
    if (esNumero(musculo)) measures.muscleMassManual = Number(musculo);

    const pecho = ultimoNoNulo(history.value, 'chest') ?? p.pecho;
    if (esNumero(pecho)) measures.chest = Number(pecho);

    const cintura = ultimoNoNulo(history.value, 'waist') ?? p.cintura;
    if (esNumero(cintura)) measures.waist = Number(cintura);

    const brazos = ultimoNoNulo(history.value, 'arms') ?? p.brazos;
    if (esNumero(brazos)) measures.arms = Number(brazos);

    const legs = ultimoNoNulo(history.value, 'legs') ?? p.legs;
    if (esNumero(legs)) measures.legs = Number(legs);

    const oneRM = ultimoNoNulo(history.value, 'oneRM');
    // Se guarda la fuerza máxima, así que equivale a una sola repetición.
    if (Number(oneRM) > 0) { strength.weight = Number(oneRM); strength.reps = 1; }

    // Agua y comida son del día: solo se recuperan si el último registro es de hoy.
    const ultimo = history.value.at(-1);
    if (ultimo && aFecha(ultimo.date).toDateString() === ahoraLocal().toDateString()) {
      if (esNumero(ultimo.waterLiters)) habits.waterLiters = Number(ultimo.waterLiters);
      if (ultimo.mealsSummary) habits.mealsSummary = String(ultimo.mealsSummary);
    }
  } catch {
    history.value = ordenar(leerLocal());
  } finally {
    cargando.value = false;
  }
});

onBeforeUnmount(() => {
  clearTimeout(timerGuardado);
  clearTimeout(timerBorrado);
});
</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <FfEncabezado id="mbc-hero" icono="grafica" :titulo="tx('Calculadora', 'Body')" :acento="tx('corporal', 'calculator')" :detalle="tx('Escribe tus datos y guárdalos para ver tu avance.', 'Enter your data and save it to see your progress.')">
      <FfButton :disabled="cargando" :cargando="guardando" :texto-cargando="t.savingBtn" @click="saveRecord">{{ guardado ? t.savedBtn : t.saveRecordBtn }}</FfButton>
    </FfEncabezado>

    <FfResumen :datos="kpis" />

    <nav id="mbc-tabs" class="mp-chips" :aria-label="tx('Ir a', 'Go to')"><button v-for="s in secciones" :key="s[0]" type="button" class="mp-chip" @click="irA(s[0])">{{ s[1] }}</button></nav>

    <div class="mp-fila">
      <section id="mbc-profile" class="mp-panel mp-5">
        <header class="mp-cab"><h2>{{ tx('Tus datos', 'Your data') }}</h2></header>
        <div class="ca-dos ca-tres">
          <FfField v-for="c in camposPerfil" :key="c.key" v-model="profile[c.key]" type="number" :inputmode="c.key === 'weight' ? 'decimal' : 'numeric'" :label="c.label" :suffix="c.unit" :min="c.min" :max="c.max" :step="c.key === 'weight' ? 0.1 : 1" :error="fuera(profile[c.key], c.min, c.max)" />
          <FfSelector v-model="profile.gender" con-etiqueta :etiqueta="t.genderLabel" :opciones="[{ valor: 'male', texto: t.genderMale }, { valor: 'female', texto: t.genderFemale }]" />
        </div>
        <FfSelector v-model="profile.activity" con-etiqueta :etiqueta="t.activityLabel" :opciones="[{ valor: 'sedentary', texto: t.activitySedentary }, { valor: 'light', texto: t.activityLight }, { valor: 'moderate', texto: t.activityModerate }, { valor: 'active', texto: t.activityActive }, { valor: 'veryActive', texto: t.activityVeryActive }]" />
      </section>

      <section id="mbc-cuerpo" class="mp-panel mp-7">
        <header class="mp-cab"><div><h2>{{ t.imcResultTitle }}</h2><p>{{ t.imcResultDesc }}</p></div></header>
        <div class="ca-imc"><strong>{{ comp.imc }}</strong><span class="mp-etq" :class="tonoImc">{{ comp.imcCategory }}</span></div>
        <div class="ca-escala" aria-hidden="true"><i></i><i></i><i></i><i></i><b :style="{ left: `${imcMarker}%` }"></b></div>
        <ul class="mp-filas ca-pares">
          <li><span>{{ t.idealWeightLabel }}</span><b>{{ comp.idealWeightMin }} – {{ comp.idealWeightMax }} kg</b></li>
          <li v-for="s in statsComposicion" :key="s.label"><span>{{ s.label }}</span><b>{{ s.value }}<small v-if="s.sub">{{ s.sub }}</small></b></li>
        </ul>
        <p v-if="!statsComposicion.length" class="mp-sub">{{ tx('Agrega cuello y cintura para estimar tu grasa corporal.', 'Add neck and waist to estimate your body fat.') }}</p>
      </section>
    </div>

    <section id="mbc-medidas" class="mp-panel">
      <header class="mp-cab"><div><h2>{{ tx('Tus medidas', 'Your measurements') }}</h2><p>{{ tx('Son opcionales. Al guardar aparecen en tus estadísticas.', 'Optional. Once saved they show in your statistics.') }}</p></div></header>
      <div class="ca-medidas"><FfField v-for="m in camposMedidas" :key="m.k" v-model="measures[m.k]" type="number" inputmode="decimal" step="0.1" :label="m.l" :suffix="m.u" :min="m.min" :max="m.max" :placeholder="m.p" :error="fuera(measures[m.k], m.min, m.max)" /></div>
    </section>

    <div class="mp-fila">
      <section id="mbc-energia" class="mp-panel mp-7">
        <header class="mp-cab"><div><h2>{{ tx('Calorías y nutrientes', 'Calories and nutrients') }}</h2><p>{{ tx(`En reposo gastas ${metab.bmrMifflin} kcal al día`, `At rest you burn ${metab.bmrMifflin} kcal a day`) }}</p></div></header>
        <div class="ca-metas" role="radiogroup" :aria-label="t.calorieGoalsTitle"><button v-for="g in metas" :key="g.key" type="button" role="radio" :aria-checked="macroGoal === g.key" @click="macroGoal = g.key"><span>{{ g.label }}</span><strong>{{ g.kcal }}</strong><small>kcal</small></button></div>
        <ul class="ca-barras"><li v-for="m in barrasMacros" :key="m.label"><p><span>{{ m.label }}</span><b>{{ m.g }} g</b></p><div class="mp-medidor"><i :style="{ width: `${m.pct}%`, background: m.tone }"></i></div><small>{{ m.kcal }} kcal, {{ m.pct }}%</small></li></ul>
      </section>
      <section class="mp-panel mp-5">
        <header class="mp-cab"><div><h2>{{ t.waterIntakeLabel }}</h2><p>{{ tx('Tu meta es', 'Your goal is') }} {{ metab.water }} L</p></div></header>
        <div class="ca-agua"><strong>{{ habits.waterLiters || 0 }} L</strong><div class="mp-medidor"><i :style="{ width: `${aguaPct}%`, background: 'var(--ui-accent)' }"></i></div></div>
        <div class="mp-acciones"><FfButton variante="secundario" :disabled="!habits.waterLiters" @click="sumarAgua(-0.25)">−250 ml</FfButton><FfButton variante="secundario" @click="sumarAgua(0.25)">+250 ml</FfButton><FfButton variante="secundario" @click="sumarAgua(0.5)">+500 ml</FfButton></div>
        <FfField v-model="habits.mealsSummary" as="textarea" oracion :rows="2" :maxlength="140" :label="tx('¿Qué comiste hoy?', 'What did you eat today?')" :placeholder="tx('Pollo con arroz, avena y huevo', 'Chicken and rice, oats and eggs')" :hint="`${habits.mealsSummary.length} ${tx('de', 'of')} 140`" />
      </section>

      <section id="mbc-fuerza" class="mp-panel mp-6">
        <header class="mp-cab"><div><h2>{{ tx('Tu fuerza máxima', 'Your max strength') }}</h2><p>{{ tx('Lo más que podrías levantar una sola vez', 'The most you could lift once') }}</p></div></header>
        <FfField v-model="strength.exercise" oracion :maxlength="60" :label="t.exerciseLabel" :placeholder="tx('Press de banca', 'Bench press')" />
        <div class="ca-dos"><FfField v-model="strength.weight" type="number" inputmode="decimal" step="0.5" min="1" max="500" suffix="kg" :label="t.liftedWeightLabel" :error="fuera(strength.weight, 1, 500)" /><FfField v-model="strength.reps" type="number" inputmode="numeric" min="1" max="15" :label="t.repsLabel" :hint="tx('De 1 a 15', '1 to 15')" :error="fuera(strength.reps, 1, 15)" /></div>
        <template v-if="strengthResults.oneRM">
          <div class="ca-imc"><strong>{{ strengthResults.oneRM }} kg</strong><span class="mp-sub">{{ strengthResults.relativeStrength }} {{ tx('veces tu peso', 'times your weight') }}</span></div>
          <div class="ca-tabla"><h3>{{ tx('Con cuánto trabajar', 'What to train with') }}</h3><ul><li v-for="f in percentTable" :key="f.pct"><b>{{ f.weight }} kg</b><span>{{ f.reps }} {{ tx(f.reps === 1 ? 'repetición' : 'repeticiones', 'reps') }}</span></li></ul></div>
        </template>
        <p v-else class="mp-vacio">{{ tx('Escribe el peso y las repeticiones que hiciste.', 'Enter the weight and reps you did.') }}</p>
      </section>

      <section id="mbc-corazon" class="mp-panel mp-6">
        <header class="mp-cab"><div><h2>{{ t.hrZonesTitle }}</h2><p>{{ t.maxHrLabel }}: {{ cardio.maxHR }} {{ tx('latidos por minuto', 'beats per minute') }}</p></div></header>
        <FfField v-model="profile.restingHR" type="number" inputmode="numeric" min="30" max="120" :label="tx('Latidos por minuto en reposo', 'Resting heart rate')" :placeholder="t.optionalPlaceholder" :hint="cardio.usaKarvonen ? '' : tx('Agrégalo para un cálculo más preciso.', 'Add it for a more precise result.')" :error="fuera(profile.restingHR, 30, 120)" />
        <ul class="ca-zonas"><li v-for="(z, i) in cardio.zones" :key="z.key" :style="{ '--k': z.color }"><b>{{ i + 1 }}</b><div><strong>{{ z.name }}</strong><small>{{ z.pctMin }} {{ tx('a', 'to') }} {{ z.pctMax }}% {{ tx('de esfuerzo', 'effort') }}</small></div><span>{{ z.bpmMin }} – {{ z.bpmMax }}</span></li></ul>
      </section>
    </div>

    <section id="mbc-historial" class="mp-panel">
      <header class="mp-cab"><div><h2>{{ tx('Tus registros', 'Your records') }}</h2><p v-if="history.length">{{ history.length }} {{ t.recordsLabel }}</p></div><FfButton variante="secundario" :disabled="cargando" :cargando="guardando" @click="saveRecord">{{ guardado ? t.savedBtn : t.saveRecordBtn }}</FfButton></header>
      <div v-if="cargando" class="mp-hueso" role="status"></div>
      <div v-else-if="!history.length" class="mp-vacio"><strong>{{ t.emptyHistoryTitle }}</strong><span>{{ t.emptyHistoryDesc }}</span></div>
      <template v-else>
        <GraficaProgreso v-if="puntosPeso.length > 1" :datos="puntosPeso" unidad=" kg" :descripcion="t.weightTrendTitle" />
        <ul class="mp-filas">
          <li v-for="e in historialConDelta.slice(0, verTodos ? undefined : 5)" :key="e.id" class="ca-registro">
            <div class="ca-cuando"><strong>{{ e.weight ? `${e.weight} kg` : '—' }}</strong><small>{{ formatFullDate(e.date) }}</small></div>
            <div class="ca-que"><p>{{ detalleRegistro(e) }}</p><p v-if="e.mealsSummary">{{ e.mealsSummary }}</p><span v-if="e.pending" class="mp-etq aviso">{{ t.pendingTag }}</span></div>
            <span v-if="e.delta" class="ca-delta">{{ e.delta > 0 ? '+' : '−' }}{{ Math.abs(e.delta) }} kg</span>
            <FfButton v-if="porBorrar === e.id" variante="peligro" @click="pedirBorrado(e)">{{ t.confirmDelete }}</FfButton>
            <button v-else type="button" class="mp-redondo" :aria-label="`${t.deleteRecordBtn}: ${formatFullDate(e.date)}`" :disabled="eliminandoId === e.id" @click="pedirBorrado(e)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg></button>
          </li>
        </ul>
        <button v-if="history.length > 5" type="button" class="mp-enlace ca-mas" @click="verTodos = !verTodos">{{ verTodos ? tx('Ver menos', 'Show less') : tx(`Ver los ${history.length}`, `Show all ${history.length}`) }}</button>
      </template>
    </section>
    <p class="mp-sub">{{ t.disclaimer }}</p>
  </div>
</template>

<style scoped>
.mp section { scroll-margin-top: 92px; }
.ca-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 14px; }
.ca-medidas { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 14px; }
.ca-imc { display: flex; flex-wrap: wrap; align-items: baseline; gap: 14px; }
.ca-imc strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 3rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.ca-imc .mp-etq { font-size: 0.95rem; }
.ca-escala { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding-block: 6px; }
.ca-escala i { height: 10px; border-radius: 9px; background: var(--ui-accent); }
.ca-escala i:nth-child(2) { background: var(--ui-success); } .ca-escala i:nth-child(3) { background: var(--ui-warning); } .ca-escala i:nth-child(4) { background: var(--ui-danger); }
.ca-escala b { position: absolute; top: 0; width: 8px; height: 22px; border: 2px solid var(--ui-surface); border-radius: 9px; background: var(--ui-title); transform: translateX(-50%); }
.ca-pares > li { justify-content: space-between; }
.ca-pares b { color: var(--ui-title); font-weight: 600; text-align: right; }
.ca-pares small { display: block; color: var(--ui-muted); font-size: 0.87rem; font-weight: 400; }
.ca-metas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.ca-metas button { min-width: 0; min-height: 92px; display: grid; justify-items: center; align-content: center; padding: 10px 6px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: none; color: var(--ui-text); font: inherit; cursor: pointer; }
.ca-metas strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.6rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.ca-metas small { color: var(--ui-muted); font-size: 0.86rem; }
.ca-metas [aria-checked='true'] { border-color: var(--ui-primary); background: color-mix(in srgb, var(--ui-primary) 17%, transparent); }
.ca-barras { display: grid; gap: 16px; margin: 0; padding: 0; list-style: none; }
.ca-barras p { display: flex; justify-content: space-between; margin: 0 0 6px; }
.ca-barras b { color: var(--ui-title); }
.ca-barras small { display: block; margin-top: 4px; color: var(--ui-muted); font-size: 0.88rem; }
.ca-agua { display: grid; gap: 10px; }
.ca-agua strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 2.2rem; font-weight: 600; line-height: 1; }
.ca-tabla h3 { margin: 0 0 10px; color: var(--ui-title); font-family: var(--ff-font-body); font-size: 1rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.ca-tabla ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.ca-tabla li { display: grid; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.ca-tabla b { color: var(--ui-title); font-variant-numeric: tabular-nums; }
.ca-tabla span { color: var(--ui-muted); font-size: 0.86rem; }
.ca-zonas { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.ca-zonas li { display: flex; align-items: center; gap: 14px; padding: 11px 14px; border-radius: 12px; background: color-mix(in srgb, var(--k) 14%, transparent); }
.ca-zonas li > b { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--k) 32%, transparent); color: var(--ui-title); }
.ca-zonas div { flex: 1; min-width: 0; }
.ca-zonas strong { display: block; color: var(--ui-title); font-weight: 600; }
.ca-zonas small { color: var(--ui-text); font-size: 0.87rem; }
.ca-zonas span { color: var(--ui-title); font-weight: 600; font-variant-numeric: tabular-nums; }
.ca-cuando { flex: 0 0 120px; }
.ca-cuando strong { display: block; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.2rem; font-weight: 600; }
.ca-cuando small { color: var(--ui-muted); font-size: 0.87rem; }
.ca-que { flex: 1; min-width: 0; font-size: 0.93rem; line-height: 1.5; }
.ca-que p { margin: 0; overflow-wrap: anywhere; }
.ca-delta { flex: none; color: var(--ui-title); font-weight: 600; font-variant-numeric: tabular-nums; }
.ca-mas { align-self: flex-start; }
@media (max-width: 760px) {
  .ca-tres { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 10px; }
  .ca-tres > .ff-sel { grid-column: 1 / -1; }
  #mbc-tabs { flex-wrap: nowrap; overflow-x: auto; margin-inline: -14px; padding-inline: 14px; scrollbar-width: none; }
  #mbc-tabs .mp-chip { flex: none; }
  .ca-registro { flex-wrap: wrap; gap: 8px 12px; }
  .ca-cuando { flex: 1; }
  .ca-que { order: 9; flex: 1 1 100%; }
}
</style>
