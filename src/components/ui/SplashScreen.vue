<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { tx } from '@/composables/useUiLang';
import { animarNubes } from './splashNubes';
import { sonarLogo } from '@/utils/sonidosNotificacion';
import { DURACION_SPLASH_MS, DURACION_SPLASH_REDUCIDA_MS, NOMBRE_S, NUBE, SALIDA_S } from './splashTiempos';
import { isNativeApp } from '@/pwa/serviceWorker';
import retrato from '@/assets/portada/apertura/apertura-retrato.webp';
import retratoAlto from '@/assets/portada/apertura/apertura-retrato-alto.webp';
import box from '@/assets/portada/apertura/apertura-box.webp';
import boxAlto from '@/assets/portada/apertura/apertura-box-alto.webp';
import clase from '@/assets/portada/apertura/apertura-clase.webp';
import claseAlto from '@/assets/portada/apertura/apertura-clase-alto.webp';

/**
 * Comienzo de la app instalada (PWA standalone o Capacitor), una vez por sesión: la nube de SAHWA se abre como ventana.
 * Sigue el icono con el que abre el teléfono y la nube que index.html pinta mientras carga (mismo tamaño y lugar), así
 * que no hay pantalla negra ni corte. Fuera del lienzo solo se animan transform y opacity. La app ya está montada detrás.
 *
 * Línea de tiempo (splashTiempos.ts, la misma del sonido NOTAS_ENTRADA):
 *  0.35 · 0.85 · 1.35 s  una nube por campanada, cada una con una foto que llena la pantalla
 *  1.90 s                SAHWA, letra por letra, con el acorde; la nube sube a su lugar
 *  2.45 s                la frase
 *  3.75–4.65 s           la nube se abre y deja ver la app
 */
const SESSION_KEY = 'ff-splash-shown';
const DURATION_MS = DURACION_SPLASH_MS;
const REDUCED_DURATION_MS = DURACION_SPLASH_REDUCIDA_MS;

