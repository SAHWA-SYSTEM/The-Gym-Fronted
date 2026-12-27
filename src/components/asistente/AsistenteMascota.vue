<script setup lang="ts">
/**
 * Fito, la mascota del asistente: un robot entrenador cuyos audífonos son discos de pesas. Sus colores salen del tema.
 * `animo` es lo que está haciendo (escuchar, pensar, hablar) y `gesto` lo que siente por lo que se platicó; se pueden
 * combinar: habla con cara triste, celebra mostrando músculo… `ocio` es lo que hace solo cuando nadie le habla.
 * Con el mouse, sus ojos siguen el puntero.
 */
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue';
import type { GestoFito, OcioFito } from '@/composables/useAsistente';

export type AnimoMascota = 'reposo' | 'escucha' | 'piensa' | 'habla';
const props = withDefaults(defineProps<{ animo?: AnimoMascota; gesto?: GestoFito | null; ocio?: OcioFito | null; busto?: boolean }>(), { animo: 'reposo', gesto: null, ocio: null, busto: false });
const id = useId();
const u = (n: string) => `url(#${id}-${n})`;

/** Lo que hace solo, únicamente si no está platicando ni sintiendo algo. */
const solo = computed(() => (props.animo === 'reposo' && !props.gesto ? props.ocio : null));
const ojos = computed(() => {
  if (solo.value === 'duerme' || solo.value === 'estira') return 'cerrados';
  if (solo.value === 'baila') return 'felices';
  if (props.animo === 'escucha' || props.animo === 'piensa') return 'abiertos';
  if (props.gesto === 'saluda' || props.gesto === 'adios' || props.gesto === 'feliz' || props.gesto === 'risa' || props.gesto === 'fuerza') return 'felices';
  return props.gesto === 'amor' ? 'corazon' : props.gesto === 'guino' ? 'guino' : 'abiertos';
});
const boca = computed(() => {
  if (solo.value === 'estira' || solo.value === 'despierta' || solo.value === 'vuela') return 'o';
  if (solo.value === 'pesas') return 'chueca';
  if (solo.value === 'baila') return 'abierta';
  if (props.animo === 'habla') return 'habla';
  if (props.animo === 'piensa') return 'chueca';
  if (props.animo === 'escucha') return 'sonrisa';
  return ({ risa: 'abierta', fuerza: 'abierta', amor: 'abierta', saluda: 'abierta', triste: 'triste', sorpresa: 'o', duda: 'chueca' } as Record<string, string>)[props.gesto ?? ''] ?? 'sonrisa';
});

/* Mirada: solo con mouse y sin reducir movimiento. */
const svg = ref<SVGSVGElement | null>(null);
let cuadro = 0;
function seguir(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || cuadro) return;
  cuadro = requestAnimationFrame(() => {
    cuadro = 0;
    const c = svg.value?.getBoundingClientRect();
    if (!c?.width) return;
    const x = e.clientX - (c.left + c.width / 2);
    const y = e.clientY - (c.top + c.height * 0.38);
    const d = Math.hypot(x, y) || 1;
    const f = Math.min(1, d / 160) / d;
    svg.value?.style.setProperty('--mx', `${(x * f * 5).toFixed(1)}px`);
    svg.value?.style.setProperty('--my', `${(y * f * 4).toFixed(1)}px`);
  });
}
/* Parpadeo, miradas y «zzz» van con reloj y no con animaciones sin fin: en reposo el dibujo no se repinta (batería). */
const parpadea = ref(false);
const zetas = ref(1);
let reloj = 0;
let latido = 0;
function vivir() {
  latido++;
  if (solo.value === 'duerme') { zetas.value = (zetas.value % 3) + 1; reloj = window.setTimeout(vivir, 800); return; }
  parpadea.value = !parpadea.value;
  if (!parpadea.value && latido % 6 === 0) {
    svg.value?.style.setProperty('--mx', `${[-6, 0, 6, 0][(latido / 6) % 4]}px`);
    svg.value?.style.setProperty('--my', '0px');
  }
  reloj = window.setTimeout(vivir, parpadea.value ? 130 : 2200 + Math.random() * 2600);
}
watch(solo, () => { if (reloj) { window.clearTimeout(reloj); parpadea.value = true; vivir(); } });
onMounted(() => {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  window.addEventListener('pointermove', seguir, { passive: true });
  reloj = window.setTimeout(vivir, 1500);
});
onUnmounted(() => { window.clearTimeout(reloj); window.removeEventListener('pointermove', seguir); cancelAnimationFrame(cuadro); });
</script>

