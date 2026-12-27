<script setup lang="ts">
/** Cifras de una pantalla en una sola franja: sustituye a la fila de tarjetas sueltas. */
import DashCountUp from '@/components/GYM/Dashboard/DashCountUp.vue';

export interface DatoResumen {
  etiqueta: string;
  valor: string | number;
  /** Aclaración corta bajo la cifra. */
  nota?: string;
  tono?: 'ok' | 'aviso' | 'peligro' | 'acento';
  /** Trazo del icono (viewBox 24). */
  icono?: string;
  /** Avance de 0 a 100: dibuja una barra bajo la cifra. */
  avance?: number;
}
/** Solo cuentan los números y el dinero; una fecha o una hora aparecen completas. */
const cuenta = (v: string | number) => typeof v === 'number' || /^\D{0,3}\d[\d,]*(\.\d+)?\s?(%|kg|h|min)?$/.test(v);
defineProps<{ datos: DatoResumen[]; cargando?: boolean }>();
</script>

<template>
  <dl class="ff-resumen" :data-n="datos.length" :aria-busy="cargando || undefined">
    <div v-for="d in datos" :key="d.etiqueta" class="ff-resumen-dato" :class="d.tono && `es-${d.tono}`">
      <dt><svg v-if="d.icono" viewBox="0 0 24 24" aria-hidden="true"><path :d="d.icono" /></svg>{{ d.etiqueta }}</dt>
      <dd><template v-if="cargando">—</template><DashCountUp v-else-if="cuenta(d.valor)" :value="d.valor" /><template v-else>{{ d.valor }}</template></dd>
      <div v-if="d.avance !== undefined && !cargando" class="ff-resumen-avance" aria-hidden="true"><i :style="{ '--v': Math.max(0, Math.min(100, d.avance)) / 100 }"></i></div>
      <small v-if="d.nota && !cargando">{{ d.nota }}</small>
    </div>
  </dl>
</template>

<style scoped>
/* Sin especificidad: la pantalla que lo usa decide su separación, sin importar el orden en que carguen los estilos. */
:where(.ff-resumen) { margin: 0; }
.ff-resumen {
  display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 1px; overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--ui-text) 11%, transparent); border-radius: var(--ui-radius-lg);
  background: color-mix(in srgb, var(--ui-text) 11%, var(--ui-surface));
}
.ff-resumen-dato { --tono: var(--ui-accent); min-width: 0; padding: 16px 20px; background: linear-gradient(160deg, color-mix(in srgb, var(--tono) 9%, transparent), transparent 62%) var(--ui-surface); transition: background-color var(--ui-dur) var(--ui-ease); }
.ff-resumen-dato:hover { background-color: color-mix(in srgb, var(--tono) 7%, var(--ui-surface)); }
.ff-resumen-dato.es-ok { --tono: var(--ui-success); } .ff-resumen-dato.es-aviso { --tono: var(--ui-warning); } .ff-resumen-dato.es-peligro { --tono: var(--ui-danger); }
dt { display: flex; align-items: center; gap: 8px; }
dt svg { width: 18px; height: 18px; flex: none; fill: none; stroke: var(--tono); stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.ff-resumen-avance { height: 6px; margin-top: 9px; overflow: hidden; border-radius: 9px; background: color-mix(in srgb, var(--ui-text) 12%, transparent); }
.ff-resumen-avance i { display: block; height: 100%; border-radius: inherit; background: var(--tono); transform: scaleX(var(--v)); transform-origin: left; animation: ff-resumen-crece 1s 0.25s var(--ui-ease) backwards; }
@keyframes ff-resumen-crece { from { transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) { .ff-resumen-avance i { animation: none; } }
dt { color: var(--ui-label); font-size: .8rem; font-weight: 600; line-height: 1.3; }
dd { margin: 5px 0 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.6rem; font-weight: 600; line-height: 1.1; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
small { display: block; margin-top: 4px; color: var(--ui-label); font-size: .76rem; line-height: 1.35; }
.es-ok dd { color: var(--ui-success); }
.es-aviso dd { color: var(--ui-warning); }
.es-peligro dd { color: var(--ui-danger); }
.es-acento dd { color: var(--ui-accent); }
@media (min-width: 761px) and (max-width: 1100px) {
  .ff-resumen:is([data-n="5"], [data-n="6"], [data-n="7"], [data-n="8"]) { grid-auto-flow: row; grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .ff-resumen { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ff-resumen[data-n="3"] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ff-resumen:not([data-n="3"]) > :last-child:nth-child(odd) { grid-column: 1 / -1; }
  .ff-resumen-dato { padding: 12px 14px; }
  .ff-resumen[data-n="3"] .ff-resumen-dato { padding: 12px 10px; }
  dt { font-size: .74rem; }
  dd { font-size: 1.3rem; }
}
</style>
