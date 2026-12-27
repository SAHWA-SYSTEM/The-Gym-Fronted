<script setup lang="ts">
/**
 * Contador de racha con llama animada. Lo usan el socio (Mis estadísticas) y el personal del gimnasio
 * (Estadísticas del cliente). El número sube suavemente al cargar; con "reducir movimiento" se muestra directo.
 * El color de acento se hereda de la tarjeta por --accent-color.
 */
import { ref, watch, onUnmounted } from 'vue';

const props = withDefaults(defineProps<{ dias: number; unidad: string; activo?: boolean }>(), { activo: true });

const mostrada = ref(0);
let raf = 0;
const movimientoReducido = () => typeof window !== 'undefined'
  && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off');

watch(() => Math.max(0, Math.round(Number(props.dias) || 0)), (destino) => {
  cancelAnimationFrame(raf);
  const desde = mostrada.value;
  if (movimientoReducido() || destino === desde || typeof requestAnimationFrame === 'undefined') { mostrada.value = destino; return; }
  const inicio = performance.now();
  const dur = Math.min(1400, 500 + Math.abs(destino - desde) * 25);
  const paso = (ahora: number) => {
    const x = Math.min(1, (ahora - inicio) / dur);
    mostrada.value = Math.round(desde + (destino - desde) * (1 - Math.pow(1 - x, 3)));
    if (x < 1) raf = requestAnimationFrame(paso);
  };
  raf = requestAnimationFrame(paso);
}, { immediate: true });
onUnmounted(() => cancelAnimationFrame(raf));
</script>

<template>
  <div class="contador-racha" :class="{ inactivo: !activo }">
    <span class="fire-icon" aria-hidden="true">
      <svg class="fire-svg" viewBox="6.5 1 12.5 17.5" stroke-linecap="round" stroke-linejoin="round">
        <path class="fire-outer" d="M12 2c0 4-4 7-4 11a4 4 0 0 0 8 0c0-2-.5-3.5-1.5-5C15.5 10 16 12 16 12s2-2 2-4c0-3.5-3-6-6-6z" />
        <path class="fire-inner" d="M12 10.5c0 2-2 3.2-2 5a2 2 0 0 0 4 0c0-1-.3-1.8-.8-2.6.4 1.1.4 1.8.4 1.8s1-1 .4-2.6c-.5-1.1-1.3-1.6-2-1.6z" />
      </svg>
    </span>
    <span class="streak-number-col">
      <span class="streak-number" role="img" :aria-label="`${dias} ${unidad}`">{{ mostrada }}</span>
      <span class="streak-unit">{{ unidad }}</span>
    </span>
  </div>
</template>

<style scoped>
.contador-racha {
  --racha-acento: var(--accent-color, var(--ui-warning, #facc15));
  --racha-llama: var(--m-amber, var(--ui-warning, #facc15));
  --racha-borde: var(--m-orange, #f97316);
  display: flex; align-items: center; justify-content: center; gap: 12px; min-width: 0; max-width: 100%;
}
.streak-number-col { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
.streak-unit {
  margin-top: 2px; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; white-space: nowrap;
  color: color-mix(in srgb, var(--racha-acento) 70%, #fff);
}
.streak-number {
  display: block; padding: 0.06em 0.04em 0; /* sin recorte del texto con degradado */
  font-family: var(--ff-font-heading); font-weight: 600; font-size: 4.2rem; line-height: 1; letter-spacing: 1px;
  font-variant-numeric: tabular-nums; white-space: nowrap;
  animation: rachaRespira 3.2s ease-in-out infinite;
  background: linear-gradient(180deg, #fff 35%, color-mix(in srgb, var(--racha-acento) 75%, #fff) 130%);
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 6px 18px rgba(0, 0, 0, 0.55));
}
.fire-icon {
  display: grid; place-items: center; flex: none; width: 54px; height: 54px; border-radius: 50%;
  background: radial-gradient(circle at 50% 60%, color-mix(in srgb, var(--racha-acento) 30%, transparent), transparent 70%);
  animation: fuegoBrillo 2.4s ease-in-out infinite;
}
.fire-svg { width: 30px; height: 42px; overflow: visible; transform-origin: 50% 90%; animation: fuegoLlama 1.6s ease-in-out infinite; }
.fire-outer { fill: var(--racha-llama); stroke: var(--racha-borde); stroke-width: 1.2; }
.fire-inner { fill: color-mix(in srgb, var(--racha-llama) 35%, #fff); stroke: none; transform-origin: 50% 90%; animation: fuegoNucleo 1.1s ease-in-out infinite; }
.inactivo .fire-icon { opacity: 0.8; }

@keyframes fuegoLlama {
  0%, 100% { transform: rotate(-2deg) scale(1, 1); }
  25% { transform: rotate(2deg) scale(1.02, 1.06); }
  50% { transform: rotate(-1deg) scale(0.99, 1.02); }
  75% { transform: rotate(1.5deg) scale(1.03, 1.07); }
}
@keyframes fuegoNucleo { 0%, 100% { transform: scale(1); opacity: 0.95; } 50% { transform: scale(1.08, 1.14); opacity: 0.8; } }
@keyframes fuegoBrillo {
  0%, 100% { filter: drop-shadow(0 0 8px color-mix(in srgb, var(--racha-acento) 60%, transparent)); }
  50% { filter: drop-shadow(0 0 16px var(--racha-acento)); }
}
@keyframes rachaRespira { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }

/* Escritorio: el contador manda en la jerarquía de la tarjeta (contenedor más cercano). */
@container (min-width: 641px) {
  .streak-number { font-size: 5rem; }
  .fire-icon { width: 64px; height: 64px; }
  .fire-svg { width: 36px; height: 50px; }
}
/* Móvil muy angosto: un poco más chico para que nunca se recorte. */
@container (max-width: 300px) {
  .streak-number { font-size: 3.4rem; }
  .fire-icon { width: 46px; height: 46px; }
}

@media (prefers-reduced-motion: reduce) {
  .fire-icon, .fire-svg, .fire-inner, .streak-number { animation: none !important; }
}
:global(html[data-motion='off']) .contador-racha * { animation: none !important; }
</style>
