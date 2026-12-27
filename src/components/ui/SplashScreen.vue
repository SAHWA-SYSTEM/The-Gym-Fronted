<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { tx } from '@/composables/useUiLang';
import { animarGlobo } from './splashGlobo';
import { sonarLogo } from '@/utils/sonidosNotificacion';
import { DURACION_SPLASH_MS, DURACION_SPLASH_REDUCIDA_MS } from './splashTiempos';
import { isNativeApp } from '@/pwa/serviceWorker';

/**
 * Comienzo de la app instalada (PWA standalone o Capacitor), una vez por sesión: SAHWA para todo el mundo.
 * Sigue el icono con el que abre el teléfono (la nube blanca sobre negro), así que no hay corte entre los dos.
 * Fuera del planeta (un lienzo) solo se animan transform y opacity. La app ya está montada detrás.
 *
 * Línea de tiempo (la misma que splashTiempos.ts y que el sonido NOTAS_ENTRADA):
 *  0.00–1.00 s  la nube sube desde el centro y asoma el planeta, girando
 *  0.33–1.37 s  un saludo en cuatro idiomas, uno por campanada; las ciudades empiezan a conectarse
 *  1.37–2.10 s  SAHWA, letra por letra, con el acorde
 *  2.00–3.75 s  la frase, y el mundo termina de conectarse
 *  3.75–4.55 s  el planeta se acerca y se funde con la app
 */
const SESSION_KEY = 'ff-splash-shown';
const DURATION_MS = DURACION_SPLASH_MS;
const REDUCED_DURATION_MS = DURACION_SPLASH_REDUCIDA_MS;

const NOMBRE = 'SAHWA'.split('');
/** Un saludo por idioma de la app; no se traducen. */
const SALUDOS = ['Hola', 'Hello', 'Olá', 'Bonjour'];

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
// Sonido de entrada desde el primer fotograma del logo: se programa aquí (antes de pintar), así arranca junto con
// la nube y el planeta. Una vez por sesión; respeta silencio, horario silencioso,
// movimiento reducido e interruptor. Si el WebView bloquea el autoplay, se desbloquea al primer toque/tecla.
if (visible.value) sonarLogo({ reducido: reducido.value });
let timer: number | undefined;
const lienzo = ref<HTMLCanvasElement | null>(null);
let detener: (() => void) | undefined;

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
  if (lienzo.value) detener = animarGlobo(lienzo.value, reducido.value);
  timer = window.setTimeout(() => {
    detener?.();
    visible.value = false;
  }, reducido.value ? REDUCED_DURATION_MS : DURATION_MS);
});

onUnmounted(() => {
  detener?.();
  if (timer !== undefined) window.clearTimeout(timer);
});
</script>

<template>
  <div v-if="visible" class="ff-splash" :class="{ reduced: reducido }" role="presentation" aria-hidden="true" @click="omitir">
    <span class="luz luz-a"></span>
    <span class="luz luz-b"></span>
    <div class="mundo">
      <span class="aire"></span>
      <canvas ref="lienzo"></canvas>
    </div>
    <div class="marca">
      <svg class="nube" viewBox="0 0 24 24"><path fill="currentColor" d="M19.36 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.64-4.96z" /></svg>
      <div class="palabra">
        <span v-for="(s, i) in SALUDOS" :key="s" class="saludo" :class="'s' + i" :style="{ '--i': i }">{{ s }}</span>
        <span class="nombre"><span v-for="(c, i) in NOMBRE" :key="i" :style="{ '--i': i }">{{ c }}</span></span>
      </div>
      <p class="frase">{{ tx('Un gimnasio o cien, en cualquier parte del mundo', 'One gym or a hundred, anywhere in the world') }}</p>
    </div>
  </div>
</template>

<style scoped>
.ff-splash {
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --salto: cubic-bezier(0.3, 1.5, 0.5, 1);
  /* Diámetro del planeta: asoma por abajo y deja libre la mitad de arriba para la marca. */
  --d: max(118vw, 92vh);
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  overflow: hidden;
  color: white;
  background: var(--ld-tinta);
  animation: sp-salir 0.8s cubic-bezier(0.4, 0, 0.2, 1) 3.75s both;
}

