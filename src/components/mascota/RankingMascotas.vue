<script setup lang="ts">
/**
 * Competencia de mascotas de la sede: de más a menos días de racha. Tocar un lugar muestra su mascota en 3D.
 * `cargar` hace la petición de cada rol (socio, personal o entrenador).
 */
import { computed, onMounted, ref } from 'vue';
import { tx } from '@/composables/useUiLang';
import { textoSeguro } from '@/utils/erroresApi';
import { etapaVisible, generoDe, nombreEtapa, ropaGanada, type Apariencia } from './catalogo';
import MascotaFoto from './MascotaFoto.vue';
import MascotaViva from './MascotaViva.vue';

export interface LugarMascota { puesto: number; socio: string; soy_yo: boolean; dias: number; cliente_id?: number; mascota: { tipo: string; genero?: string | null; nombre: string; apariencia: Apariencia | null } }
export interface RankingSede { sede: string; total: number; lista: LugarMascota[]; mi_lugar: LugarMascota | null }

const props = defineProps<{ cargar: () => Promise<RankingSede>; titulo?: boolean }>();
const datos = ref<RankingSede | null>(null);
const cargando = ref(true);
const error = ref('');
const todos = ref(false);
const elegido = ref(0);
const traer = async () => {
  cargando.value = true; error.value = '';
  try { datos.value = await props.cargar(); }
  catch (e) { error.value = textoSeguro(e, tx('No se pudo cargar la competencia.', 'The ranking could not be loaded.')); }
  finally { cargando.value = false; }
};
onMounted(traer);
defineExpose({ traer });

const lista = computed(() => datos.value?.lista ?? []);
const visibles = computed(() => (todos.value ? lista.value : lista.value.slice(0, 6)));
const yo = computed(() => datos.value?.mi_lugar ?? null);
/** Mi fila aparece al final cuando no está entre las que se ven. */
const yoAparte = computed(() => (yo.value && !visibles.value.some((l) => l.soy_yo) ? yo.value : null));
const vista = computed(() => (elegido.value < 0 ? yo.value : lista.value[elegido.value]) ?? null);
const etapa = (l: LugarMascota) => etapaVisible(l.dias, l.mascota.apariencia);
const ropa = (l: LugarMascota) => ropaGanada(l.mascota.apariencia?.ropa, l.dias);
const dias = (n: number) => `${n} ${n === 1 ? tx('día', 'day') : tx('días', 'days')}`;
const arriba = computed(() => {
  if (!yo.value) return '';
  const i = lista.value.findIndex((l) => l.soy_yo), antes = i > 0 ? lista.value.slice(0, i).reverse().find((l) => l.dias > yo.value!.dias) : null;
  if (yo.value.puesto === 1) return tx('Vas en primer lugar. ¡No aflojes!', 'You are in first place. Keep going!');
  if (!antes) return '';
  const f = antes.dias - yo.value.dias;
  return tx(`Te ${f === 1 ? 'falta' : 'faltan'} ${dias(f)} para alcanzar a ${antes.socio}`, `${dias(f)} to catch up with ${antes.socio}`);
});
</script>

