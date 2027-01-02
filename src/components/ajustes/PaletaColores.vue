<script setup lang="ts">
/** Colores uno por uno, con una pantalla de muestra que cambia al momento. */
import { traducir } from '@/i18n/traducir';
import { computed } from 'vue';
import { asistente } from '@/composables/useAsistente';

type Colores = Record<string, string>;
const props = defineProps<{ colores: Colores; en: boolean }>();
const emit = defineEmits<{ color: [clave: string, valor: string] }>();
const tx = (es: string, en: string) => (props.en ? traducir(es, en) : es);

const GRUPOS = computed(() => [
  { titulo: tx('Fondos', 'Backgrounds'), colores: [
    ['headingBg', tx('Barra superior', 'Top bar')], ['interfaz', tx('Fondo', 'Background')], ['tarjetas', tx('Cuadros', 'Panels')], ['tablas', tx('Tablas', 'Tables')],
  ] },
  { titulo: tx('Textos', 'Text'), colores: [
    ['titulos', tx('Títulos', 'Headings')], ['highlight', tx('Destacado', 'Highlight')], ['textoGeneral', tx('Texto', 'Text')], ['etiquetas', tx('Etiquetas', 'Labels')],
  ] },
  { titulo: tx('Botones', 'Buttons'), colores: [
    ['botones', tx('Botón', 'Button')], ['textoBotones', tx('Texto del botón', 'Button text')], ['svgColor', tx('Íconos', 'Icons')],
  ] },
]);
const c = computed(() => props.colores);
/** El plan del gimnasio no trae colores uno por uno; los temas listos sí se pueden usar. */
const sinColores = computed(() => asistente.estado?.plan?.colores === false);
</script>

<template>
  <p v-if="sinColores" class="pal-plan">{{ tx('El plan de tu gimnasio no incluye cambiar colores uno por uno. Puedes usar cualquiera de los temas de arriba.', "Your gym's plan doesn't include changing colors one by one. You can use any of the themes above.") }}</p>
  <div v-else id="row-paleta-colores" class="pal">
    <div class="pal-muestra" aria-hidden="true" :style="{ background: c.interfaz, color: c.textoGeneral }">
      <div class="pal-barra" :style="{ background: c.headingBg }">
        <b :style="{ color: c.titulos }">SAHWA</b>
        <svg viewBox="0 0 24 24" :style="{ color: c.svgColor }"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
      </div>
      <div class="pal-cuerpo">
        <strong :style="{ color: c.titulos }">{{ tx('Socios', 'Members') }} <em :style="{ color: c.highlight }">{{ tx('activos', 'active') }}</em></strong>
        <p>{{ tx('Así se verá tu panel.', 'This is how your panel will look.') }}</p>
        <div class="pal-cuadro" :style="{ background: c.tarjetas }">
          <small :style="{ color: c.etiquetas }">{{ tx('Por cobrar', 'To collect') }}</small>
          <b :style="{ color: c.titulos }">$1,100</b>
          <span :style="{ background: c.botones, color: c.textoBotones }">{{ tx('Cobrar', 'Charge') }}</span>
        </div>
        <div class="pal-tabla" :style="{ background: c.tablas }"><i :style="{ background: c.textoGeneral }"></i><i :style="{ background: c.textoGeneral }"></i></div>
      </div>
    </div>
    <div class="pal-grupos">
      <fieldset v-for="g in GRUPOS" :key="g.titulo">
        <legend>{{ g.titulo }}</legend>
        <label v-for="[clave, texto] in g.colores" :id="`container-color-${clave}`" :key="clave">
          <span class="pal-punto" :style="{ background: c[clave!] }"><input :id="`color-${clave}`" type="color" :value="c[clave!]" @input="emit('color', clave!, ($event.target as HTMLInputElement).value)" /></span>
          {{ texto }}
        </label>
      </fieldset>
    </div>
  </div>
</template>

<style scoped>
.pal-plan { max-width: 62ch; margin: 0; color: var(--ui-label); font-size: .88rem; line-height: 1.5; }
.pal { display: grid; grid-template-columns: minmax(0, 270px) minmax(0, 1fr); gap: 28px 34px; align-items: start; }
.pal-muestra { overflow: hidden; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius-lg); font-family: var(--ff-font-body); }
.pal-barra { display: flex; align-items: center; justify-content: space-between; padding: 11px 15px; }
.pal-barra b { font: 600 .95rem var(--ff-font-heading); }
.pal-barra svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pal-cuerpo { display: grid; gap: 10px; padding: 16px 15px 18px; }
.pal-cuerpo > strong { font: 600 1.25rem/1.1 var(--ff-font-heading); }
.pal-cuerpo em { font-style: normal; }
.pal-cuerpo p { margin: -5px 0 2px; font-size: .82rem; line-height: 1.4; }
.pal-cuadro { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 10px; padding: 12px; border-radius: var(--ui-radius); }
.pal-cuadro small { font-size: .76rem; }
.pal-cuadro b { grid-row: 2; font: 600 1.35rem/1.2 var(--ff-font-heading); }
.pal-cuadro span { grid-area: 1 / 2 / span 2; padding: 9px 14px; font-size: .82rem; font-weight: 700; border-radius: calc(var(--ui-radius) * .7); }
.pal-tabla { display: grid; gap: 8px; padding: 13px 12px; border-radius: var(--ui-radius); }
.pal-tabla i { height: 5px; border-radius: 9px; opacity: .5; }
.pal-tabla i:last-child { width: 64%; }
.pal-grupos { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 20px 28px; }
fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
legend { padding: 0 0 6px; color: var(--ui-label); font-size: .88rem; }
.pal-grupos label { display: flex; align-items: center; gap: 13px; min-height: 52px; margin: 0; color: var(--ui-text); font-size: .94rem; font-weight: 600; cursor: pointer; }
.pal-punto { position: relative; flex: none; width: 34px; height: 34px; overflow: hidden; border: 2px solid color-mix(in srgb, var(--ui-text) 32%, transparent); border-radius: 50%; }
.pal-punto input { position: absolute; inset: -10px; width: 60px; height: 60px; padding: 0; opacity: 0; cursor: pointer; }
.pal-grupos label:hover .pal-punto, .pal-punto:focus-within { border-color: var(--ui-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-accent) 24%, transparent); }
@media (max-width: 700px) {
  .pal { grid-template-columns: minmax(0, 1fr); }
  .pal-grupos { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
}
</style>
