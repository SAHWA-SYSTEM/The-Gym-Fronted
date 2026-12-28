<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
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
 * Comienzo de la app instalada (PWA standalone o Capacitor), una vez por sesión. Sigue el icono con el que abre el
 * teléfono y la nube que index.html pinta mientras carga (mismo tamaño y lugar), así que no hay pantalla negra ni corte.
 * Fuera del lienzo solo se animan transform y opacity. La app ya está montada detrás.
 *
 * Línea de tiempo (splashTiempos.ts, la misma de la música en sonidoEntrada.ts):
 *  0.00 s                la nube del logo toma impulso
 *  0.35 · 0.95 · 1.55 s  un golpe por foto: la primera sale de la nube del logo, las otras de lugares distintos
 *  2.15 s                SAHWA, con dos pasadas de color por letra, y la nube cae rebotando sobre el nombre
 *  2.60 s                la frase
 *  4.00–4.90 s           la nube del logo crece, se abre y deja ver la app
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
const logo = ref<HTMLElement | null>(null);
let detener: (() => void) | undefined;
/** Se piden desde ya, solo si el comienzo se va a ver. */
const cargar = (url: string) => Object.assign(new Image(), { decoding: 'async', src: url });
const fotos = visible.value
  ? (window.innerHeight > window.innerWidth ? [claseAlto, boxAlto, retratoAlto] : [clase, box, retrato]).map(cargar)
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
  const arrancar = async () => {
    if (!visible.value || corre.value) return;
    corre.value = true;
    // La nube ya en su lugar final: el lienzo la mide ahí.
    await nextTick();
    if (lienzo.value && logo.value) detener = animarNubes(lienzo.value, fotos, logo.value, reducido.value);
    // El sonido arranca en el mismo cuadro que la animación (preparar el lienzo puede tardar un momento).
    requestAnimationFrame(() => empezar());
    timer = window.setTimeout(() => {
      detener?.();
      visible.value = false;
    }, reducido.value ? REDUCED_DURATION_MS : DURATION_MS);
  };
  if (reducido.value) return void arrancar();
  let previo = 0;
  let seguidos = 0;
  const limite = performance.now() + 2500;
  const medir = (ms: number) => {
    seguidos = previo && ms - previo < 50 ? seguidos + 1 : 0;
    previo = ms;
    if (seguidos >= 3 || performance.now() > limite) void arrancar();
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
      <div ref="logo" class="nube"><svg viewBox="0 0 24 24"><path fill="currentColor" :d="NUBE" /></svg></div>
      <div class="nombre"><span v-for="(c, i) in NOMBRE" :key="i" :style="{ '--i': i }"><i>{{ c }}</i><i>{{ c }}</i><b>{{ c }}</b></span></div>
      <p class="frase">{{ tx('Un gimnasio o cien, en cualquier parte del mundo', 'One gym or a hundred, anywhere in the world') }}</p>
    </div>
  </div>
</template>

<style scoped>
.ff-splash {
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  /* Alto del nombre y ancho de la nube: de aquí salen todas las posiciones. */
  --alto: min(34vw, 26vh);
  --nube: min(24vw, 12vh);
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  overflow: hidden;
  color: white;
}
canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.marca {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding: 0 24px calc(9vh + env(safe-area-inset-bottom, 0px));
}

/* Cae sobre el nombre, se aplasta y rebota. Al salir la releva la del lienzo, que crece desde aquí. */
.nube {
  width: var(--nube);
  height: var(--nube);
  margin-bottom: calc(var(--nube) * -0.1);
  transform-origin: 50% 83%;
  animation: sp-cae 0.85s calc(var(--entra) + 0.2s) both, sp-ya 0.01s calc(var(--sale) + 0.01s) forwards;
}
.nube svg { display: block; width: 100%; height: 100%; }
.nombre {
  display: flex;
  font: 400 var(--alto) / 1.16 var(--ff-font-display);
  animation: sp-irse 0.24s ease-in calc(var(--sale) - 0.06s) forwards;
}
/* Cada letra sube desde detrás de su propia línea: pasan dos de color y se queda la blanca. */
.nombre span { position: relative; overflow: hidden; padding: 0 0.012em; }
.nombre b, .nombre i { display: block; font-weight: 400; font-style: normal; }
.nombre i { position: absolute; inset: 0 0.012em; color: var(--ld-sol); animation: sp-pasa 0.6s ease-in-out calc(var(--entra) - 0.12s + var(--i) * 0.06s) both; }
.nombre i + i { color: var(--ld-menta); animation-delay: calc(var(--entra) - 0.02s + var(--i) * 0.06s); }
.nombre b { animation: sp-letra 0.7s var(--ease) calc(var(--entra) + 0.14s + var(--i) * 0.06s) both; }
.frase {
  margin: 0.5em 0 0;
  max-width: 24ch;
  text-align: center;
  text-wrap: balance;
  font: 700 clamp(1.15rem, 5vw, 1.7rem) / 1.3 var(--ff-font-body);
  animation: sp-sube 0.7s var(--ease) calc(var(--entra) + 0.45s) both, sp-irse 0.24s ease-in calc(var(--sale) - 0.1s) forwards;
}
/* Pantalla ancha: el nombre a la izquierda y la cara de la foto a la derecha. */
@media (min-aspect-ratio: 1/1) {
  .ff-splash { --alto: min(17.5vw, 44vh); --nube: min(9vw, 18vh); }
  .marca { align-items: flex-start; justify-content: center; padding: 0 0 4vh 6vw; }
  .frase { max-width: 52vw; text-align: left; }
}

/* Esperando a la app: solo la nube quieta en el centro, igual que en index.html. */
.espera { background: var(--ld-tinta); }
.espera .nombre, .espera .frase { visibility: hidden; }
/* Sin animación mientras espera: así todas empiezan a contar cuando arranca el lienzo, y no antes. */
.espera .marca, .espera .marca * { animation: none !important; }
.espera .nube { position: absolute; left: 50%; top: 50%; width: min(26vw, 17vh); height: min(26vw, 17vh); margin: 0; transform: translate(-50%, -50%); animation: none; }

@keyframes sp-cae {
  0% { opacity: 0; transform: translateY(-34vh) scale(0.9, 1.15); animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.6); }
  12% { opacity: 1; }
  42% { transform: none; }
  52% { transform: scale(1.22, 0.7); animation-timing-function: ease-out; }
  72% { transform: translateY(-26%) scale(0.95, 1.07); animation-timing-function: ease-in; }
  88% { transform: scale(1.07, 0.93); }
  100% { opacity: 1; transform: none; }
}
@keyframes sp-ya { to { opacity: 0; } }
@keyframes sp-pasa { from { transform: translateY(112%); } to { transform: translateY(-112%); } }
@keyframes sp-letra { from { transform: translateY(112%); } }
@keyframes sp-sube { from { opacity: 0; transform: translateY(0.9em); } }
@keyframes sp-irse { to { opacity: 0; transform: translateY(0.12em); } }
@keyframes sp-salir { to { opacity: 0; } }

/* Movimiento reducido: la imagen final quieta y salida corta */
.ff-splash.reduced { animation: sp-salir 0.3s ease 0.6s both; }
.ff-splash.reduced * { animation: none !important; }
.ff-splash.reduced .nombre i { display: none; }
</style>
