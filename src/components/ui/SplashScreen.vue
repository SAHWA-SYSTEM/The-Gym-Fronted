<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { sonarLogo } from '@/utils/sonidosNotificacion';
import { DURACION_SPLASH_MS, DURACION_SPLASH_REDUCIDA_MS } from './splashTiempos';
import { isNativeApp } from '@/pwa/serviceWorker';

/**
 * Intro de marca en blanco y negro al abrir la app instalada (PWA standalone o Capacitor),
 * una vez por sesión. Solo se animan transform y opacity. La app ya está montada detrás.
 *
 * Línea de tiempo (×1.3 respecto a la primera versión, más pausada; ver splashTiempos.ts):
 *  0.00–0.39 s  punto blanco al centro sobre #080808
 *  0.33–0.85 s  el punto se ensancha en una barra horizontal
 *  0.85–1.50 s  la barra se abre en vertical y revela los paneles diagonales claros del logo
 *  1.37–2.47 s  barra negra con SAHWA, G   Y   M y línea que crece desde el centro
 *  2.34–3.90 s  "Gym management, worldwide" y barra de progreso inferior
 *  3.75–4.55 s  fundido suave a la app y retiro del DOM
 * El chime de entrada (NOTAS_ENTRADA) sigue estas fases y su cola termina antes del fundido.
 */
const SESSION_KEY = 'ff-splash-shown';
const DURATION_MS = DURACION_SPLASH_MS;
const REDUCED_DURATION_MS = DURACION_SPLASH_REDUCIDA_MS;

const FACTOR = 'SAHWA'.split('');
const FIT = 'GYM'.split('');

/** Paneles diagonales (rombos) del fondo: centro x, centro y, semidiagonal, tono. */
const PANELES = [
  [10, 5, 42, '#fafafb'], [78, 12, 40, '#f3f3f5'], [45, 38, 30, '#fdfdfd'], [92, 62, 38, '#e8e8ec'],
  [25, 80, 40, '#f5f5f7'], [62, 102, 34, '#ececf0'], [-5, 50, 30, '#e5e5e9'], [58, 62, 22, '#f7f7f9'],
].map(([x, y, h, c]) => ({
  puntos: `${x},${(y as number) - (h as number)} ${(x as number) + (h as number)},${y} ${x},${(y as number) + (h as number)} ${(x as number) - (h as number)},${y}`,
  sombra: `${(x as number) + 1.2},${(y as number) - (h as number) + 1.2} ${(x as number) + (h as number) + 1.2},${(y as number) + 1.2} ${(x as number) + 1.2},${(y as number) + (h as number) + 1.2} ${(x as number) - (h as number) + 1.2},${(y as number) + 1.2}`,
  color: c as string,
}));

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
// la animación del punto → barra → apertura. Una vez por sesión; respeta silencio, horario silencioso,
// movimiento reducido e interruptor. Si el WebView bloquea el autoplay, se desbloquea al primer toque/tecla.
if (visible.value) sonarLogo({ reducido: reducido.value });
let timer: number | undefined;

const omitir = () => {
  if (!visible.value) return;
  if (timer !== undefined) window.clearTimeout(timer);
  visible.value = false;
};

onMounted(() => {
  if (!visible.value) return;
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // modo privado: se mostrará en cada apertura, sin más efecto
  }
  timer = window.setTimeout(() => {
    visible.value = false;
  }, reducido.value ? REDUCED_DURATION_MS : DURATION_MS);
});

onUnmounted(() => {
  if (timer !== undefined) window.clearTimeout(timer);
});
</script>

<template>
  <div v-if="visible" class="ff-splash" :class="{ reduced: reducido }" role="presentation" aria-hidden="true" @click="omitir">
    <!-- Fondo claro con los paneles diagonales del logo -->
    <svg class="ff-panels" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="ff-panel-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f4f4f6" />
          <stop offset="1" stop-color="#e2e2e7" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#ff-panel-bg)" />
      <template v-for="(p, i) in PANELES" :key="i">
        <polygon :points="p.sombra" fill="#000" opacity="0.06" />
        <polygon :points="p.puntos" :fill="p.color" />
      </template>
    </svg>

    <!-- Logo -->
    <div class="ff-logo">
      <div class="ff-bar">
        <span class="ff-bar-bg"></span>
        <span class="ff-factor">
          <span v-for="(c, i) in FACTOR" :key="'a' + i" class="ff-ch" :style="{ '--i': i }">{{ c }}</span>
        </span>
      </div>
      <div class="ff-fit">
        <span v-for="(c, i) in FIT" :key="'b' + i" class="ff-fit-ch" :style="{ '--i': i }">{{ c }}</span>
      </div>
      <span class="ff-rule"></span>
      <p class="ff-place">Gym management, worldwide</p>
    </div>

    <span class="ff-progress"><span></span></span>

    <!-- Apertura: dos cortinas oscuras que se separan desde la barra -->
    <span class="ff-curtain ff-curtain-top"></span>
    <span class="ff-curtain ff-curtain-bottom"></span>
    <span class="ff-line"></span>
    <span class="ff-dot"></span>
  </div>