const NOMBRE = 'SAHWA'.split('');
function esAppInstalada(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    isNativeApp() ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function yaSeMostro(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function esMovimientoReducido(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    document.documentElement?.dataset?.motion === 'off' ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

const visible = ref(esAppInstalada() && !yaSeMostro());
const reducido = ref(esMovimientoReducido());
/**
 * Mientras la app termina de montarse el equipo se congela un momento: la nube espera quieta y la animación, el
 * sonido y el reloj arrancan juntos cuando ya corre fluida (tres cuadros seguidos a tiempo, 2.5 s como máximo).
 */
const corre = ref(false);
let empezar: () => void = () => undefined;
const listo = new Promise<void>((r) => { empezar = r; });
// Una vez por sesión; respeta silencio, horario silencioso, movimiento reducido e interruptor.
// Si el WebView bloquea el autoplay, se desbloquea al primer toque/tecla.
if (visible.value) sonarLogo({ reducido: reducido.value, cuando: listo });
let timer: number | undefined;
let espera = 0;
const lienzo = ref<HTMLCanvasElement | null>(null);
let detener: (() => void) | undefined;
/** Se piden desde ya, solo si el comienzo se va a ver. */
const cargar = (url: string) => Object.assign(new Image(), { decoding: 'async', src: url });
const fotos = visible.value
  ? (window.innerHeight > window.innerWidth ? [retratoAlto, boxAlto, claseAlto] : [retrato, box, clase]).map(cargar)
  : [];

const omitir = () => {
  if (!visible.value) return;
  if (timer !== undefined) window.clearTimeout(timer);
  detener?.();
  visible.value = false;
};

onMounted(() => {
  if (!visible.value) return;
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // modo privado: se mostrará en cada apertura, sin más efecto
  }
  const arrancar = () => {
    if (!visible.value || corre.value) return;
    corre.value = true;
    empezar();
    if (lienzo.value) detener = animarNubes(lienzo.value, fotos, reducido.value);
    timer = window.setTimeout(() => {
      detener?.();
      visible.value = false;
    }, reducido.value ? REDUCED_DURATION_MS : DURATION_MS);
  };
  if (reducido.value) return arrancar();
  let previo = 0;
  let seguidos = 0;
  const limite = performance.now() + 2500;
  const medir = (ms: number) => {
    seguidos = previo && ms - previo < 50 ? seguidos + 1 : 0;
    previo = ms;
    if (seguidos >= 3 || performance.now() > limite) arrancar();
    else espera = requestAnimationFrame(medir);
  };
  espera = requestAnimationFrame(medir);
});

onUnmounted(() => {
  cancelAnimationFrame(espera);
  detener?.();
  if (timer !== undefined) window.clearTimeout(timer);
});
</script>

<template>
  <div v-if="visible" class="ff-splash" :class="{ reduced: reducido, espera: !corre }" role="presentation" aria-hidden="true" :style="{ '--entra': NOMBRE_S + 's', '--sale': SALIDA_S + 's' }" @click="omitir">
    <canvas ref="lienzo"></canvas>
    <div class="marca">
      <svg class="nube" viewBox="0 0 24 24"><path fill="currentColor" :d="NUBE" /></svg>
      <div class="nombre"><span v-for="(c, i) in NOMBRE" :key="i"><b :style="{ '--i': i }">{{ c }}</b></span></div>
      <p class="frase">{{ tx('Un gimnasio o cien, en cualquier parte del mundo', 'One gym or a hundred, anywhere in the world') }}</p>
    </div>
  </div>
</template>

<style scoped>
.ff-splash {
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  /* Alto del nombre y ancho de la nube: de aquí salen todas las posiciones. */
  --alto: min(33vw, 42vh);
  --nube: min(26vw, 17vh);
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  overflow: hidden;
  color: white;
}
/* Esperando a la app: todo en su primer cuadro, la nube sobre el fondo. */
.espera { background: var(--ld-tinta); }
.espera * { animation-play-state: paused !important; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.marca { position: absolute; inset: 0; animation: sp-irse 0.26s ease-in calc(var(--sale) - 0.1s) forwards; }

/* La nube empieza justo en el centro, donde la deja index.html. */
.nube {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--nube);
  height: var(--nube);
  margin: calc(var(--nube) / -2) 0 0 calc(var(--nube) / -2);
  transform: translateY(calc(var(--alto) * -0.52 - var(--nube) * 0.4));
  animation: sp-late 0.5s ease 0.35s 3, sp-nube 0.75s var(--ease) calc(var(--entra) - 0.1s) backwards;
}
.nombre {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(50% - var(--alto) * 0.5);
  display: flex;
  justify-content: center;
  font: 400 var(--alto) / 1.16 var(--ff-font-display);
}
/* Cada letra sube desde detrás de su propia línea. */
.nombre span { overflow: hidden; padding: 0 0.012em; }
.nombre b { display: block; font-weight: 400; animation: sp-letra 0.75s var(--ease) calc(var(--entra) + var(--i) * 0.065s) both; }
.frase {
  position: absolute;
  left: 24px;
  right: 24px;
  top: calc(50% + var(--alto) * 0.68);
  margin: 0 auto;
  max-width: 24ch;
  text-align: center;
  text-wrap: balance;
  font: 600 clamp(1.1rem, 4.6vw, 1.5rem) / 1.35 var(--ff-font-body);
  animation: sp-sube 0.7s var(--ease) calc(var(--entra) + 0.55s) both;
}
@media (min-aspect-ratio: 1/1) { .frase { max-width: none; } }

@keyframes sp-late { 35% { transform: scale(1.16); } from, to { transform: none; } }
@keyframes sp-nube { from { transform: none; } }
@keyframes sp-letra { from { transform: translateY(112%); } }
@keyframes sp-sube { from { opacity: 0; transform: translateY(0.9em); } }
@keyframes sp-irse { to { opacity: 0; transform: scale(1.12); } }
@keyframes sp-salir { to { opacity: 0; } }

/* Movimiento reducido: la imagen final quieta y salida corta */
.ff-splash.reduced { animation: sp-salir 0.3s ease 0.6s both; }
.ff-splash.reduced * { animation: none !important; }
</style>