<template>
  <svg ref="svg" class="fito" :class="[`fito--${animo}`, gesto && animo !== 'escucha' && animo !== 'piensa' ? `es-${gesto}` : '', solo ? `solo-${solo}` : '', { parpadea }]" :viewBox="busto ? '26 13 168 136' : '0 0 220 262'" aria-hidden="true">
    <defs>
      <radialGradient :id="`${id}-casco`" cx=".36" cy=".2" r=".95"><stop class="t-blanco" offset="0" /><stop class="t-casco" offset=".5" /><stop class="t-casco-sombra" offset="1" /></radialGradient>
      <linearGradient :id="`${id}-disco`" x1="0" y1="0" x2="0" y2="1"><stop class="t-disco-luz" offset="0" /><stop class="t-disco" offset=".45" /><stop class="t-disco-sombra" offset="1" /></linearGradient>
      <linearGradient :id="`${id}-visor`" x1=".3" y1="0" x2=".6" y2="1"><stop class="t-visor-luz" offset="0" /><stop class="t-visor" offset=".75" /></linearGradient>
      <radialGradient :id="`${id}-rubor`"><stop class="t-rubor" offset="0" /><stop class="t-rubor-fin" offset="1" /></radialGradient>
      <clipPath :id="`${id}-cara`"><rect x="50" y="46" width="100" height="66" rx="31" /></clipPath>
    </defs>

    <ellipse v-if="!busto" class="f-sombra" cx="110" cy="253" rx="46" ry="6" />
    <g class="f-todo">
      <g v-if="!busto" class="f-cuerpo">
        <!-- Piernas: short, pierna, calceta y tenis -->
        <g v-for="x in [95, 125]" :key="x" :transform="`translate(${x} 204)`"><g class="f-pierna" :class="x < 110 ? 'f-pierna--izq' : 'f-pierna--der'">
          <path class="f-hueso" d="M0 8v24" />
          <path class="f-calceta" d="M0 26v7" />
          <path class="f-short" d="M0 2v11" />
          <g :transform="x < 110 ? 'scale(-1 1)' : undefined">
            <path :fill="u('disco')" d="M-9 30c4 2 9 2 12 0 5 4 9 6 14 7 4 1 6 3 6 7H-9Z" />
            <path class="f-cinta" d="m2 34 4-2M7 37l4-2.500" />
            <path class="f-suela" d="M-7 45.5h28" />
          </g>
        </g></g>
        <!-- Torso con playera -->
        <path class="f-cuello" d="M100 132h20v16h-20Z" />
        <path :fill="u('disco')" d="M86 142c5 7 14 10 24 10s19-3 24-10c13 1 22 10 21 23l-3 34c-1 9-14 13-42 13s-41-4-42-13l-3-34c-1-13 8-22 21-23Z" />
        <path class="f-pantaloncillo" d="M68.500 197c10 4 24 6 41.500 6s31.500-2 41.500-6l-.700 8c-1 9-14 13-40.800 13s-39.800-4-40.800-13Z" />
        <path class="f-escote" d="M85 142.500c5 8 14 12 25 12s20-4 25-12" />
        <path class="f-luz" d="M72 166c0-6 3-10 8-12" />
        <circle class="f-insignia" cx="110" cy="176" r="14" />
        <path class="f-rayo" d="m113 165-11 13h7l-2.500 9.500 11-13h-7Z" />
      </g>

      <g transform="translate(10 9)"><g class="f-cabeza">
        <!-- Discos -->
        <g class="f-disco"><rect :fill="u('disco')" x="19" y="54" width="14" height="46" rx="7" /><rect :fill="u('disco')" x="28" y="42" width="21" height="70" rx="10.5" /><path class="f-filo" d="M33.5 53v26" /></g>
        <g class="f-disco"><rect :fill="u('disco')" x="167" y="54" width="14" height="46" rx="7" /><rect :fill="u('disco')" x="151" y="42" width="21" height="70" rx="10.5" /><path class="f-filo" d="M157 53v26" /></g>
        <!-- Casco -->
        <path :fill="u('casco')" d="M100 14c42 0 62 22 62 60s-20 60-62 60-62-22-62-60 20-60 62-60Z" />
        <!-- Banda de entrenar -->
        <path :fill="u('disco')" d="M45.5 43C54 23 72 14 100 14s46 9 54.5 29C139 36.5 121 33.5 100 33.5S61 36.5 45.5 43Z" />
        <path class="f-brillo" d="M62 31c7-6 16-9 27-10" />
        <!-- Pantalla -->
        <rect class="f-marco" x="47" y="43" width="106" height="72" rx="34" />
        <rect :fill="u('visor')" x="50" y="46" width="100" height="66" rx="31" />
        <g :clip-path="u('cara')">
          <path class="f-cristal" d="M112 40h26l-30 76H82Z" />
          <g class="f-cara">
            <ellipse class="f-rubor" :fill="u('rubor')" cx="65" cy="92" rx="11" ry="7.5" /><ellipse class="f-rubor" :fill="u('rubor')" cx="135" cy="92" rx="11" ry="7.5" />
            <path class="f-ceja f-ceja--izq" d="M69 58q9-5 17-1" /><path class="f-ceja f-ceja--der" d="M114 57q8-4 17 1" />
            <g v-if="ojos === 'abiertos'" class="f-ojos">
              <g class="f-parpado"><rect class="f-ojo" x="69" y="62" width="17" height="25" rx="8.5" /><rect class="f-ojo" x="114" y="62" width="17" height="25" rx="8.5" />
                <circle class="f-chispa" cx="81" cy="68.5" r="3.2" /><circle class="f-chispa" cx="126" cy="68.5" r="3.2" /><circle class="f-chispa" cx="74.5" cy="80" r="1.7" /><circle class="f-chispa" cx="119.5" cy="80" r="1.7" /></g>
            </g>
            <g v-else-if="ojos === 'corazon'" class="f-corazones"><path v-for="x in [77.5, 122.5]" :key="x" class="f-ojo" :transform="`translate(${x} 75)`" d="M0 11C-9 5-12 0-11-5c1-5 8-7 11-1 3-6 10-4 11 1C12 0 9 5 0 11Z" /></g>
            <path v-else-if="ojos === 'cerrados'" class="f-arco" d="M68 74q9.5 9 19 0M113 74q9.5 9 19 0" />
            <template v-else>
              <path class="f-arco" d="M68 78q9.5-14 19 0" />
              <path v-if="ojos === 'felices'" class="f-arco" d="M113 78q9.5-14 19 0" />
              <g v-else><rect class="f-ojo" x="114" y="62" width="17" height="25" rx="8.5" /><circle class="f-chispa" cx="126" cy="68.5" r="3.2" /></g>
            </template>
            <path v-if="boca === 'sonrisa'" class="f-boca" d="M90 94q10 8.5 20 0" />
            <path v-else-if="boca === 'triste'" class="f-boca" d="M91 99q9-7.5 18 0" />
            <path v-else-if="boca === 'chueca'" class="f-boca" d="M92 97q5-4 9-1t8-2" />
            <ellipse v-else-if="boca === 'o'" class="f-ojo" cx="100" cy="97" rx="5" ry="6" />
            <g v-else class="f-hablar"><path class="f-ojo" d="M88 92.5q12 2.5 24 0c1.5 0 2 1 1.7 2.2C112 101.5 107 105 100 105s-12-3.5-13.7-10.3c-.300-1.2.200-2.2 1.7-2.2Z" /><path class="f-lengua" d="M93 101.5c2-2.3 4.5-3.3 7-3.3s5 1 7 3.3c-2 1.7-4.3 2.5-7 2.5s-5-.800-7-2.5Z" /></g>
          </g>
        </g>
        <path class="f-cristal-filo" d="M126 51c10 2 17 9 19 19" />
      </g></g>
      <!-- Brazos con codo, al frente: al levantarlos no se esconden detrás de la cabeza -->
      <template v-if="!busto">
        <g v-for="lado in (['izq', 'der'] as const)" :key="lado" :transform="lado === 'izq' ? 'translate(71 161)' : 'translate(149 161)'"><g class="f-brazo" :class="`f-brazo--${lado}`">
          <path class="f-hueso" d="M0 0v23" />
          <path class="f-manga" d="M0 0v9" />
          <g transform="translate(0 23)"><g class="f-ante" :class="`f-ante--${lado}`">
            <path class="f-hueso" d="M0 0v17" />
            <path class="f-munequera" d="M0 14v4" />
            <g v-if="solo === 'pesas' && lado === 'der'" class="f-pesa"><path d="M-17 28h34" /><rect :fill="u('disco')" x="-24" y="17" width="9" height="22" rx="4" /><rect :fill="u('disco')" x="15" y="17" width="9" height="22" rx="4" /></g>
            <circle class="f-guante" cx="0" cy="27" r="10" /><circle class="f-guante" :cx="lado === 'izq' ? 8 : -8" cy="22" r="4.200" />
          </g></g>
        </g></g>
      </template>
      <!-- Señales alrededor -->
      <g v-if="animo === 'piensa'" class="f-ideas"><circle cx="178" cy="38" r="3.5" /><circle cx="188" cy="26" r="5" /><circle cx="201" cy="11" r="6.5" /></g>
      <g v-else-if="animo === 'escucha'" class="f-ondas"><path d="M197 66q8 15 0 30" /><path d="M23 66q-8 15 0 30" /></g>
      <g v-if="solo === 'duerme' && !busto" class="f-zzz"><path d="M170 40h12l-12 14h12" /><path v-if="zetas > 1" d="M188 20h9l-9 11h9" /><path v-if="zetas > 2" d="M203 6h7l-7 8h7" /></g>
    </g>
  </svg>