<template>
  <div class="rm">
    <header v-if="titulo"><h2>{{ tx('Competencia de mascotas', 'Pet ranking') }}</h2><p v-if="datos">{{ datos.sede ? `${datos.sede}, ` : '' }}{{ datos.total }} {{ datos.total === 1 ? tx('participante', 'participant') : tx('participantes', 'participants') }}</p></header>
    <p v-if="error" class="rm-aviso" role="alert">{{ error }} <button type="button" class="rm-mas" @click="traer">{{ tx('Reintentar', 'Retry') }}</button></p>
    <div v-else-if="cargando" class="rm-espera" role="status"><span class="sr-only">{{ tx('Cargando…', 'Loading…') }}</span><i v-for="n in 4" :key="n"></i></div>
    <p v-else-if="!lista.length" class="rm-aviso">{{ tx('Todavía nadie compite. La primera asistencia abre la tabla.', 'Nobody is competing yet. The first check-in opens the ranking.') }}</p>
    <div v-else class="rm-cuerpo">
      <div v-if="vista" class="rm-vista">
        <MascotaViva :key="`${vista.puesto}-${vista.socio}-${vista.cliente_id ?? ''}`" solo-ver :nombre="vista.mascota.nombre" :tipo="vista.mascota.tipo" :genero="generoDe(vista.mascota.genero)" :racha="vista.dias" :apariencia="vista.mascota.apariencia" />
        <p><strong>{{ vista.puesto }}.º</strong> {{ vista.socio }}<span>{{ dias(vista.dias) }}</span></p>
      </div>
      <div class="rm-tabla">
        <p v-if="arriba" class="rm-meta">{{ arriba }}</p>
        <ol :class="{ larga: todos }">
          <li v-for="(l, i) in visibles" :key="i">
            <button type="button" :class="{ vista: elegido === i, yo: l.soy_yo }" :aria-pressed="elegido === i" @click="elegido = i">
              <b :class="`p${l.puesto}`">{{ l.puesto }}</b>
              <MascotaFoto :tipo="l.mascota.tipo" :genero="generoDe(l.mascota.genero)" :etapa="etapa(l)" :ropa="ropa(l)" />
              <span class="rm-quien"><strong>{{ l.soy_yo ? tx('Tú', 'You') : l.socio }}</strong><small>{{ l.mascota.nombre }}, {{ tx(...nombreEtapa(etapa(l), generoDe(l.mascota.genero))).toLowerCase() }}</small></span>
              <span class="rm-dias">{{ l.dias }}<small>{{ l.dias === 1 ? tx('día', 'day') : tx('días', 'days') }}</small></span>
            </button>
          </li>
          <li v-if="yoAparte">
            <button type="button" class="yo" :class="{ vista: elegido === -1 }" :aria-pressed="elegido === -1" @click="elegido = -1">
              <b>{{ yoAparte.puesto }}</b>
              <MascotaFoto :tipo="yoAparte.mascota.tipo" :genero="generoDe(yoAparte.mascota.genero)" :etapa="etapa(yoAparte)" :ropa="ropa(yoAparte)" />
              <span class="rm-quien"><strong>{{ tx('Tú', 'You') }}</strong><small>{{ yoAparte.mascota.nombre }}</small></span>
              <span class="rm-dias">{{ yoAparte.dias }}<small>{{ yoAparte.dias === 1 ? tx('día', 'day') : tx('días', 'days') }}</small></span>
            </button>
          </li>
        </ol>
        <button v-if="lista.length > 6" type="button" class="rm-mas" :aria-expanded="todos" @click="todos = !todos">{{ todos ? tx('Ver menos', 'Show less') : tx(`Ver los ${lista.length} primeros`, `Show top ${lista.length}`) }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rm { container-type: inline-size; min-width: 0; color: var(--ui-text); }
.rm header { margin-bottom: 16px; }
.rm h2 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; line-height: 1.2; }
.rm header p { margin: 3px 0 0; color: var(--ui-muted); font-size: 0.88rem; }
.rm-cuerpo { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
@container (min-width: 620px) { .rm-cuerpo { grid-template-columns: minmax(230px, 0.8fr) minmax(0, 1fr); gap: 24px; } }
.rm-vista { min-width: 0; align-self: start; }
.rm-vista :deep(.mv-lienzo) { height: 270px; }
.rm-vista > p { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 4px 8px; margin: 8px 0 0; color: var(--ui-text); font-size: 0.95rem; }
.rm-vista > p strong { color: var(--ui-accent); }
.rm-vista > p span { color: var(--ui-muted); }
.rm-tabla { min-width: 0; }
.rm-meta { margin: 0 0 10px; padding: 10px 14px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-accent) 15%, transparent); color: var(--ui-title); font-size: 0.9rem; font-weight: 600; line-height: 1.35; }
.rm ol { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
.rm ol.larga { max-height: 460px; overflow-y: auto; scrollbar-width: thin; }
.rm li button { width: 100%; min-height: 60px; display: grid; grid-template-columns: 30px 46px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 5px 14px 5px 8px; border: 0; border-radius: var(--ui-radius); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease); }
.rm li button.yo { background: color-mix(in srgb, var(--ui-primary) 16%, transparent); }
.rm li button.vista { background: color-mix(in srgb, var(--ui-text) 12%, transparent); }
@media (hover: hover) { .rm li button:hover { background: color-mix(in srgb, var(--ui-text) 9%, transparent); } }
.rm li b { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; color: var(--ui-muted); font-size: 0.92rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.rm li b.p1 { background: var(--ui-warning); color: var(--ui-bg); }
.rm li b:is(.p2, .p3) { background: color-mix(in srgb, var(--ui-text) 18%, transparent); color: var(--ui-title); }
.rm-quien { min-width: 0; display: grid; gap: 1px; }
.rm-quien strong { color: var(--ui-title); font-size: 0.95rem; font-weight: 600; overflow-wrap: anywhere; }
.rm-quien small { color: var(--ui-muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rm-dias { color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; line-height: 1; text-align: right; font-variant-numeric: tabular-nums; }
.rm-dias small { display: block; margin-top: 2px; color: var(--ui-muted); font-family: var(--ff-font-body); font-size: 0.74rem; font-weight: 500; }
.rm-mas { min-height: 44px; margin-top: 6px; padding: 6px 10px; border: 0; background: none; color: var(--ui-accent); font: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer; }
.rm button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.rm-aviso { margin: 0; padding: 18px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); color: var(--ui-muted); font-size: 0.92rem; }
.rm-espera { display: grid; gap: 8px; }
.rm-espera i { height: 56px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 7%, transparent); animation: rm-late 1.3s ease-in-out infinite; }
@keyframes rm-late { 50% { opacity: 0.45; } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .rm-espera i { animation: none; } }
</style>
