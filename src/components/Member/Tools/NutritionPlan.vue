<script setup>
import { ahoraLocal } from '@/utils/region';
import { traducir } from '@/i18n/traducir';
import { reactive, ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useLang } from '../useLang.js';
import '../miembro.css';
import FfEncabezado from '@/components/ui/FfEncabezado.vue';
import FfResumen from '@/components/ui/FfResumen.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import NotificationSystem from '../../Modals/NotificationSystem.vue';
import { solicitudMiembro } from '../memberSesion.js';
import MealLog from './MealLog.vue';

const { lang } = useLang();
const toastRef = ref(null);
const notify = (message, type = 'success', duration = 4000) => toastRef.value?.notify(message, type, duration);

const traducciones = {
  es: {
    years: 'años', caloriesLabel: 'Calorías diarias', goalWater: 'Meta de agua', portion: 'porción',
    localToast: 'No se pudo guardar. Intenta de nuevo.',
    savedBtn: 'Guardado', macrosTitle: 'Macronutrientes', tabShort: ['Macros', 'Semana', 'Timing', 'Compras', 'Suplem.'],
    ageLabel: 'Edad', genderLabel: 'Género', genderMale: 'Masculino', genderFemale: 'Femenino',
    weightLabel: 'Peso', heightLabel: 'Altura', activityLabel: 'Actividad',
    activitySedentary: 'Sedentario', activityLight: 'Ligero', activityModerate: 'Moderado',
    activityActive: 'Activo', activityVeryActive: 'Muy activo',
    mealsPerDayLabel: 'Comidas al día', mealsShort: 'comidas',
    waterIntakeLabel: 'Agua tomada hoy',
    mealsSummaryLabel: 'Comidas del día',
    mealsPlaceholder: 'Ej. Pollo con arroz, avena y huevo',
    goalLabel: 'Objetivo',
    goalLose: 'Perder grasa', goalMaintain: 'Mantener peso', goalGain: 'Ganar músculo',
    dietStyleLabel: 'Estilo de alimentación',
    dietBalanced: 'Balanceado', dietHighProtein: 'Alto en proteína', dietLowCarb: 'Bajo en carbohidratos',
    dietKeto: 'Cetogénica', dietMediterranean: 'Mediterránea',
    tabMacros: 'Calorías y Macros', tabWeekplan: 'Plan Semanal', tabTiming: 'Timing Nutricional',
    tabShopping: 'Lista de Compras', tabSupplements: 'Suplementación',
    dayShort: 'día',
    proteinLabel: 'Proteína', carbsLabel: 'Carbohidratos', fatLabel: 'Grasas',
    bmrLabel: 'Metabolismo Basal', tdeeLabel: 'Gasto Calórico (TDEE)', waterLabel: 'Hidratación', fiberLabel: 'Fibra sugerida',
    mealDistTitle: 'Distribución de comidas',
    savePlanBtn: 'Guardar plan',
    savingBtn: 'Guardando…',
    savedToast: 'Plan guardado.',
    meals: { breakfast: 'Desayuno', lunch: 'Comida', dinner: 'Cena', snack: 'Colación', snack2: 'Colación 2' },
    daysShort: { mon: 'Lun', tue: 'Mar', wed: 'Mié', thu: 'Jue', fri: 'Vie', sat: 'Sáb', sun: 'Dom' },
    days: { mon: 'Lunes', tue: 'Martes', wed: 'Miércoles', thu: 'Jueves', fri: 'Viernes', sat: 'Sábado', sun: 'Domingo' },
    preWorkoutTitle: 'Antes de entrenar (1-2 h)',
    preWorkoutDesc: 'Prioriza carbohidratos de fácil digestión y algo de proteína magra para tener energía disponible sin sentirte pesado. Ej: avena con fruta o pan con pavo.',
    postWorkoutTitle: 'Después de entrenar (30-60 min)',
    postWorkoutDesc: 'Combina proteína de rápida absorción con carbohidratos para reponer glucógeno e iniciar la recuperación muscular. Ej: batido de proteína con plátano.',
    nightTitle: 'Antes de dormir',
    nightDesc: 'Una fuente de proteína de digestión lenta (como yogur griego o caseína) puede apoyar la recuperación muscular durante la noche.',
    hydrationTitle: 'Hidratación',
    hydrationDesc: (l) => `Distribuye tus ${l} L diarios a lo largo del día; aumenta la ingesta en días de entrenamiento intenso o clima caluroso.`,
    shoppingSummary: (c, tot) => `${c} de ${tot} artículos marcados`,
    clearChecksBtn: 'Limpiar selección',
    groceryCategories: { protein: 'Proteínas', carbs: 'Carbohidratos', fat: 'Grasas saludables', veggie: 'Vegetales y fruta', other: 'Otros' },
    disclaimer: 'Este plan es una estimación general basada en fórmulas estándar y no sustituye la asesoría de un nutriólogo certificado.',
    supplementDisclaimer: 'La suplementación es un complemento, no un sustituto de una dieta balanceada. Consulta a un profesional de la salud antes de iniciar cualquier suplemento.',
    evidenceHigh: 'Evidencia sólida', evidenceMod: 'Evidencia moderada',
    supplements: [
      { name: 'Creatina monohidratada', evidenceKey: 'high', desc: 'Mejora el rendimiento en esfuerzos de alta intensidad y apoya la ganancia de fuerza y masa muscular.', dose: '3-5 g al día, cualquier momento' },
      { name: 'Proteína en polvo (whey/vegetal)', evidenceKey: 'high', desc: 'Práctica para alcanzar tu meta diaria de proteína, especialmente post-entreno.', dose: '20-40 g según déficit de proteína del día' },
      { name: 'Cafeína', evidenceKey: 'high', desc: 'Mejora el estado de alerta y el rendimiento en entrenamientos de fuerza y resistencia.', dose: '100-300 mg, 30-60 min antes de entrenar' },
      { name: 'Multivitamínico', evidenceKey: 'mod', desc: 'Cobertura general de micronutrientes si tu dieta tiene variedad limitada.', dose: '1 dosis diaria con alimento' },
      { name: 'Omega-3 (aceite de pescado)', evidenceKey: 'mod', desc: 'Apoyo antiinflamatorio general y salud cardiovascular.', dose: '1-2 g de EPA+DHA al día' },
      { name: 'Vitamina D', evidenceKey: 'mod', desc: 'Relevante si tienes poca exposición solar; apoya función ósea e inmune.', dose: '1000-2000 UI al día' }
    ]
  },
  en: {
    years: 'yrs', caloriesLabel: 'Daily calories', goalWater: 'Water goal', portion: 'serving',
    localToast: 'Could not save to server. Check the error and try again.',
    savedBtn: 'Saved', macrosTitle: 'Macronutrients', tabShort: ['Macros', 'Week', 'Timing', 'Shop', 'Supps'],
    ageLabel: 'Age', genderLabel: 'Gender', genderMale: 'Male', genderFemale: 'Female',
    weightLabel: 'Weight', heightLabel: 'Height', activityLabel: 'Activity',
    activitySedentary: 'Sedentary', activityLight: 'Light', activityModerate: 'Moderate',
    activityActive: 'Active', activityVeryActive: 'Very active',
    mealsPerDayLabel: 'Meals per day', mealsShort: 'meals',
    waterIntakeLabel: 'Water intake today',
    mealsSummaryLabel: 'Meals today',
    mealsPlaceholder: 'E.g. Chicken & rice, oats, eggs',
    goalLabel: 'Goal',
    goalLose: 'Lose fat', goalMaintain: 'Maintain weight', goalGain: 'Gain muscle',
    dietStyleLabel: 'Eating style',
    dietBalanced: 'Balanced', dietHighProtein: 'High protein', dietLowCarb: 'Low carb',
    dietKeto: 'Ketogenic', dietMediterranean: 'Mediterranean',
    tabMacros: 'Calories & Macros', tabWeekplan: 'Weekly Plan', tabTiming: 'Nutrient Timing',
    tabShopping: 'Shopping List', tabSupplements: 'Supplements',
    dayShort: 'day',
    proteinLabel: 'Protein', carbsLabel: 'Carbs', fatLabel: 'Fat',
    bmrLabel: 'Basal Metabolic Rate', tdeeLabel: 'Total Energy Expenditure', waterLabel: 'Hydration', fiberLabel: 'Suggested fiber',
    mealDistTitle: 'Meal distribution',
    savePlanBtn: 'Save plan',
    savingBtn: 'Saving…',
    savedToast: 'Plan saved.',
    meals: { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', snack2: 'Snack 2' },
    daysShort: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' },
    days: { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' },
    preWorkoutTitle: 'Before training (1-2 h)',
    preWorkoutDesc: 'Prioritize easily digestible carbs plus some lean protein for available energy without feeling heavy. E.g: oats with fruit or bread with turkey.',
    postWorkoutTitle: 'After training (30-60 min)',
    postWorkoutDesc: 'Combine fast-absorbing protein with carbs to replenish glycogen and kickstart muscle recovery. E.g: protein shake with banana.',
    nightTitle: 'Before sleep',
    nightDesc: 'A slow-digesting protein source (like Greek yogurt or casein) can support muscle recovery overnight.',
    hydrationTitle: 'Hydration',
    hydrationDesc: (l) => `Spread your ${l} L daily target throughout the day; increase intake on intense training days or in hot weather.`,
    shoppingSummary: (c, tot) => `${c} of ${tot} items checked`,
    clearChecksBtn: 'Clear selection',
    groceryCategories: { protein: 'Protein', carbs: 'Carbs', fat: 'Healthy fats', veggie: 'Veggies & fruit', other: 'Other' },
    disclaimer: 'This plan is a general estimate based on standard formulas and does not replace advice from a certified nutritionist.',
    supplementDisclaimer: 'Supplementation complements, not replaces, a balanced diet. Consult a healthcare professional before starting any supplement.',
    evidenceHigh: 'Strong evidence', evidenceMod: 'Moderate evidence',
    supplements: [
      { name: 'Creatine monohydrate', evidenceKey: 'high', desc: 'Improves high-intensity performance and supports strength and muscle mass gains.', dose: '3-5 g daily, any time' },
      { name: 'Protein powder (whey/plant)', evidenceKey: 'high', desc: 'Convenient way to hit your daily protein target, especially post-workout.', dose: '20-40 g based on daily protein gap' },
      { name: 'Caffeine', evidenceKey: 'high', desc: 'Improves alertness and performance in strength and endurance training.', dose: '100-300 mg, 30-60 min before training' },
      { name: 'Multivitamin', evidenceKey: 'mod', desc: 'General micronutrient coverage if your diet has limited variety.', dose: '1 daily dose with food' },
      { name: 'Omega-3 (fish oil)', evidenceKey: 'mod', desc: 'General anti-inflammatory support and cardiovascular health.', dose: '1-2 g of EPA+DHA daily' },
      { name: 'Vitamin D', evidenceKey: 'mod', desc: 'Relevant if you get little sun exposure; supports bone and immune function.', dose: '1000-2000 IU daily' }
    ]
  }
};

const t = computed(() => traducciones[lang.value] || traducciones.es);

const tx = (es, en) => (lang.value === 'en' ? traducir(es, en) : es);
const fuera = (v, min, max) => (v !== '' && v != null && (Number(v) < min || Number(v) > max) ? tx(`Entre ${min} y ${max}`, `Between ${min} and ${max}`) : '');
const secciones = computed(() => [['mnp-macros', tx('Tu día', 'Your day')], ['mnp-semana', tx('Tu semana', 'Your week')], ['mnp-bitacora', tx('Lo que comes', 'What you eat')], ['mnp-compras', tx('Compras', 'Shopping')], ['mnp-consejos', tx('Consejos', 'Tips')]]);
const irA = (id) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

const goalOptions = computed(() => [
  { value: 'lose', label: t.value.goalLose },
  { value: 'maintain', label: t.value.goalMaintain },
  { value: 'gain', label: t.value.goalGain }
]);
const dietOptions = computed(() => [
  { value: 'balanced', label: t.value.dietBalanced },
  { value: 'highProtein', label: t.value.dietHighProtein },
  { value: 'lowCarb', label: t.value.dietLowCarb },
  { value: 'keto', label: t.value.dietKeto },
  { value: 'mediterranean', label: t.value.dietMediterranean }
]);

const preferencias = computed(() => [
  { clave: 'goal', titulo: t.value.goalLabel, opciones: goalOptions.value },
  { clave: 'dietStyle', titulo: tx('Forma de comer', 'Eating style'), opciones: dietOptions.value },
  { clave: 'mealsPerDay', titulo: t.value.mealsPerDayLabel, opciones: [3, 4, 5].map((n) => ({ value: n, label: String(n) })) },
]);

const clienteId = ref('default');
const form = reactive({
  age: 22, gender: 'male', weight: 75, height: 175, activity: 'moderate', goal: 'maintain',
  dietStyle: 'balanced', mealsPerDay: 4, waterLiters: null, mealsSummary: ''
});
const listo = ref(false);
const guardando = ref(false);
const guardado = ref(false);
const semilla = ref(0);
const activeDayIdx = ref((ahoraLocal().getDay() + 6) % 7); // se abre en hoy
const checkedItems = ref({});

const campos = computed(() => {
  const es = t.value;
  return [
    { key: 'age', label: es.ageLabel, unit: es.years, min: 10, max: 100, step: 1, def: 22 },
    { key: 'weight', label: es.weightLabel, unit: 'kg', min: 30, max: 250, step: 0.5, def: 75 },
    { key: 'height', label: es.heightLabel, unit: 'cm', min: 100, max: 230, step: 1, def: 175 }
  ];
});
const limitar = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : def;
};
const sumarAgua = (l) => {
  form.waterLiters = Math.min(12, Math.max(0, Math.round(((Number(form.waterLiters) || 0) + l) * 100) / 100));
};

const calcularEdadDesdeNacimiento = (fechaNac) => {
  if (!fechaNac) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fechaNac).trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || !mo || !d) return null;
  const hoy = ahoraLocal();
  let edad = hoy.getFullYear() - y;
  const mesActual = hoy.getMonth() + 1;
  const diaActual = hoy.getDate();
  if (mesActual < mo || (mesActual === mo && diaActual < d)) edad--;
  return edad >= 10 && edad <= 100 ? edad : null;
};