</template>

<style scoped>
.fito {
  --f-disco: var(--ui-primary); --f-luz: color-mix(in srgb, var(--ui-accent) 42%, #fff); --mx: 0px; --my: 0px;
  display: block; width: 100%; height: auto; overflow: visible;
  /* Respira la imagen entera: lo mueve la tarjeta gráfica, sin repintar */
  transform-origin: 50% 100%; animation: f-respira 3.4s ease-in-out infinite; will-change: transform;
}
.fito g, .fito rect, .fito path, .fito ellipse, .fito circle { transform-box: fill-box; }
/* Hombro, codo y cadera giran sobre su propio origen */
.fito .f-brazo, .fito .f-ante, .fito .f-pierna { transform-box: view-box; transform-origin: 0 0; }
.t-blanco { stop-color: #fff; }
.t-casco { stop-color: color-mix(in srgb, var(--ui-primary) 6%, color-mix(in srgb, #fff 96%, #000)); }
.t-casco-sombra { stop-color: color-mix(in srgb, var(--ui-primary) 34%, color-mix(in srgb, #fff 73%, #000)); }
.t-disco-luz { stop-color: color-mix(in srgb, var(--f-disco) 68%, #fff); }
.t-disco { stop-color: var(--f-disco); }
.t-disco-sombra { stop-color: color-mix(in srgb, var(--f-disco) 58%, #000); }
.t-visor { stop-color: color-mix(in srgb, var(--ui-primary) 8%, color-mix(in srgb, #fff 3%, #000)); }
.t-visor-luz { stop-color: color-mix(in srgb, var(--ui-primary) 26%, color-mix(in srgb, #fff 9%, #000)); }
.t-rubor { stop-color: var(--f-disco); stop-opacity: .75; }
.t-rubor-fin { stop-color: var(--f-disco); stop-opacity: 0; }

.f-sombra { fill: #000; opacity: .3; }
.f-hueso { fill: none; stroke: color-mix(in srgb, var(--ui-primary) 16%, color-mix(in srgb, #fff 87%, #000)); stroke-width: 12.5; stroke-linecap: round; }
.f-guante { fill: color-mix(in srgb, var(--ui-primary) 9%, color-mix(in srgb, #fff 95%, #000)); }
.f-manga, .f-short, .f-calceta, .f-munequera, .f-suela, .f-cinta, .f-escote, .f-luz, .f-pesa path { fill: none; stroke-linecap: round; }
.f-manga { stroke: color-mix(in srgb, var(--f-disco) 90%, #000); stroke-width: 19; }
.f-munequera { stroke: var(--f-disco); stroke-width: 14.5; stroke-linecap: butt; }
.f-short { stroke: color-mix(in srgb, var(--f-disco) 44%, #000); stroke-width: 24; stroke-linecap: butt; }
.f-pantaloncillo { fill: color-mix(in srgb, var(--f-disco) 44%, #000); }
.f-calceta { stroke: #fff; stroke-width: 14.5; stroke-linecap: butt; }
.f-suela { stroke: #fff; stroke-width: 5; }
.f-cinta { stroke: #fff; stroke-width: 2.2; opacity: .85; }
.f-cuello { fill: color-mix(in srgb, var(--ui-primary) 22%, color-mix(in srgb, #fff 34%, #000)); }
.f-escote { stroke: #fff; stroke-width: 3; opacity: .7; }
.f-luz { stroke: #fff; stroke-width: 4; opacity: .4; }
.f-insignia { fill: #fff; }
.f-rayo { fill: var(--f-disco); }
.f-pesa path { stroke: color-mix(in srgb, #fff 62%, #000); stroke-width: 5; }
.f-zzz path { fill: none; stroke: var(--ui-accent); stroke-width: 3.6; stroke-linecap: round; stroke-linejoin: round; }
.f-filo { stroke: #fff; stroke-width: 3; stroke-linecap: round; opacity: .4; }
.f-brillo { fill: none; stroke: #fff; stroke-width: 4; stroke-linecap: round; opacity: .55; }
.f-marco { fill: color-mix(in srgb, var(--ui-primary) 30%, color-mix(in srgb, #fff 56%, #000)); opacity: .55; }
.f-cristal { fill: #fff; opacity: .05; }
.f-cristal-filo { fill: none; stroke: #fff; stroke-width: 3; stroke-linecap: round; opacity: .3; }
.f-ojo, .f-ideas circle { fill: var(--f-luz); }
.f-chispa { fill: #fff; }
.f-lengua { fill: var(--f-disco); }
.f-arco, .f-boca, .f-ceja, .f-ondas path { fill: none; stroke: var(--f-luz); stroke-linecap: round; stroke-linejoin: round; }
.f-arco { stroke-width: 6.5; }
.f-boca { stroke-width: 4; }
.f-ceja { stroke-width: 3.2; opacity: .8; transform-origin: center; transition: transform .3s ease; }
.f-ondas path { stroke: var(--ui-accent); stroke-width: 4; transform-origin: center; animation: f-onda 1.1s ease-out infinite; }

/* Vida propia: respira, parpadea y voltea de vez en cuando */
.f-todo { transform-origin: 50% 100%; }
.f-cabeza { transform-origin: 50% 92%; transition: transform .45s cubic-bezier(.3, 1.5, .5, 1); }
.f-cara { transform: translate(var(--mx), var(--my)); transition: transform .18s ease-out; }
.f-ojos, .f-parpado { transform-origin: center; }
.f-parpado { transition: transform .07s ease; }
.fito.parpadea .f-parpado { transform: scaleY(.07); }
.f-rubor { opacity: .55; transition: opacity .3s ease; }
.f-brazo, .f-ante { transition: transform .45s cubic-bezier(.3, 1.4, .5, 1); }
.f-pierna { transition: transform .3s ease; }
/* Postura: --hi/--ci = hombro y codo izquierdos, --hd/--cd = derechos (0 = colgando) */
.fito { --hi: 24deg; --ci: -18deg; --hd: -24deg; --cd: 18deg; }
.f-brazo--izq { transform: rotate(var(--hi)); }
.f-ante--izq { transform: rotate(var(--ci)); }
.f-brazo--der { transform: rotate(var(--hd)); }
.f-ante--der { transform: rotate(var(--cd)); }
.f-disco, .f-hablar { transform-origin: center; }
.f-hablar { transform-origin: 50% 10%; }

/* Lo que hace */
.fito--escucha { --hd: -112deg; --cd: -76deg; }
.fito--escucha .f-cabeza { transform: rotate(6deg); }
.fito--escucha .f-ceja { transform: translateY(-3px); }
.fito--escucha .f-disco { animation: f-disco 1.1s ease-in-out infinite; }
.fito--piensa { --hi: -14deg; --ci: -146deg; }
.fito--piensa .f-cabeza { transform: rotate(-5deg); }
.fito--piensa .f-ojos { transform: translate(6px, -6px); }
.fito--piensa .f-ceja--der { transform: translateY(-4px) rotate(8deg); }
.fito--piensa .f-ideas circle { animation: f-idea 1.3s ease-in-out infinite; }
.f-ideas circle:nth-child(2) { animation-delay: .18s !important; }
.f-ideas circle:nth-child(3) { animation-delay: .36s !important; }
.fito--habla .f-cabeza { animation: f-platica 3.1s ease-in-out infinite; }
.fito--habla .f-hablar { animation: f-habla .92s linear infinite; }
.fito--habla .f-brazo--izq { animation: f-hombro-izq 2.3s ease-in-out infinite; }
.fito--habla .f-ante--izq { animation: f-codo-izq 2.3s ease-in-out infinite; }
.fito--habla .f-brazo--der { animation: f-hombro-der 2.9s ease-in-out infinite; }
.fito--habla .f-ante--der { animation: f-codo-der 2.9s ease-in-out infinite; }

/* Lo que siente */
.es-saluda, .es-adios { --hd: -104deg; --cd: -62deg; }
.es-saluda .f-cabeza, .es-adios .f-cabeza { transform: rotate(-5deg); }
.es-saluda .f-ante--der, .es-adios .f-ante--der { animation: f-saluda .4s ease-in-out 9 alternate .3s; }
.es-feliz .f-rubor, .es-amor .f-rubor, .es-risa .f-rubor, .es-guino .f-rubor, .solo-baila .f-rubor { opacity: 1; }
.es-feliz { --hi: 122deg; --ci: 34deg; --hd: -122deg; --cd: -34deg; }
.es-feliz .f-todo { animation: f-brinca .5s ease-out 3; }
.es-risa { --hi: 34deg; --ci: -112deg; --hd: -34deg; --cd: 112deg; }
.es-risa .f-todo { animation: f-rie .24s ease-in-out 8; }
.es-risa .f-cabeza { transform: rotate(7deg); }
.es-guino { --hd: -58deg; --cd: -92deg; }
.es-guino .f-cabeza { transform: rotate(6deg); }
.es-guino .f-ceja--der { transform: translateY(-4px); }
.es-amor { --hi: 22deg; --ci: -118deg; --hd: -22deg; --cd: 118deg; }
.es-amor .f-corazones { transform-origin: center; animation: f-latido .8s ease-in-out infinite; }
.es-triste { --hi: 6deg; --ci: -4deg; --hd: -6deg; --cd: 4deg; }
.es-triste .f-cabeza { transform: translateY(3px) rotate(-4deg); }
.es-triste .f-ceja--izq { transform: rotate(-20deg); }
.es-triste .f-ceja--der { transform: rotate(20deg); }
.es-triste .f-cara { transform: translate(var(--mx), 3px); }
.es-sorpresa, .solo-despierta { --hi: 78deg; --ci: 64deg; --hd: -78deg; --cd: -64deg; }
.es-sorpresa .f-ceja, .solo-despierta .f-ceja, .solo-vuela .f-ceja { transform: translateY(-5px); }
.es-sorpresa .f-parpado, .solo-despierta .f-parpado, .solo-vuela .f-parpado { transform: scale(1.12); }
.es-duda { --hd: -62deg; --cd: -40deg; --hi: 62deg; --ci: 40deg; }
.es-duda .f-cabeza { transform: rotate(9deg); }
.es-duda .f-ceja--izq { transform: translateY(-5px) rotate(-6deg); }
.es-fuerza { --hi: 98deg; --ci: 98deg; --hd: -98deg; --cd: -98deg; }
.es-fuerza .f-ante--izq { animation: f-musculo-izq .5s ease-in-out 6 alternate .4s; }
.es-fuerza .f-ante--der { animation: f-musculo-der .5s ease-in-out 6 alternate .4s; }

/* Lo que hace solo */
.solo-camina-izq .f-todo, .solo-camina-der .f-todo { animation: f-trote .34s ease-in-out infinite; }
.solo-camina-izq .f-cabeza { transform: rotate(-4deg); }
.solo-camina-der .f-cabeza { transform: rotate(4deg); }
.solo-camina-izq .f-cara { transform: translate(-9px, 1px); }
.solo-camina-der .f-cara { transform: translate(9px, 1px); }
:is(.solo-camina-izq, .solo-camina-der) .f-pierna--izq, :is(.solo-camina-izq, .solo-camina-der) .f-brazo--der { animation: f-zancada-a .68s ease-in-out infinite; }
:is(.solo-camina-izq, .solo-camina-der) .f-pierna--der, :is(.solo-camina-izq, .solo-camina-der) .f-brazo--izq { animation: f-zancada-b .68s ease-in-out infinite; }
.solo-mira .f-cabeza { animation: f-voltea 3.2s ease-in-out; }
.solo-mira .f-pierna--der { animation: f-taconea .4s ease-in-out 7; }
.solo-mira { --hi: 42deg; --ci: -98deg; --hd: -42deg; --cd: 98deg; }
.solo-estira { --hi: 156deg; --ci: 12deg; --hd: -156deg; --cd: -12deg; }
.solo-estira .f-todo { animation: f-estira 3s ease-in-out; }
.solo-pesas { --hd: -30deg; }
.solo-pesas .f-ante--der { animation: f-curl 1.1s ease-in-out infinite; }
.solo-pesas .f-cabeza { transform: rotate(5deg); }
.solo-baila .f-todo { animation: f-baila .95s ease-in-out infinite; }
.solo-baila .f-brazo--izq { animation: f-baila-izq .95s ease-in-out infinite; }
.solo-baila .f-brazo--der { animation: f-baila-der .95s ease-in-out infinite; }
.solo-duerme { --hi: 10deg; --ci: -6deg; --hd: -10deg; --cd: 6deg; }
.fito.solo-duerme { animation-duration: 5.4s; }
.solo-duerme .f-cabeza { transform: translateY(5px) rotate(9deg); transition-duration: 1.2s; }
.solo-duerme .f-ceja { opacity: 0; }
.solo-vuela { --hi: 142deg; --ci: 22deg; --hd: -142deg; --cd: -22deg; }
.solo-vuela .f-sombra { opacity: 0; }
.solo-vuela .f-todo { animation: f-cuelga .7s ease-in-out infinite; transform-origin: 50% 0; }
.solo-vuela .f-pierna--izq { animation: f-patalea .3s ease-in-out infinite alternate; }
.solo-vuela .f-pierna--der { animation: f-patalea .3s ease-in-out -.15s infinite alternate-reverse; }

@keyframes f-respira { 50% { transform: translateY(-3px) scale(1.012, .992); } }
@keyframes f-disco { 50% { transform: scale(1.14, 1.05); } }
@keyframes f-onda { from { opacity: 0; transform: scale(.7); } 40% { opacity: 1; } to { opacity: 0; transform: scale(1.25); } }
@keyframes f-idea { 0%, 100% { opacity: .2; } 50% { opacity: 1; } }
@keyframes f-habla { 0%, 100% { transform: scale(.8, .3); } 12% { transform: scale(1, 1); } 25% { transform: scale(.7, .75); } 37% { transform: scale(.95, .35); } 52% { transform: scale(1.05, 1.1); } 66% { transform: scale(.85, .5); } 80% { transform: scale(.72, .9); } 90% { transform: scale(.9, .2); } }
@keyframes f-platica { 0%, 100% { transform: rotate(-2deg); } 22% { transform: rotate(3deg) translateY(-1px); } 48% { transform: rotate(0) translateY(2px); } 74% { transform: rotate(-4deg); } }
@keyframes f-hombro-izq { 0%, 100% { transform: rotate(24deg); } 35% { transform: rotate(50deg); } 60% { transform: rotate(38deg); } }
@keyframes f-codo-izq { 0%, 100% { transform: rotate(-18deg); } 35% { transform: rotate(52deg); } 60% { transform: rotate(18deg); } }
@keyframes f-hombro-der { 0%, 30%, 100% { transform: rotate(-24deg); } 58% { transform: rotate(-54deg); } 78% { transform: rotate(-40deg); } }
@keyframes f-codo-der { 0%, 30%, 100% { transform: rotate(18deg); } 58% { transform: rotate(-60deg); } 78% { transform: rotate(-22deg); } }
@keyframes f-saluda { from { transform: rotate(-88deg); } to { transform: rotate(-34deg); } }
@keyframes f-brinca { 40% { transform: translateY(-11px) scale(.98, 1.03); } 80% { transform: scale(1.03, .97); } }
@keyframes f-rie { 50% { transform: translateY(-3px) rotate(1.2deg); } }
@keyframes f-latido { 50% { transform: scale(1.14); } }
@keyframes f-musculo-izq { to { transform: rotate(124deg); } }
@keyframes f-musculo-der { to { transform: rotate(-124deg); } }
@keyframes f-trote { 50% { transform: translateY(-4px); } }
@keyframes f-zancada-a { 0%, 100% { transform: rotate(24deg); } 50% { transform: rotate(-24deg); } }
@keyframes f-zancada-b { 0%, 100% { transform: rotate(-24deg); } 50% { transform: rotate(24deg); } }
@keyframes f-voltea { 0%, 100% { transform: none; } 18%, 40% { transform: translateX(-6px) rotate(-7deg); } 58%, 82% { transform: translateX(6px) rotate(7deg); } }
@keyframes f-taconea { 50% { transform: rotate(-9deg) translateY(-3px); } }
@keyframes f-estira { 0%, 100% { transform: none; } 35%, 70% { transform: scale(.96, 1.06); } }
@keyframes f-curl { 0%, 100% { transform: rotate(12deg); } 50% { transform: rotate(-118deg); } }
@keyframes f-baila { 0%, 100% { transform: translateX(-6px) rotate(-4deg); } 25%, 75% { transform: translateY(-5px); } 50% { transform: translateX(6px) rotate(4deg); } }
@keyframes f-baila-izq { 0%, 100% { transform: rotate(118deg); } 50% { transform: rotate(48deg); } }
@keyframes f-baila-der { 0%, 100% { transform: rotate(-48deg); } 50% { transform: rotate(-118deg); } }
@keyframes f-cuelga { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes f-patalea { from { transform: rotate(-20deg); } to { transform: rotate(20deg); } }
@media (prefers-reduced-motion: reduce) { .fito, .fito * { animation: none !important; transition: none; } }
</style>
