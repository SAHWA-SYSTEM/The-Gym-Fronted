<script setup lang="ts">
/** Tamaño de letra, espacio, esquinas, tipografía y animaciones: cada opción se ve antes de elegirla. */
import { traducir } from '@/i18n/traducir';
import { computed } from 'vue';
import FfOpciones from '@/components/ui/FfOpciones.vue';

const props = defineProps<{ en: boolean; animaciones: boolean }>();
const escala = defineModel<string>('escala', { required: true });
const densidad = defineModel<string>('densidad', { required: true });
const bordes = defineModel<string>('bordes', { required: true });
const fuente = defineModel<string>('fuente', { required: true });
const emit = defineEmits<{ cambio: []; fuente: []; animaciones: [activas: boolean] }>();
const tx = (es: string, en: string) => (props.en ? traducir(es, en) : es);

const ESCALAS = computed(() => [
  { valor: 'pequeno', texto: tx('Pequeña', 'Small') }, { valor: 'normal', texto: tx('Normal', 'Normal') },
  { valor: 'grande', texto: tx('Grande', 'Large') }, { valor: 'extra', texto: tx('Muy grande', 'Extra large') },
]);
const DENSIDADES = computed(() => [
  { valor: 'compacto', texto: tx('Compacto', 'Compact') }, { valor: 'normal', texto: tx('Normal', 'Normal') }, { valor: 'espacioso', texto: tx('Amplio', 'Roomy') },
]);
const BORDES = computed(() => [
  { valor: '8px', texto: tx('Rectas', 'Square') }, { valor: '16px', texto: tx('Suaves', 'Soft') }, { valor: '24px', texto: tx('Redondas', 'Round') },
]);
const FUENTES = computed(() => [
  { valor: 'sahwa', texto: 'SAHWA' }, { valor: 'moderna', texto: tx('Moderna', 'Modern') },
  { valor: 'impacto', texto: tx('Impacto', 'Impact') }, { valor: 'sistema', texto: tx('Del equipo', 'Device') },
]);
</script>

<template>
  <div class="aj">
    <div id="row-escala" class="aj-fila">
      <div><h3>{{ tx('Tamaño de letra', 'Text size') }}</h3><p>{{ tx('Cambia el texto de todas las pantallas.', 'Changes the text on every screen.') }}</p></div>
      <FfOpciones v-model="escala" :etiqueta="tx('Tamaño de letra', 'Text size')" :opciones="ESCALAS" @cambio="emit('cambio')">
        <template #muestra="{ opcion }"><b :class="`aj-letra es-${opcion.valor}`">Aa</b></template>
      </FfOpciones>
    </div>
    <div id="row-fuente" class="aj-fila">
      <div><h3>{{ tx('Tipo de letra', 'Typeface') }}</h3><p>{{ tx('La letra de los títulos y números.', 'Used for headings and numbers.') }}</p></div>
      <FfOpciones v-model="fuente" :etiqueta="tx('Tipo de letra', 'Typeface')" :opciones="FUENTES" @cambio="emit('fuente')">
        <template #muestra="{ opcion }"><b :class="`aj-fuente es-${opcion.valor}`">Fit 123</b></template>
      </FfOpciones>
    </div>
    <div id="row-densidad" class="aj-fila">
      <div><h3>{{ tx('Espacio', 'Spacing') }}</h3><p>{{ tx('Cuánta información cabe en la pantalla.', 'How much fits on the screen.') }}</p></div>
      <FfOpciones v-model="densidad" :etiqueta="tx('Espacio', 'Spacing')" :opciones="DENSIDADES" @cambio="emit('cambio')">
        <template #muestra="{ opcion }"><span :class="`aj-lineas es-${opcion.valor}`"><i></i><i></i><i></i></span></template>
      </FfOpciones>
    </div>
    <div id="row-border-radius" class="aj-fila">
      <div><h3>{{ tx('Esquinas', 'Corners') }}</h3><p>{{ tx('La forma de cuadros y botones.', 'The shape of panels and buttons.') }}</p></div>
      <FfOpciones v-model="bordes" :etiqueta="tx('Esquinas', 'Corners')" :opciones="BORDES" @cambio="emit('cambio')">
        <template #muestra="{ opcion }"><span class="aj-esquina" :style="{ borderTopLeftRadius: opcion.valor }"></span></template>
      </FfOpciones>
    </div>
    <label id="row-animaciones" class="aj-fila aj-interruptor">
      <span><strong class="aj-titulo">{{ tx('Animaciones', 'Animations') }}</strong><small class="aj-nota">{{ tx('Movimientos al abrir ventanas y cambiar de pantalla.', 'Motion when opening dialogs and changing screens.') }}</small></span>
      <input id="input-animaciones" type="checkbox" role="switch" :checked="animaciones" @change="emit('animaciones', ($event.target as HTMLInputElement).checked)" />
      <i aria-hidden="true"></i>
    </label>
  </div>
</template>

<style scoped src="./ajustes.css"></style>
<style scoped>
.aj-letra { font-family: var(--ff-font-body); font-weight: 600; line-height: 1; }
.aj-letra.es-pequeno { font-size: 16px; }
.aj-letra.es-normal { font-size: 21px; }
.aj-letra.es-grande { font-size: 28px; }
.aj-letra.es-extra { font-size: 36px; }
.aj-fuente { font-size: 1.5rem; font-weight: 600; line-height: 1; white-space: nowrap; }
.aj-fuente.es-sahwa { font-family: 'Oswald', 'Arial Narrow', sans-serif; }
.aj-fuente.es-moderna { font-family: 'Space Grotesk', 'Inter', sans-serif; }
.aj-fuente.es-impacto { font-family: 'Anton', 'Arial Narrow', sans-serif; font-weight: 400; }
.aj-fuente.es-sistema { font-family: system-ui, sans-serif; }
.aj-lineas { display: grid; gap: 7px; width: 58px; }
.aj-lineas.es-compacto { gap: 3px; }
.aj-lineas.es-espacioso { gap: 12px; }
.aj-lineas i { height: 5px; border-radius: 9px; background: currentColor; opacity: .75; }
.aj-lineas i:nth-child(2) { width: 72%; }
.aj-esquina { width: 46px; height: 34px; margin: 8px 0 0 12px; border-top: 3px solid currentColor; border-left: 3px solid currentColor; }
</style>
