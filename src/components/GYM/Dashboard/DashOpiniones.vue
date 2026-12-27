<script setup lang="ts">
// Lo que opinan los socios de la sucursal y de sus clases; la gerencia puede contestar.
import { computed, reactive, ref, watch } from 'vue';
import DashPanel from './DashPanel.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfEstrellas from '@/components/ui/FfEstrellas.vue';
import FfField from '@/components/ui/FfField.vue';
import FfTabs from '@/components/ui/FfTabs.vue';
import { dashRequest, fechaBreve } from '@/composables/gym/dashboard/dashboardApi';
import { tx } from '@/composables/useUiLang';
import { textoSeguro } from '@/utils/erroresApi';
import { idioma } from '@/i18n/traducir';
import type { GymRoleKey } from '@/utils/gymSession';

interface Opinion { id: number; socio: string; clase: string; coach: string | null; fecha: string; estrellas: number; comentario: string; respuesta: string; respondio: string }
interface Datos { resumen: { total: number; promedio: number | null; por_estrella: number[] }; opiniones: Opinion[] }
const props = defineProps<{ role: GymRoleKey; sedeId: number }>();
const d = ref<Datos | null>(null), abierto = ref(false), filtro = ref<'todas' | 'bajas' | 'sin'>('todas');
const respondiendo = ref(0), texto = ref(''), guardando = ref(false), error = ref('');

async function cargar() {
  const sede = props.sedeId;
  if (!sede) return;
  const r = await dashRequest<Datos>(props.role, `/api/gym/opiniones?sede_id=${sede}`).catch(() => null);
  if (sede === props.sedeId) d.value = r;
}
watch(() => props.sedeId, () => { d.value = null; void cargar(); }, { immediate: true });

const FILTROS = computed(() => [
  { valor: 'todas' as const, texto: tx('Todas', 'All') }, { valor: 'bajas' as const, texto: tx('3 o menos', '3 or less') }, { valor: 'sin' as const, texto: tx('Sin contestar', 'Unanswered') },
]);
const lista = computed(() => (d.value?.opiniones ?? []).filter((o) => (filtro.value === 'bajas' ? o.estrellas <= 3 : filtro.value === 'sin' ? o.comentario && !o.respuesta : true)));
const ultimas = computed(() => (d.value?.opiniones ?? []).filter((o) => o.comentario).slice(0, 3));
const sobre = (o: Opinion) => (o.clase ? [o.clase, o.coach].filter(Boolean).join(' · ') : tx('El gimnasio', 'The gym'));
const abrirRespuesta = (o: Opinion) => { respondiendo.value = o.id; texto.value = o.respuesta; error.value = ''; };
async function responder() {
  if (guardando.value || texto.value.trim().length < 2) return;
  guardando.value = true; error.value = '';
  try { await dashRequest(props.role, `/api/gym/opiniones/${respondiendo.value}/respuesta`, { method: 'PUT', body: { texto: texto.value } } as never); respondiendo.value = 0; await cargar(); }
  catch (e) { error.value = textoSeguro(e, tx('No se pudo enviar la respuesta.', 'The reply could not be sent.')); }
  finally { guardando.value = false; }
}
</script>