const activityFactors = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, veryActive: 1.9 };
const goalAdjustments = { lose: -0.2, maintain: 0, gain: 0.12 };
const macroSplits = {
  balanced: { protein: 0.3, carbs: 0.4, fat: 0.3 },
  highProtein: { protein: 0.4, carbs: 0.35, fat: 0.25 },
  lowCarb: { protein: 0.35, carbs: 0.2, fat: 0.45 },
  keto: { protein: 0.25, carbs: 0.05, fat: 0.7 },
  mediterranean: { protein: 0.25, carbs: 0.45, fat: 0.3 }
};

const results = computed(() => {
  const age = limitar(form.age, 10, 100, 22);
  const gender = form.gender;
  const weight = limitar(form.weight, 30, 250, 75);
  const height = limitar(form.height, 100, 230, 175);
  const activity = form.activity;
  const goal = form.goal;
  const dietStyle = form.dietStyle;

  let bmr = 10 * weight + 6.25 * height - 5 * age;
  bmr += gender === 'male' ? 5 : -161;

  const tdee = bmr * (activityFactors[activity] || 1.2);
  const adjusted = Math.round(tdee * (1 + (goalAdjustments[goal] || 0)));
  const split = macroSplits[dietStyle] || macroSplits.balanced;

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calories: adjusted,
    proteinPct: Math.round(split.protein * 100),
    carbsPct: Math.round(split.carbs * 100),
    fatPct: Math.round(split.fat * 100),
    proteinG: Math.round((adjusted * split.protein) / 4),
    carbsG: Math.round((adjusted * split.carbs) / 4),
    fatG: Math.round((adjusted * split.fat) / 9),
    fiberG: Math.round((adjusted / 1000) * 14),
    water: Math.round(((weight * 35 * (activity === 'active' || activity === 'veryActive' ? 1.1 : 1)) / 1000) * 10) / 10
  };
});

