<script setup lang="ts">
// Asistencias de lunes a domingo en bloques que se encienden de abajo hacia arriba. Con hasta 10 entradas al día,
// cada bloque es una entrada; con más, los 10 bloques equivalen al mejor día. Lo que falta de la semana queda apagado.
import { computed, ref } from 'vue';
import { useAlVerse } from '@/composables/useAlVerse';
import type { WeekDay } from '@/composables/gym/dashboard/dashboardApi';

const props = defineProps<{ week: WeekDay[] }>();
const BLOQUES = 10;
const caja = ref<HTMLElement | null>(null);
const visto = useAlVerse(caja);
const dias = computed(() => {
  const tope = Math.max(BLOQUES, ...props.week.map((d) => Number(d.value) || 0));
  return props.week.map((d) => {
    const n = d.futuro ? 0 : Number(d.value) || 0;
    return { ...d, llenos: n > 0 ? Math.max(1, Math.round((n / tope) * BLOQUES)) : 0 };
  });
});
</script>

<template>
  <div ref="caja" class="sem" role="list">
    <div v-for="(d, i) in dias" :key="i" class="sem__dia" :class="{ hoy: d.hoy, futuro: d.futuro }" :style="{ '--i': i, '--n': d.llenos }" role="listitem" :aria-label="d.futuro ? d.day : `${d.day}: ${d.value}`">
      <span class="sem__torre" aria-hidden="true">
        <b :class="{ ver: visto && !d.futuro }">{{ d.futuro ? '' : d.value }}</b>
        <i v-for="n in BLOQUES" :key="n" :class="{ on: visto && n <= d.llenos, punta: n === d.llenos }" :style="{ '--n': n }"></i>
      </span>
      <small aria-hidden="true">{{ d.day }}</small>
    </div>
  </div>
</template>

<style scoped>
.sem { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: clamp(5px, 0.8vw, 12px); flex: 1; min-width: 0; min-height: 210px; max-height: 320px; }
.sem__dia { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0; }
.sem__torre { position: relative; display: flex; flex: 1; flex-direction: column-reverse; gap: 4px; width: 100%; max-width: 58px; margin-top: 24px; }
.sem__torre i { position: relative; flex: 1; min-height: 8px; border-radius: 5px; background: color-mix(in srgb, var(--db-text) 7%, transparent); }
/* El color va en una capa aparte: así se enciende con un pequeño rebote sin mover el hueco. */
.sem__torre i::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: color-mix(in srgb, var(--db-accent) calc(28% + var(--n) * 5%), var(--db-card)); opacity: 0; transform: scale(0.55); transition: opacity 0.25s var(--db-ease), transform 0.45s cubic-bezier(0.3, 1.7, 0.5, 1); transition-delay: calc(var(--i) * 60ms + var(--n) * 45ms); }
.sem__torre i.on::before { opacity: 1; transform: none; }
.sem__dia:hover .on::before { filter: brightness(1.2); }
.hoy .sem__torre i { background: color-mix(in srgb, var(--db-accent) 13%, transparent); }
.hoy .sem__torre i::before { background: color-mix(in srgb, var(--db-accent) calc(var(--n) * 10%), var(--db-btn)); }
.hoy .sem__torre .on.punta::before { box-shadow: 0 0 18px -2px var(--db-accent); }
/* Las ondas de la entrada más reciente: tres y se detienen. */
.hoy .sem__torre .on.punta::after { content: ''; position: absolute; inset: 0; border-radius: inherit; border: 2px solid var(--db-accent); opacity: 0; animation: sem-onda 1.3s 1s ease-out 3; }
@keyframes sem-onda { from { opacity: 0.8; } to { opacity: 0; transform: scale(1.18, 1.9); } }
.sem__torre b { position: absolute; top: -22px; left: 0; right: 0; color: var(--db-text); font: 600 0.84rem/1 var(--ff-font-body); font-variant-numeric: tabular-nums; text-align: center; opacity: 0; transform: translateY(6px); transition: opacity 0.35s var(--db-ease), transform 0.35s var(--db-ease); transition-delay: calc(var(--i) * 60ms + 0.35s); }
.sem__torre b.ver { opacity: 1; transform: none; }
.sem__dia small { padding: 3px 8px; border-radius: 99px; color: var(--db-muted); font-size: 0.8rem; font-weight: 500; line-height: 1.3; }
.hoy .sem__torre b { color: var(--db-title); font-weight: 700; }
.hoy small { background: color-mix(in srgb, var(--db-accent) 18%, transparent); color: var(--db-title); font-weight: 600; }
.futuro .sem__torre { opacity: 0.55; }
@media (prefers-reduced-motion: reduce) {
  .sem__torre i::before, .sem__torre b { transition: none; }
  .hoy .sem__torre .on.punta::after { animation: none; }
}
@media (max-width: 560px) { .sem__dia small { padding: 3px 5px; font-size: 0.74rem; } }
</style>
