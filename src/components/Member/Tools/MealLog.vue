<script setup>
import { regionActual, zonaActual } from '@/utils/region';
// Bitácora de comidas del socio ("qué comí"): registro rápido por día y total de calorías.
// Su entrenador puede consultarla desde el panel del coach.
import { traducir } from '@/i18n/traducir';
import { computed, onMounted, reactive, ref } from 'vue';
import '../miembro.css';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import { solicitudMiembro } from '../memberSesion.js';

const props = defineProps({ lang: { type: String, default: 'es' }, metaCalorias: { type: Number, default: null } });
const tx = (es, en) => (props.lang === 'en' ? traducir(es, en) : es);
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: zonaActual() });

const comidas = ref([]);
const disponible = ref(true);
const cargando = ref(true);
const guardando = ref(false);
const error = ref('');
const form = reactive({ fecha: hoy(), tipo: 'desayuno', descripcion: '', calorias: '' });
const tipos = computed(() => [
  { v: 'desayuno', l: tx('Desayuno', 'Breakfast') }, { v: 'colacion', l: tx('Colación', 'Snack') },
  { v: 'comida', l: tx('Comida', 'Lunch') }, { v: 'cena', l: tx('Cena', 'Dinner') }, { v: 'otro', l: tx('Otro', 'Other') },
]);
const etiqueta = (v) => tipos.value.find((t) => t.v === v)?.l || v;

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try {
    const d = await solicitudMiembro('/api/member/comidas?dias=7');
    disponible.value = d.disponible !== false;
    comidas.value = Array.isArray(d.comidas) ? d.comidas : [];
  } catch (e) { error.value = e?.message || tx('No se pudo cargar tu bitácora.', 'Could not load your log.'); }
  finally { cargando.value = false; }
};

const guardar = async () => {
  if (guardando.value || form.descripcion.trim().length < 2) return;
  guardando.value = true;
  error.value = '';
  try {
    await solicitudMiembro('/api/member/comidas', {
      method: 'POST',
      body: JSON.stringify({ fecha: form.fecha, tipo: form.tipo, descripcion: form.descripcion.trim(), calorias: form.calorias === '' || form.calorias === null ? null : Number(form.calorias) }),
    });
    form.descripcion = '';
    form.calorias = '';
    await cargar();
  } catch (e) { error.value = e?.message || tx('No se pudo guardar.', 'Could not save.'); }
  finally { guardando.value = false; }
};

const eliminar = async (id) => {
  if (guardando.value) return;
  guardando.value = true;
  try { await solicitudMiembro(`/api/member/comidas/${id}`, { method: 'DELETE' }); await cargar(); }
  catch (e) { error.value = e?.message || tx('No se pudo eliminar.', 'Could not delete.'); }
  finally { guardando.value = false; }
};

const porDia = computed(() => {
  const grupos = {};
  for (const c of comidas.value) (grupos[c.fecha] ||= []).push(c);
  return Object.entries(grupos).map(([fecha, lista]) => ({ fecha, lista, total: lista.reduce((s, c) => s + (c.calorias || 0), 0) }));
});
const fechaTexto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(regionActual(), { weekday: 'short', day: 'numeric', month: 'short' });
onMounted(cargar);
</script>

<template>
  <section v-if="disponible" class="mp-panel">
    <header class="mp-cab"><div><h2>{{ tx('Lo que comes', 'What you eat') }}</h2><p>{{ tx('Tu entrenador puede verlo para ajustar tu plan', 'Your trainer can see it to adjust your plan') }}</p></div></header>
    <form class="ml-form" @submit.prevent="guardar">
      <FfField v-model="form.descripcion" class="ml-que" oracion required :maxlength="500" :label="tx('¿Qué comiste?', 'What did you eat?')" :placeholder="tx('Huevos con avena y fruta', 'Eggs with oats and fruit')" />
      <FfField v-model="form.calorias" type="number" inputmode="numeric" min="0" max="5000" suffix="kcal" :label="tx('Calorías (opcional)', 'Calories (optional)')" />
      <FfField v-model="form.fecha" type="date" :max="hoy()" :label="tx('Fecha', 'Date')" />
      <div class="ml-pie"><div class="mp-chips" role="radiogroup" :aria-label="tx('Tipo de comida', 'Meal type')"><button v-for="o in tipos" :key="o.v" type="button" role="radio" class="mp-chip" :aria-checked="form.tipo === o.v" @click="form.tipo = o.v">{{ o.l }}</button></div><FfButton type="submit" :cargando="guardando" :disabled="form.descripcion.trim().length < 2">{{ tx('Agregar', 'Add') }}</FfButton></div>
    </form>
    <p v-if="error" class="mp-nota peligro" role="alert"><span>{{ error }}</span></p>

    <div v-if="cargando && !comidas.length" class="mp-hueso" role="status"></div>
    <p v-else-if="!porDia.length" class="mp-vacio">{{ tx('Aún no anotas comidas esta semana.', 'No meals logged this week.') }}</p>
    <div v-for="d in porDia" v-else :key="d.fecha">
      <h3>{{ fechaTexto(d.fecha) }}<span v-if="d.total">{{ d.total }}<template v-if="metaCalorias"> {{ tx('de', 'of') }} {{ metaCalorias }}</template> kcal</span></h3>
      <ul class="mp-filas"><li v-for="c in d.lista" :key="c.id"><div class="ml-texto"><strong>{{ c.descripcion }}</strong><small>{{ etiqueta(c.tipo) }}<template v-if="c.calorias">, {{ c.calorias }} kcal</template></small></div><button type="button" class="mp-redondo" :aria-label="`${tx('Eliminar', 'Delete')}: ${c.descripcion}`" :disabled="guardando" @click="eliminar(c.id)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg></button></li></ul>
    </div>
  </section>
</template>

<style scoped>
.ml-form { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); align-items: end; gap: 14px; }
.ml-pie { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; }
h3 { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 0; color: var(--ui-title); font-family: var(--ff-font-body); font-size: 1rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
h3::first-letter { text-transform: uppercase; }
h3 span { color: var(--ui-muted); font-size: 0.9rem; font-weight: 500; }
.ml-texto { flex: 1; min-width: 0; }
.ml-texto strong { display: block; color: var(--ui-title); font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
.ml-texto small { color: var(--ui-muted); font-size: 0.9rem; }
@media (max-width: 760px) { .ml-form { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ml-que { grid-column: 1 / -1; } .ml-pie > .ff-ui-btn { width: 100%; } }
</style>