const mealDistribution = computed(() => {
  const cal = results.value.calories || 0;
  const layouts = {
    3: [{ key: 'breakfast', pct: 30 }, { key: 'lunch', pct: 40 }, { key: 'dinner', pct: 30 }],
    4: [{ key: 'breakfast', pct: 25 }, { key: 'lunch', pct: 35 }, { key: 'dinner', pct: 30 }, { key: 'snack', pct: 10 }],
    5: [{ key: 'breakfast', pct: 22 }, { key: 'snack', pct: 10 }, { key: 'lunch', pct: 30 }, { key: 'snack2', pct: 8 }, { key: 'dinner', pct: 30 }]
  };
  const dist = layouts[form.mealsPerDay] || layouts[4];
  return dist.map((m) => ({ key: m.key, label: t.value.meals[m.key], pct: m.pct, kcal: Math.round((cal * m.pct) / 100) }));
});

const mealLibrary = {
  breakfast: [
    { name: (l) => (l === 'es' ? 'Avena con claras y fruta' : 'Oats with egg whites and fruit'), kcal: 380, diets: ['balanced', 'highProtein', 'lowCarb', 'mediterranean'], ingredients: [{ n: { es: 'Avena', en: 'Oats' }, c: 'carbs' }, { n: { es: 'Claras de huevo', en: 'Egg whites' }, c: 'protein' }, { n: { es: 'Plátano', en: 'Banana' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Omelette de 3 huevos con espinaca' : '3-egg omelette with spinach'), kcal: 350, diets: ['balanced', 'highProtein', 'lowCarb', 'keto', 'mediterranean'], ingredients: [{ n: { es: 'Huevos', en: 'Eggs' }, c: 'protein' }, { n: { es: 'Espinaca', en: 'Spinach' }, c: 'veggie' }, { n: { es: 'Aceite de oliva', en: 'Olive oil' }, c: 'fat' }] },
    { name: (l) => (l === 'es' ? 'Yogur griego con nueces y miel' : 'Greek yogurt with walnuts and honey'), kcal: 320, diets: ['balanced', 'highProtein', 'mediterranean'], ingredients: [{ n: { es: 'Yogur griego', en: 'Greek yogurt' }, c: 'protein' }, { n: { es: 'Nueces', en: 'Walnuts' }, c: 'fat' }, { n: { es: 'Miel', en: 'Honey' }, c: 'carbs' }] },
    { name: (l) => (l === 'es' ? 'Batido de proteína con avena y mantequilla de maní' : 'Protein shake with oats and peanut butter'), kcal: 420, diets: ['balanced', 'highProtein'], ingredients: [{ n: { es: 'Proteína en polvo', en: 'Protein powder' }, c: 'protein' }, { n: { es: 'Avena', en: 'Oats' }, c: 'carbs' }, { n: { es: 'Mantequilla de maní', en: 'Peanut butter' }, c: 'fat' }] },
    { name: (l) => (l === 'es' ? 'Aguacate con huevo y tortilla de maíz' : 'Avocado with egg and corn tortilla'), kcal: 400, diets: ['balanced', 'lowCarb', 'mediterranean'], ingredients: [{ n: { es: 'Aguacate', en: 'Avocado' }, c: 'fat' }, { n: { es: 'Huevo', en: 'Egg' }, c: 'protein' }, { n: { es: 'Tortilla de maíz', en: 'Corn tortilla' }, c: 'carbs' }] },
    { name: (l) => (l === 'es' ? 'Huevos revueltos con queso y aguacate (keto)' : 'Scrambled eggs with cheese and avocado (keto)'), kcal: 450, diets: ['keto', 'lowCarb'], ingredients: [{ n: { es: 'Huevos', en: 'Eggs' }, c: 'protein' }, { n: { es: 'Queso', en: 'Cheese' }, c: 'fat' }, { n: { es: 'Aguacate', en: 'Avocado' }, c: 'fat' }] }
  ],
  lunch: [
    { name: (l) => (l === 'es' ? 'Pechuga de pollo con arroz y brócoli' : 'Chicken breast with rice and broccoli'), kcal: 620, diets: ['balanced', 'highProtein', 'mediterranean'], ingredients: [{ n: { es: 'Pechuga de pollo', en: 'Chicken breast' }, c: 'protein' }, { n: { es: 'Arroz integral', en: 'Brown rice' }, c: 'carbs' }, { n: { es: 'Brócoli', en: 'Broccoli' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Salmón al horno con camote y espárragos' : 'Baked salmon with sweet potato and asparagus'), kcal: 650, diets: ['balanced', 'highProtein', 'mediterranean'], ingredients: [{ n: { es: 'Salmón', en: 'Salmon' }, c: 'protein' }, { n: { es: 'Camote', en: 'Sweet potato' }, c: 'carbs' }, { n: { es: 'Espárragos', en: 'Asparagus' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Bowl de res magra con quinoa y vegetales' : 'Lean beef bowl with quinoa and veggies'), kcal: 600, diets: ['balanced', 'highProtein'], ingredients: [{ n: { es: 'Res magra', en: 'Lean beef' }, c: 'protein' }, { n: { es: 'Quinoa', en: 'Quinoa' }, c: 'carbs' }, { n: { es: 'Pimiento', en: 'Bell pepper' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Ensalada mediterránea con pollo y aceite de oliva' : 'Mediterranean salad with chicken and olive oil'), kcal: 550, diets: ['balanced', 'lowCarb', 'mediterranean'], ingredients: [{ n: { es: 'Pollo', en: 'Chicken' }, c: 'protein' }, { n: { es: 'Aceite de oliva', en: 'Olive oil' }, c: 'fat' }, { n: { es: 'Jitomate', en: 'Tomato' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Atún con aguacate y ensalada verde' : 'Tuna with avocado and green salad'), kcal: 480, diets: ['balanced', 'lowCarb', 'keto', 'mediterranean'], ingredients: [{ n: { es: 'Atún', en: 'Tuna' }, c: 'protein' }, { n: { es: 'Aguacate', en: 'Avocado' }, c: 'fat' }, { n: { es: 'Lechuga', en: 'Lettuce' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Muslo de pollo con mantequilla y ejotes (keto)' : 'Chicken thigh with butter and green beans (keto)'), kcal: 580, diets: ['keto', 'lowCarb'], ingredients: [{ n: { es: 'Muslo de pollo', en: 'Chicken thigh' }, c: 'protein' }, { n: { es: 'Mantequilla', en: 'Butter' }, c: 'fat' }, { n: { es: 'Ejotes', en: 'Green beans' }, c: 'veggie' }] }
  ],
  dinner: [
    { name: (l) => (l === 'es' ? 'Pescado blanco con verduras al vapor' : 'White fish with steamed vegetables'), kcal: 420, diets: ['balanced', 'lowCarb', 'mediterranean'], ingredients: [{ n: { es: 'Pescado blanco', en: 'White fish' }, c: 'protein' }, { n: { es: 'Calabacita', en: 'Zucchini' }, c: 'veggie' }, { n: { es: 'Zanahoria', en: 'Carrot' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Pechuga de pavo con puré de coliflor' : 'Turkey breast with cauliflower mash'), kcal: 400, diets: ['balanced', 'lowCarb', 'keto', 'highProtein'], ingredients: [{ n: { es: 'Pechuga de pavo', en: 'Turkey breast' }, c: 'protein' }, { n: { es: 'Coliflor', en: 'Cauliflower' }, c: 'veggie' }, { n: { es: 'Aceite de oliva', en: 'Olive oil' }, c: 'fat' }] },
    { name: (l) => (l === 'es' ? 'Tofu salteado con vegetales y arroz' : 'Sauteed tofu with vegetables and rice'), kcal: 450, diets: ['balanced', 'mediterranean'], ingredients: [{ n: { es: 'Tofu', en: 'Tofu' }, c: 'protein' }, { n: { es: 'Arroz integral', en: 'Brown rice' }, c: 'carbs' }, { n: { es: 'Pimiento', en: 'Bell pepper' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Sopa de lentejas con verduras' : 'Lentil soup with vegetables'), kcal: 380, diets: ['balanced', 'mediterranean'], ingredients: [{ n: { es: 'Lentejas', en: 'Lentils' }, c: 'protein' }, { n: { es: 'Apio', en: 'Celery' }, c: 'veggie' }, { n: { es: 'Zanahoria', en: 'Carrot' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Salmón con ensalada de aguacate (keto)' : 'Salmon with avocado salad (keto)'), kcal: 520, diets: ['keto', 'lowCarb'], ingredients: [{ n: { es: 'Salmón', en: 'Salmon' }, c: 'protein' }, { n: { es: 'Aguacate', en: 'Avocado' }, c: 'fat' }, { n: { es: 'Espinaca', en: 'Spinach' }, c: 'veggie' }] },
    { name: (l) => (l === 'es' ? 'Camarones al ajillo con espárragos' : 'Garlic shrimp with asparagus'), kcal: 410, diets: ['balanced', 'lowCarb', 'keto', 'mediterranean'], ingredients: [{ n: { es: 'Camarones', en: 'Shrimp' }, c: 'protein' }, { n: { es: 'Ajo', en: 'Garlic' }, c: 'other' }, { n: { es: 'Espárragos', en: 'Asparagus' }, c: 'veggie' }] }
  ],
  snack: [
    { name: (l) => (l === 'es' ? 'Yogur griego con almendras' : 'Greek yogurt with almonds'), kcal: 220, diets: ['balanced', 'highProtein', 'lowCarb', 'mediterranean'], ingredients: [{ n: { es: 'Yogur griego', en: 'Greek yogurt' }, c: 'protein' }, { n: { es: 'Almendras', en: 'Almonds' }, c: 'fat' }] },
    { name: (l) => (l === 'es' ? 'Fruta con mantequilla de maní' : 'Fruit with peanut butter'), kcal: 250, diets: ['balanced', 'mediterranean'], ingredients: [{ n: { es: 'Manzana', en: 'Apple' }, c: 'veggie' }, { n: { es: 'Mantequilla de maní', en: 'Peanut butter' }, c: 'fat' }] },
    { name: (l) => (l === 'es' ? 'Batido de proteína' : 'Protein shake'), kcal: 180, diets: ['balanced', 'highProtein', 'lowCarb'], ingredients: [{ n: { es: 'Proteína en polvo', en: 'Protein powder' }, c: 'protein' }] },
    { name: (l) => (l === 'es' ? 'Palitos de apio con queso crema (keto)' : 'Celery sticks with cream cheese (keto)'), kcal: 190, diets: ['keto', 'lowCarb'], ingredients: [{ n: { es: 'Apio', en: 'Celery' }, c: 'veggie' }, { n: { es: 'Queso crema', en: 'Cream cheese' }, c: 'fat' }] },
    { name: (l) => (l === 'es' ? 'Nueces mixtas' : 'Mixed nuts'), kcal: 200, diets: ['balanced', 'keto', 'lowCarb', 'mediterranean'], ingredients: [{ n: { es: 'Nueces', en: 'Walnuts' }, c: 'fat' }, { n: { es: 'Almendras', en: 'Almonds' }, c: 'fat' }] }
  ]
};
mealLibrary.snack2 = mealLibrary.snack;

const aguaPct = computed(() => Math.min(((Number(form.waterLiters) || 0) / results.value.water) * 100, 100));
const barras = computed(() => {
  const r = results.value;
  return [
    { label: t.value.proteinLabel, g: r.proteinG, pct: r.proteinPct, tone: 'var(--ui-primary)' },
    { label: t.value.carbsLabel, g: r.carbsG, pct: r.carbsPct, tone: 'var(--ui-warning)' },
    { label: t.value.fatLabel, g: r.fatG, pct: r.fatPct, tone: 'var(--ui-success)' }
  ];
});
const timing = computed(() => [
  { title: t.value.preWorkoutTitle, desc: t.value.preWorkoutDesc },
  { title: t.value.postWorkoutTitle, desc: t.value.postWorkoutDesc },
  { title: t.value.nightTitle, desc: t.value.nightDesc },
  { title: t.value.hydrationTitle, desc: t.value.hydrationDesc(results.value.water) }
]);

const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const pickForDiet = (pool, diet) => {
  const propias = pool.filter((m) => m.diets.includes(diet));
  return propias.length >= 2 ? propias : pool.filter((m) => m.diets.includes('balanced'));
};

const weekPlan = computed(() =>
  dayKeys.map((dayKey, dayIdx) => {
    const meals = mealDistribution.value.map((slot) => {
      const pool = pickForDiet(mealLibrary[slot.key], form.dietStyle);
      const meal = pool[(dayIdx + semilla.value) % pool.length];
      return {
        slotKey: slot.key,
        name: meal.name(lang.value),
        kcal: slot.kcal,
        portion: (slot.kcal / meal.kcal).toFixed(1),
        ingredients: meal.ingredients
      };
    });
    return { dayKey, meals, totalKcal: meals.reduce((s, m) => s + m.kcal, 0) };
  })
);
const dia = computed(() => weekPlan.value[activeDayIdx.value] || weekPlan.value[0]);
const regenerar = () => {
  semilla.value += 1 + Math.floor(Math.random() * 11);
  checkedItems.value = {};
};

const CATEGORIAS = ['protein', 'carbs', 'fat', 'veggie', 'other'];
const groceryGroups = computed(() => {
  const vistos = new Map();
  weekPlan.value.forEach((d) => d.meals.forEach((m) => m.ingredients.forEach((ing) => {
    vistos.set(ing.n.es, { id: ing.n.es, name: ing.n[lang.value] || ing.n.es, cat: ing.c });
  })));
  return CATEGORIAS
    .map((category) => ({
      category,
      label: t.value.groceryCategories[category],
      items: [...vistos.values()].filter((i) => i.cat === category).sort((a, b) => a.name.localeCompare(b.name))
    }))
    .filter((g) => g.items.length);
});
const totalItems = computed(() => groceryGroups.value.reduce((s, g) => s + g.items.length, 0));
const checkedCount = computed(() =>
  groceryGroups.value.reduce((s, g) => s + g.items.filter((i) => checkedItems.value[i.id]).length, 0)
);

const claveLocal = () => `sahwa_nutrition_${clienteId.value}`;
const guardarLocal = () => {
  if (!listo.value) return;
  try {
    localStorage.setItem(claveLocal(), JSON.stringify({
      form: { ...form },
      semilla: semilla.value,
      activeDayIdx: activeDayIdx.value,
      checkedItems: checkedItems.value,
      fecha: ahoraLocal().toDateString()
    }));
  } catch { /* ignorar */ }
};
watch([form, semilla, activeDayIdx, checkedItems], guardarLocal, { deep: true });

let timer;
const guardarPlan = async () => {
  if (guardando.value || !listo.value) return;
  guardando.value = true;
  guardarLocal();
  const comidas = String(form.mealsSummary || '').trim() || (dia.value?.meals || []).map((m) => m.name).join(', ');
  try {
    await solicitudMiembro('/api/member/plan-nutricional', {
      method: 'POST',
      body: JSON.stringify({
        objetivo: form.goal,
        estiloDieta: form.dietStyle,
        comidasPorDia: Number(form.mealsPerDay) || 4,
        caloriasMeta: results.value.calories,
        aguaLitros: Number(form.waterLiters) || results.value.water,
        comidasResumen: comidas,
        semilla: Number(semilla.value) || 0,
        diaActivo: Number(activeDayIdx.value) || 0,
        planSemanal: weekPlan.value,
        listaComprasCheck: checkedItems.value,
        peso: limitar(form.weight, 30, 250, 75),
        altura: limitar(form.height, 100, 230, 175) / 100,
        genero: form.gender,
        edad: limitar(form.age, 10, 100, 22)
      })
    });
    guardado.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => { guardado.value = false; }, 2200);
    notify(t.value.savedToast, 'success');
  } catch (e) {
    console.error('Error al guardar plan nutricional:', e);
    const detalle = e instanceof Error && e.message ? ` (${e.message})` : '';
    notify(`${t.value.localToast}${detalle}`, 'warning', 6000);
  } finally {
    guardando.value = false;
  }
};

onMounted(async () => {
  const [estRes, perfilRes, planRes] = await Promise.all(
    ['/api/member/estadisticas', '/api/member/perfil', '/api/member/plan-nutricional'].map(async (url) => {
      try { return await solicitudMiembro(url); } catch { return null; }
    })
  );
  const c = estRes?.cliente || {};
  const m = estRes?.medidas || {};
  const p = perfilRes?.perfil || {};
  const pl = planRes?.plan || null;
  if (c.id || p.id) clienteId.value = String(c.id || p.id);

  try {
    const previo = JSON.parse(localStorage.getItem(claveLocal()) || 'null');
    if (previo?.form) {
      for (const k of Object.keys(form)) {
        if (previo.form[k] != null) form[k] = previo.form[k];
      }
      semilla.value = Number(previo.semilla) || 0;
      // El agua y lo que comió son del día: no se arrastran al siguiente.
      if (previo.fecha !== ahoraLocal().toDateString()) { form.waterLiters = null; form.mealsSummary = ''; }
      checkedItems.value = previo.checkedItems || {};
    }
  } catch { /* ignorar */ }

  if (pl) {
    if (pl.Objetivo) form.goal = String(pl.Objetivo);
    if (pl.Estilo_Dieta) form.dietStyle = String(pl.Estilo_Dieta);
    if (pl.Comidas_Por_Dia != null) form.mealsPerDay = Number(pl.Comidas_Por_Dia) || 4;
    if (pl.Semilla != null) semilla.value = Number(pl.Semilla) || 0;
    if (pl.Lista_Compras_Check && typeof pl.Lista_Compras_Check === 'object') {
      checkedItems.value = pl.Lista_Compras_Check;
    }
  }

  const edad = Number(c.edad ?? calcularEdadDesdeNacimiento(p.fechaNacimiento || p.Fecha_Nacimiento));
  if (edad) form.age = edad;
  const peso = Number(m.peso_actual || p.peso);
  if (peso) form.weight = peso;
  const altura = Number(m.altura_m || p.altura);
  if (altura) form.height = Math.round(altura < 3 ? altura * 100 : altura);

  listo.value = true;
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <NotificationSystem ref="toastRef" />
  <div class="mp">
    <FfEncabezado id="mnp-hero" icono="etiqueta" :titulo="tx('Plan de', 'Nutrition')" :acento="tx('nutrición', 'plan')" :detalle="tx('Cuánto comer, qué comer y qué comprar esta semana.', 'How much to eat, what to eat and what to buy this week.')">
      <FfButton :disabled="!listo" :cargando="guardando" :texto-cargando="t.savingBtn" @click="guardarPlan">{{ guardado ? t.savedBtn : t.savePlanBtn }}</FfButton>
    </FfEncabezado>

    <FfResumen :datos="[{ etiqueta: t.caloriesLabel, valor: `${results.calories} kcal`, tono: 'acento' }, { etiqueta: t.proteinLabel, valor: `${results.proteinG} g` }, { etiqueta: t.goalWater, valor: `${results.water} L` }, { etiqueta: t.fiberLabel, valor: `${results.fiberG} g` }]" />

    <nav id="mnp-tabs" class="mp-chips" :aria-label="tx('Ir a', 'Go to')"><button v-for="s in secciones" :key="s[0]" type="button" class="mp-chip" @click="irA(s[0])">{{ s[1] }}</button></nav>

    <div class="mp-fila">
      <section id="mnp-profile" class="mp-panel mp-5">
        <header class="mp-cab"><h2>{{ tx('Tus datos', 'Your data') }}</h2></header>
        <div class="nu-dos">
          <FfField v-for="c in campos" :key="c.key" v-model="form[c.key]" type="number" :inputmode="c.key === 'weight' ? 'decimal' : 'numeric'" :label="c.label" :suffix="c.unit" :min="c.min" :max="c.max" :step="c.key === 'weight' ? 0.1 : 1" :error="fuera(form[c.key], c.min, c.max)" />
          <FfSelector v-model="form.gender" con-etiqueta :etiqueta="t.genderLabel" :opciones="[{ valor: 'male', texto: t.genderMale }, { valor: 'female', texto: t.genderFemale }]" />
        </div>
        <FfSelector v-model="form.activity" con-etiqueta :etiqueta="t.activityLabel" :opciones="[{ valor: 'sedentary', texto: t.activitySedentary }, { valor: 'light', texto: t.activityLight }, { valor: 'moderate', texto: t.activityModerate }, { valor: 'active', texto: t.activityActive }, { valor: 'veryActive', texto: t.activityVeryActive }]" />
        <div id="mnp-prefs" class="nu-prefs">
          <div v-for="g in preferencias" :key="g.clave"><h3>{{ g.titulo }}</h3><div class="mp-chips" role="radiogroup" :aria-label="g.titulo"><button v-for="o in g.opciones" :key="o.value" type="button" role="radio" class="mp-chip" :aria-checked="form[g.clave] === o.value" @click="form[g.clave] = o.value">{{ o.label }}</button></div></div>
        </div>
      </section>

      <div class="mp-7 nu-col">
        <section id="mnp-macros" class="mp-panel">
          <header class="mp-cab"><div><h2>{{ tx('Tu día', 'Your day') }}</h2><p>{{ tx(`Gastas ${results.tdee} kcal al día`, `You burn ${results.tdee} kcal a day`) }}</p></div></header>
          <div class="nu-total"><strong>{{ results.calories }}</strong><span>kcal</span></div>
          <div class="nu-partes" aria-hidden="true"><i v-for="m in barras" :key="m.label" :style="{ width: `${m.pct}%`, background: m.tone }"></i></div>
          <ul class="nu-macros"><li v-for="m in barras" :key="m.label"><span>{{ m.label }}</span><i :style="{ background: m.tone }"></i><b>{{ m.g }} g</b><small>{{ m.pct }}%</small></li></ul>
        </section>
        <section class="mp-panel">
          <header class="mp-cab"><h2>{{ t.mealDistTitle }}</h2></header>
          <ul class="mp-filas"><li v-for="m in mealDistribution" :key="m.key" class="nu-reparto"><span>{{ m.label }}</span><div class="mp-medidor"><i :style="{ width: `${m.pct * 2.5}%`, background: 'var(--ui-accent)' }"></i></div><b>{{ m.kcal }} kcal</b></li></ul>
        </section>
        <section class="mp-panel">
          <header class="mp-cab"><div><h2>{{ t.waterIntakeLabel }}</h2><p>{{ form.waterLiters || 0 }} {{ tx('de', 'of') }} {{ results.water }} L</p></div></header>
          <div class="mp-medidor"><i :style="{ width: `${aguaPct}%`, background: 'var(--ui-accent)' }"></i></div>
          <div class="mp-acciones"><FfButton variante="secundario" :disabled="!form.waterLiters" @click="sumarAgua(-0.25)">−250 ml</FfButton><FfButton variante="secundario" @click="sumarAgua(0.25)">+250 ml</FfButton><FfButton variante="secundario" @click="sumarAgua(0.5)">+500 ml</FfButton></div>
        </section>
      </div>
    </div>

    <section id="mnp-semana" class="mp-panel">
      <header class="mp-cab"><div><h2>{{ tx('Tu semana', 'Your week') }}</h2><p>{{ tx('Ideas según tu objetivo y forma de comer', 'Ideas for your goal and eating style') }}</p></div><FfButton variante="secundario" @click="regenerar">{{ tx('Cambiar comidas', 'Change meals') }}</FfButton></header>
      <div class="mp-chips" role="tablist"><button v-for="(d, i) in weekPlan" :key="d.dayKey" type="button" role="tab" class="mp-chip" :aria-selected="activeDayIdx === i" @click="activeDayIdx = i">{{ t.days[d.dayKey] }}</button></div>
      <ul class="nu-comidas"><li v-for="m in dia.meals" :key="m.slotKey"><small>{{ t.meals[m.slotKey] }}</small><strong>{{ m.name }}</strong><span>{{ m.kcal }} kcal, {{ m.portion }} {{ tx(m.portion === '1.0' ? 'porción' : 'porciones', m.portion === '1.0' ? 'serving' : 'servings') }}</span></li></ul>
    </section>

    <!-- Lo que comió de verdad, frente a la meta de su plan. -->
    <MealLog id="mnp-bitacora" :lang="lang" :meta-calorias="results?.calories || null" />

    <section id="mnp-compras" class="mp-panel">
      <header class="mp-cab"><div><h2>{{ tx('Lista de compras', 'Shopping list') }}</h2><p>{{ t.shoppingSummary(checkedCount, totalItems) }}</p></div><button v-if="checkedCount" type="button" class="mp-enlace" @click="checkedItems = {}">{{ t.clearChecksBtn }}</button></header>
      <div class="mp-medidor"><i :style="{ width: `${totalItems ? (checkedCount / totalItems) * 100 : 0}%` }"></i></div>
      <div class="nu-compras"><div v-for="g in groceryGroups" :key="g.category"><h3>{{ g.label }}</h3><label v-for="item in g.items" :key="item.id" :class="{ listo: checkedItems[item.id] }"><input v-model="checkedItems[item.id]" type="checkbox" /><span>{{ item.name }}</span></label></div></div>
    </section>

    <section id="mnp-consejos" class="mp-panel">
      <header class="mp-cab"><h2>{{ tx('Cuándo comer y beber', 'When to eat and drink') }}</h2></header>
      <div class="nu-consejos"><article v-for="c in timing" :key="c.title"><h3>{{ c.title }}</h3><p>{{ c.desc }}</p></article></div>
    </section>

    <section class="mp-panel">
      <header class="mp-cab"><div><h2>{{ tx('Suplementos', 'Supplements') }}</h2><p>{{ t.supplementDisclaimer }}</p></div></header>
      <div class="nu-consejos"><article v-for="s in t.supplements" :key="s.name"><h3>{{ s.name }}</h3><span class="mp-etq" :class="s.evidenceKey === 'high' ? 'ok' : 'aviso'">{{ s.evidenceKey === 'high' ? t.evidenceHigh : t.evidenceMod }}</span><p>{{ s.desc }}</p><b>{{ s.dose }}</b></article></div>
    </section>
    <p class="mp-sub">{{ t.disclaimer }}</p>
  </div>
</template>

<style scoped>
.mp section { scroll-margin-top: 92px; }
.mp h3 { margin: 0 0 10px; color: var(--ui-title); font-family: var(--ff-font-body); font-size: 1rem; font-weight: 600; line-height: 1.3; letter-spacing: 0; text-transform: none; }
.nu-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 14px; }
.nu-prefs { display: grid; gap: 18px; }
.nu-col { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 20px; }
.nu-total { display: flex; align-items: baseline; gap: 8px; }
.nu-total strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 3rem; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
.nu-partes { display: flex; gap: 4px; }
.nu-partes i { height: 14px; border-radius: 9px; transition: width var(--ui-dur) var(--ui-ease); }
.nu-macros { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.nu-macros li { min-width: 0; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 2px 8px; }
.nu-macros i { width: 11px; height: 11px; border-radius: 50%; }
.nu-macros b { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; }
.nu-macros small { grid-column: 1 / -1; color: var(--ui-muted); font-size: 0.88rem; }
.nu-macros span { grid-column: 1 / -1; font-size: 0.88rem; overflow-wrap: anywhere; }
.nu-reparto > span { flex: 0 0 100px; }
.nu-reparto > div { flex: 1; }
.nu-reparto > b { flex: 0 0 84px; color: var(--ui-title); font-weight: 600; text-align: right; }
.nu-comidas { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.nu-comidas li { min-width: 0; display: grid; align-content: start; gap: 5px; padding: 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.nu-comidas small { color: var(--ui-accent); font-size: 0.9rem; font-weight: 600; }
.nu-comidas strong { color: var(--ui-title); font-weight: 600; line-height: 1.35; }
.nu-comidas span { color: var(--ui-muted); font-size: 0.9rem; }
.nu-compras { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 22px; }
.nu-compras label { min-height: 44px; display: flex; align-items: center; gap: 12px; cursor: pointer; }
.nu-compras input { width: 22px; height: 22px; flex: none; accent-color: var(--ui-primary); }
.nu-compras .listo span { color: var(--ui-muted); text-decoration: line-through; }
.nu-consejos { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 24px; }
.nu-consejos article { display: grid; align-content: start; gap: 8px; }
.nu-consejos h3 { margin: 0; }
.nu-consejos p { margin: 0; line-height: 1.55; }
.nu-consejos b { color: var(--ui-title); font-weight: 600; }
@media (max-width: 760px) {
  .nu-col { gap: 16px; }
  .nu-dos { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 10px; }
  .nu-dos > .ff-sel { grid-column: 1 / -1; }
  #mnp-tabs, #mnp-semana > .mp-chips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  :is(#mnp-tabs, #mnp-semana > .mp-chips) .mp-chip { flex: none; }
  .nu-reparto > span { flex-basis: 84px; }
}
</style>
