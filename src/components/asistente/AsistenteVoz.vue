<script setup lang="ts">
/** Cómo suena Fito en este dispositivo: al tocar una voz o un ritmo se guarda y se escucha la muestra. */
import { computed, onMounted, ref, watch } from 'vue';
import FfTabs from '@/components/ui/FfTabs.vue';
import { elegirRitmo, elegirVozFito, gustoVoz, nombreVoz, opcionesDeVoz, useVozAsistente, vocesFito, type RitmoFito, type TimbreFito, type VozFito } from '@/composables/useVozAsistente';
import { tx } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';

/** `habla`: Fito está diciendo la muestra. */
const emit = defineEmits<{ habla: [si: boolean] }>();
const voces = ref<VozFito[]>([]);
const { hablando, silencio, hablar, cambiarSilencio } = useVozAsistente();
watch(hablando, (si) => emit('habla', si));
async function cargar() {
  // Una misma persona puede venir en dos versiones: se deja la mejor (o la que ya eligieron).
  const porNombre = new Map<string, VozFito>();
  (await vocesFito()).forEach((v, i) => {
    const clave = `${nombreVoz(v, i)}|${v.lang}`;
    if (!porNombre.has(clave) || v.id === gustoVoz.id) porNombre.set(clave, v);
  });
  voces.value = [...porNombre.values()];
}
const opciones = computed(() => opcionesDeVoz(voces.value));
const pocas = computed(() => voces.value.length < 4);
onMounted(cargar);
watch(idioma, cargar);
const RITMOS: [RitmoFito, string, string][] = [['lento', 'Despacio', 'Slow'], ['normal', 'Normal', 'Normal'], ['rapido', 'Rápido', 'Fast']];
const TIMBRE: Record<TimbreFito, [string, string]> = { normal: ['', ''], aguda: ['Aguda', 'High'], grave: ['Grave', 'Deep'] };
const elegida = (v: VozFito, i: number, t: TimbreFito) => gustoVoz.timbre === t && (gustoVoz.id === v.id || (i === 0 && !voces.value.some((x) => x.id === gustoVoz.id)));
const detalle = (v: VozFito, t: TimbreFito) => [tx(...TIMBRE[t]), acento(v)].filter(Boolean).join(' · ');
/** De dónde es el acento: «es-MX» → «México». */
function acento(v: VozFito): string {
  const region = /[-_]([A-Z]{2})\b/.exec(v.lang)?.[1];
  try { return region ? new Intl.DisplayNames([idioma.value], { type: 'region' }).of(region) ?? '' : ''; } catch { return ''; }
}
function probar() {
  if (silencio.value) cambiarSilencio();
  hablar(tx('¡Hola! Soy Fito. ¿Te gusta cómo sueno?', "Hi! I'm Fito. Do you like how I sound?"), undefined, 'feliz');
}
</script>

<template>
  <div v-if="voces.length" class="asv">
    <div class="asv-cabeza">
      <div>
        <h3>{{ tx('Su voz', 'His voice') }}</h3>
        <p>{{ tx('Toca una para escucharla y dejarla puesta.', 'Tap one to hear it and keep it.') }}</p>
      </div>
      <FfTabs :model-value="gustoVoz.ritmo" :pestanas="RITMOS.map(([valor, es, en]) => ({ valor, texto: tx(es, en) }))" :etiqueta="tx('Velocidad', 'Speed')" @update:model-value="(r) => { elegirRitmo(r); probar(); }" />
    </div>
    <div class="asv-voces" role="group" :aria-label="tx('Voz de Fito', 'Voice of Fito')">
      <button v-for="{ voz: v, i, timbre } in opciones" :key="v.id + timbre" type="button" :aria-pressed="elegida(v, i, timbre)" @click="elegirVozFito(v.id, timbre); probar()">
        <span class="asv-onda" :class="{ suena: hablando && elegida(v, i, timbre) }" aria-hidden="true"><i v-for="n in 4" :key="n"></i></span>
        <span><strong>{{ nombreVoz(v, i, idioma !== 'es') }}</strong><small v-if="detalle(v, timbre)">{{ detalle(v, timbre) }}</small></span>
      </button>
    </div>
    <p v-if="pocas" class="asv-nota">{{ tx('Las voces las pone cada equipo: Dalia, Jorge y otras son del navegador Microsoft Edge en computadora. Aquí usas las de este dispositivo, con distinto tono.', 'Voices come from each device: Dalia, Jorge and others belong to Microsoft Edge on a computer. Here you use the ones on this device, in different tones.') }}</p>
  </div>
</template>

<style scoped>
.asv { display: grid; gap: 14px; }
.asv-cabeza { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; }
.asv-cabeza h3:not(#ff) { margin: 0; color: var(--ui-title); font: 600 1rem/1.35 var(--ff-font-body); letter-spacing: 0; text-transform: none; }
.asv-cabeza p { margin: 2px 0 0; color: var(--ui-label); font-size: .88rem; line-height: 1.45; }
.asv-voces { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.asv-voces button { display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 60px; padding: 10px 14px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); color: var(--ui-label); font: 500 .84rem/1.3 var(--ff-font-body); text-align: left; cursor: pointer; transition: background-color .16s ease; }
.asv-voces button:hover { background: color-mix(in srgb, var(--ui-text) 11%, transparent); }
.asv-voces button[aria-pressed='true'] { background: color-mix(in srgb, var(--ui-primary) 26%, var(--ui-surface)); }
.asv-voces button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.asv-voces button > span:last-child { min-width: 0; }
.asv-voces strong { display: block; overflow: hidden; text-overflow: ellipsis; color: var(--ui-title); font-size: .95rem; font-weight: 600; }
.asv-voces small { display: block; font-size: .8rem; }
.asv-nota { margin: 0; color: var(--ui-label); font-size: .84rem; line-height: 1.5; }
.asv-onda { flex: none; display: flex; align-items: center; justify-content: center; gap: 3px; width: 34px; height: 34px; border-radius: 50%; background: color-mix(in srgb, var(--ui-text) 9%, transparent); }
.asv-onda i { width: 3px; height: 6px; border-radius: 3px; background: var(--ui-label); }
.asv-onda i:nth-child(2) { height: 14px; }
.asv-onda i:nth-child(3) { height: 10px; }
[aria-pressed='true'] .asv-onda { background: var(--ui-primary); }
[aria-pressed='true'] .asv-onda i { background: var(--ui-on-primary); }
.asv-onda.suena i { animation: asv-suena .5s ease-in-out infinite alternate; }
.asv-onda.suena i:nth-child(even) { animation-delay: -.25s; }
@keyframes asv-suena { from { transform: scaleY(.5); } to { transform: scaleY(1.5); } }
@media (max-width: 640px) {
  .asv-cabeza :deep(.ff-ui-tabs) { display: flex; width: 100%; }
  .asv-cabeza :deep(.ff-ui-tabs__tab) { flex: 1; }
  .asv-voces { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .asv-voces button { padding: 10px; gap: 10px; }
}
@media (prefers-reduced-motion: reduce) { .asv-onda.suena i { animation: none; } }
</style>