<template>
  <DashPanel v-if="d" tag="section" :title="tx('Opiniones de socios', 'Member reviews')">
    <template #actions><button v-if="d.resumen.total" type="button" class="db-link" @click="abierto = true">{{ tx('Ver y contestar', 'View and reply') }}</button></template>
    <p v-if="!d.resumen.total" class="op-nada">{{ tx('Todavía no hay opiniones. Tus socios pueden calificar el gimnasio y sus clases desde su inicio.', 'No reviews yet. Members can rate the gym and their classes from their home screen.') }}</p>
    <div v-else class="op">
      <div class="op-nota">
        <strong>{{ d.resumen.promedio?.toLocaleString(idioma, { minimumFractionDigits: 1 }) }}</strong>
        <FfEstrellas lectura :model-value="d.resumen.promedio ?? 0" :tamano="20" />
        <small>{{ d.resumen.total === 1 ? tx('1 opinión', '1 review') : tx(`${d.resumen.total} opiniones`, `${d.resumen.total} reviews`) }}</small>
      </div>
      <ul class="op-barras">
        <li v-for="n in [5, 4, 3, 2, 1]" :key="n"><span>{{ n }}</span><i><b :style="{ width: `${(d.resumen.por_estrella[n - 1]! * 100) / d.resumen.total}%` }"></b></i><small>{{ d.resumen.por_estrella[n - 1] }}</small></li>
      </ul>
    </div>
    <ul v-if="ultimas.length" class="op-ultimas">
      <li v-for="o in ultimas" :key="o.id"><FfEstrellas lectura :model-value="o.estrellas" :tamano="14" /><p>{{ o.comentario }}</p><small>{{ o.socio }} · {{ sobre(o) }}</small></li>
    </ul>

    <FfDialogo v-if="abierto" :titulo="tx('Opiniones de socios', 'Member reviews')" ancho="lg" :ocupado="guardando" @cerrar="abierto = false">
      <FfTabs v-model="filtro" :pestanas="FILTROS" :etiqueta="tx('Qué opiniones ver', 'Which reviews to see')" />
      <p v-if="!lista.length" class="op-nada">{{ tx('Ninguna opinión con este filtro.', 'No reviews match this filter.') }}</p>
      <ul class="op-lista">
        <li v-for="o in lista" :key="o.id">
          <div class="op-cab"><b>{{ o.socio }}</b><FfEstrellas lectura :model-value="o.estrellas" :tamano="17" /></div>
          <small>{{ sobre(o) }} · {{ fechaBreve(o.fecha, idioma) }}</small>
          <p v-if="o.comentario">{{ o.comentario }}</p>
          <p v-if="o.respuesta && respondiendo !== o.id" class="op-resp"><b>{{ o.respondio }}</b>{{ o.respuesta }}</p>
          <form v-if="respondiendo === o.id" class="op-form" @submit.prevent="responder">
            <FfField v-model="texto" as="textarea" :rows="2" :maxlength="500" :label="tx('Tu respuesta (la verá el socio)', 'Your reply (the member will see it)')" />
            <p v-if="error" class="op-error" role="alert">{{ error }}</p>
            <div><FfButton type="submit" tamano="sm" :cargando="guardando">{{ tx('Enviar', 'Send') }}</FfButton><FfButton variante="fantasma" tamano="sm" @click="respondiendo = 0">{{ tx('Cancelar', 'Cancel') }}</FfButton></div>
          </form>
          <FfButton v-else variante="secundario" tamano="sm" @click="abrirRespuesta(o)">{{ o.respuesta ? tx('Cambiar respuesta', 'Edit reply') : tx('Contestar', 'Reply') }}</FfButton>
        </li>
      </ul>
    </FfDialogo>
  </DashPanel>
</template>

<style scoped>
.op { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 24px; }
.op-nota { display: grid; justify-items: center; gap: 6px; }
.op-nota strong { color: var(--db-title); font-family: var(--ff-font-heading); font-size: 3rem; font-weight: 600; line-height: 1; }
.op-nota small, .op-barras small, .op-ultimas small { color: var(--db-muted); font-size: 0.82rem; }
.op-barras { display: grid; gap: 5px; margin: 0; padding: 0; list-style: none; }
.op-barras li { display: grid; grid-template-columns: 12px minmax(0, 1fr) 28px; align-items: center; gap: 10px; font-size: 0.82rem; font-variant-numeric: tabular-nums; }
.op-barras i { display: block; height: 8px; overflow: hidden; border-radius: 4px; background: color-mix(in srgb, var(--db-text) 12%, transparent); }
.op-barras i b { display: block; height: 100%; border-radius: 4px; background: var(--db-warning); }
.op-ultimas, .op-lista { display: grid; margin: 16px 0 0; padding: 0; list-style: none; }
.op-ultimas li { padding: 12px 0; border-top: 1px solid var(--db-line); }
.op-ultimas p { margin: 4px 0 2px; color: var(--db-title); font-size: 0.94rem; line-height: 1.4; overflow-wrap: anywhere; }
.op-nada { margin: 0; padding: 18px; border: 1px dashed var(--ui-border-strong); border-radius: var(--ui-radius); font-size: 0.92rem; line-height: 1.45; text-align: center; }
.op-lista + *, .op-nada + .op-lista { margin-top: 0; }
.op-lista { gap: 12px; }
.op-lista li { display: grid; justify-items: start; gap: 8px; padding: 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 5%, transparent); }
.op-cab { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 12px; width: 100%; color: var(--ui-title); }
.op-lista small { color: var(--ui-muted); font-size: 0.84rem; }
.op-lista p { margin: 0; line-height: 1.45; overflow-wrap: anywhere; }
.op-resp { padding: 10px 14px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 7%, transparent); }
.op-resp b { display: block; color: var(--ui-title); font-size: 0.84rem; }
.op-form { display: grid; gap: 10px; width: 100%; }
.op-form > div:last-child { display: flex; gap: 8px; }
.op-error { color: var(--ui-danger); }
@media (max-width: 420px) { .op { gap: 16px; } }
</style>