/* ---------- Luces de color del cielo ---------- */
.luz { position: absolute; width: 120vmax; height: 120vmax; border-radius: 50%; }
.luz-a { left: -70vmax; top: -62vmax; background: radial-gradient(closest-side, color-mix(in srgb, var(--ld-rosa) 58%, transparent), transparent); animation: sp-luz 1.6s ease both; }
.luz-b { right: -78vmax; top: -44vmax; background: radial-gradient(closest-side, color-mix(in srgb, var(--ld-azul) 62%, transparent), transparent); animation: sp-luz 1.6s ease 0.35s both; }

/* ---------- Planeta ---------- */
.mundo {
  position: absolute;
  left: 50%;
  top: 47%;
  width: var(--d);
  height: var(--d);
  margin-left: calc(var(--d) / -2);
  animation: sp-asoma 1.5s var(--ease) 0.1s both, sp-acerca 0.8s cubic-bezier(0.5, 0, 0.8, 0.4) 3.75s forwards;
}
.mundo canvas { position: absolute; left: -10%; top: -10%; width: 120%; height: 120%; }
.aire {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--ld-azul) 46%, var(--ld-tinta)), color-mix(in srgb, var(--ld-azul) 12%, var(--ld-tinta)) 46%, var(--ld-tinta) 72%);
  box-shadow: inset 0 2px 0 color-mix(in srgb, var(--ld-menta) 60%, transparent), 0 0 90px color-mix(in srgb, var(--ld-azul) 72%, transparent), 0 -8px 34px color-mix(in srgb, var(--ld-menta) 40%, transparent);
}

/* ---------- Marca ---------- */
.marca { position: absolute; left: 0; right: 0; top: 47%; display: grid; justify-items: center; padding: 0 24px; transform: translateY(calc(-100% - 5vh)); animation: sp-irse 0.4s ease 3.65s forwards; }
.nube { width: clamp(72px, 20vw, 104px); animation: sp-nube 0.8s var(--ease) 0.02s both; }
.palabra { position: relative; display: grid; place-items: center; width: 100%; height: clamp(5.4rem, 25vw, 9rem); margin-top: 6px; font: 400 clamp(5rem, 23vw, 8.4rem) / 1 var(--ff-font-display); }
.saludo { position: absolute; font-size: 0.78em; opacity: 0; animation: sp-saludo 0.3s ease calc(0.31s + var(--i) * 0.26s) both; }
.s0 { color: var(--ld-coral); }
.s1 { color: var(--ld-sol); }
.s2 { color: var(--ld-menta); }
.s3 { color: var(--ld-rosa); }
.nombre { display: flex; letter-spacing: 0.02em; }
.nombre span { animation: sp-letra 0.7s var(--salto) calc(1.35s + var(--i) * 0.06s) both; }
.frase { max-width: 24ch; margin: 10px 0 0; text-align: center; text-wrap: balance; font: 600 clamp(1.05rem, 4.4vw, 1.4rem) / 1.35 var(--ff-font-body); animation: sp-sube 0.7s var(--ease) 2s both; }

/* ---------- Pantallas anchas ---------- */
@media (min-aspect-ratio: 1/1) {
  .ff-splash { --d: max(84vw, 120vh); }
  .mundo, .marca { top: 56%; }
  .nube { width: clamp(56px, 12vh, 96px); }
  .palabra { height: 22vh; font-size: 20vh; }
  .frase { max-width: none; }
}

/* ---------- Movimiento ---------- */
@keyframes sp-luz { from { opacity: 0; } }
@keyframes sp-asoma { from { opacity: 0; transform: translateY(46%) scale(0.9); } }
@keyframes sp-acerca { to { transform: translateY(-16%) scale(1.7); } }
@keyframes sp-nube { from { transform: translateY(26vh) scale(1.15); } }
@keyframes sp-saludo { 0% { opacity: 0; transform: translateY(0.3em); } 25%, 78% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-0.25em); } }
@keyframes sp-letra { 0% { opacity: 0; transform: translateY(0.55em) scale(0.7); } 40% { opacity: 1; } }
@keyframes sp-sube { from { opacity: 0; transform: translateY(0.8em); } }
@keyframes sp-irse { to { opacity: 0; transform: translateY(calc(-100% - 9vh)); } }
@keyframes sp-salir { to { opacity: 0; visibility: hidden; pointer-events: none; } }

/* Movimiento reducido: la imagen final quieta y salida corta */
.ff-splash.reduced { animation: sp-salir 0.3s ease 0.6s both; }
.ff-splash.reduced * { animation: none !important; }
</style>