</template>

<style scoped>
.ff-splash {
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-io: cubic-bezier(0.65, 0, 0.35, 1);
  --w: min(78vw, 360px);
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: color-mix(in srgb, var(--ff-bg) 55%, #000);
  animation: ff-out 0.8s cubic-bezier(0.4, 0, 0.2, 1) 3.75s both;
}

/* ---------- Fondo de paneles ---------- */
.ff-panels {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  animation: ff-settle 1.82s var(--ease) 0.845s both;
}

/* ---------- Punto, barra y cortinas ---------- */
.ff-dot {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 14px rgba(255, 255, 255, 0.6);
  animation: ff-dot 0.65s var(--ease) both;
}
.ff-line {
  position: absolute;
  top: 50%;
  left: 0;
  width: 100%;
  height: 2px;
  margin-top: -1px;
  background: #fff;
  box-shadow: 0 0 12px rgba(255, 255, 255, 0.55);
  animation: ff-line 1.105s var(--ease-io) 0.325s both;
}
.ff-curtain {
  position: absolute;
  left: 0;
  width: 100%;
  height: 50.5%;
  background: color-mix(in srgb, var(--ff-bg) 55%, #000);
  will-change: transform;
}
.ff-curtain-top { top: 0; animation: ff-open-up 0.715s var(--ease-io) 0.845s both; }
.ff-curtain-bottom { bottom: 0; animation: ff-open-down 0.715s var(--ease-io) 0.845s both; }

/* ---------- Logo ---------- */
.ff-logo {
  position: relative;
  width: var(--w);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  margin-top: -3vh;
  color: var(--ff-tinta);
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
}
.ff-bar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: calc(var(--w) * 0.27);
}
.ff-bar-bg {
  position: absolute;
  inset: 0;
  background: #000;
  transform-origin: center;
  animation: ff-grow 0.65s var(--ease) 1.365s both;
}
.ff-factor {
  position: relative;
  display: flex;
  font-size: calc(var(--w) * 0.205);
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.02em;
  color: #fff;
}
.ff-ch { display: inline-block; animation: ff-rise 0.585s var(--ease) calc(1.69s + var(--i) * 58ms) both; }

.ff-fit {
  display: flex;
  justify-content: space-between;
  margin-top: calc(var(--w) * 0.04);
  font-size: calc(var(--w) * 0.11);
  font-weight: 500;
  line-height: 1;
}
.ff-fit-ch { display: inline-block; animation: ff-rise 0.585s var(--ease) calc(2.015s + var(--i) * 117ms) both; }

.ff-rule {
  height: 2px;
  margin-top: calc(var(--w) * 0.05);
  background: color-mix(in srgb, var(--ff-bg) 55%, #000);
  transform-origin: center;
  animation: ff-grow 0.78s var(--ease) 2.275s both;
}
.ff-place {
  margin: 14px 0 0;
  text-align: center;
  color: var(--ff-tinta);
  font: 500 0.82rem/1.3 'Inter', system-ui, sans-serif;
  letter-spacing: 0.06em;
  animation: ff-rise 0.65s var(--ease) 2.535s both;
}

.ff-progress {
  position: absolute;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + 40px);
  width: min(56vw, 220px);
  height: 2px;
  margin-left: calc(min(56vw, 220px) / -2);
  overflow: hidden;
  border-radius: 2px;
  background: rgba(0, 0, 0, 0.1);
  animation: ff-fade 0.39s ease 2.34s both;
}
.ff-progress span {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--ff-bg) 55%, #000);
  transform-origin: left center;
  animation: ff-progress 1.43s cubic-bezier(0.45, 0, 0.2, 1) 2.405s both;
}

/* ---------- Keyframes (solo transform y opacity) ---------- */
@keyframes ff-dot {
  0% { opacity: 0; transform: scale(0); }
  50% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.6); }
}
@keyframes ff-line {
  0% { opacity: 0; transform: scaleX(0.002); }
  12% { opacity: 1; }
  45% { opacity: 1; transform: scaleX(1); }
  70% { opacity: 1; transform: scaleX(1); }
  100% { opacity: 0; transform: scaleX(1) scaleY(0.4); }
}
@keyframes ff-open-up { to { transform: translateY(-101%); } }
@keyframes ff-open-down { to { transform: translateY(101%); } }
@keyframes ff-settle {
  from { transform: scale(1.08); }
  to { transform: scale(1); }
}
@keyframes ff-grow {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
@keyframes ff-rise {
  from { opacity: 0; transform: translateY(0.35em); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes ff-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ff-progress {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
@keyframes ff-out { to { opacity: 0; visibility: hidden; pointer-events: none; } }

/* Movimiento reducido: logo final estático y salida corta */
.ff-splash.reduced { animation: ff-out 0.3s ease 0.6s both; }
.ff-splash.reduced *,
.ff-splash.reduced *::before,
.ff-splash.reduced *::after { animation: none !important; }
.ff-splash.reduced .ff-dot,
.ff-splash.reduced .ff-line,
.ff-splash.reduced .ff-curtain,
.ff-splash.reduced .ff-progress { display: none; }
</style>
