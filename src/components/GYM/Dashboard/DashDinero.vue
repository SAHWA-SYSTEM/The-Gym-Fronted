<script setup lang="ts">
// Dinero de la sede (dueño y admin): lo cobrado por periodo con su historia y cuánto falta por cobrar del mes.
import { computed, ref, watch } from 'vue';
import DashPanel from './DashPanel.vue';
import DashCountUp from './DashCountUp.vue';
import DashIngresosGrafica from './DashIngresosGrafica.vue';
import FfTabs from '@/components/ui/FfTabs.vue';
import { formatMoney, type PeriodoIngreso, type SeriesIngreso } from '@/composables/gym/dashboard/dashboardApi';
import { tx } from '@/composables/useUiLang';

const props = defineProps<{
  stats: { ingresoHoy: number | null; ingresoSemana: number | null; ingresoMes: number | null; adeudoPendiente: number | null; morosidad: string; porVencer: number | string };
  /** null = no se pudieron cargar los ingresos. */
  series: SeriesIngreso | null;
}>();
const emit = defineEmits<{ detalles: []; deudores: []; renovaciones: [] }>();

const periodo = ref<PeriodoIngreso>('dia');
const PERIODOS = computed(() => [
  { valor: 'dia' as const, texto: tx('Hoy', 'Today') },
  { valor: 'semana' as const, texto: tx('Semana', 'Week') },
  { valor: 'mes' as const, texto: tx('Mes', 'Month') },
]);
const puntos = computed(() => props.series?.[periodo.value] ?? []);
/** Punto que se está viendo en la gráfica; el último es el periodo actual. */
const elegido = ref(0);
watch(() => [periodo.value, puntos.value.length], () => { elegido.value = Math.max(0, puntos.value.length - 1); }, { immediate: true });

const cifra = computed(() => {
  const punto = puntos.value[elegido.value];
  if (punto && elegido.value < puntos.value.length - 1) return { valor: punto.valor, texto: tx(`cobrados ${punto.nombre}`, `collected ${punto.nombre}`), antes: '' };
  const antes = puntos.value[puntos.value.length - 2];
  return {
    dia: { valor: props.stats.ingresoHoy, texto: tx('cobrados hoy', 'collected today'), antes: antes && tx(`Ayer ${formatMoney(antes.valor)}`, `Yesterday ${formatMoney(antes.valor)}`) },
    semana: { valor: props.stats.ingresoSemana, texto: tx('cobrados esta semana', 'collected this week'), antes: antes && tx(`La pasada ${formatMoney(antes.valor)}`, `Last week ${formatMoney(antes.valor)}`) },
    mes: { valor: props.stats.ingresoMes, texto: tx('cobrados este mes', 'collected this month'), antes: antes && tx(`El pasado ${formatMoney(antes.valor)}`, `Last month ${formatMoney(antes.valor)}`) },
  }[periodo.value];
});

/** Del mes: porcentaje ya cobrado frente a lo que falta. */
const cobradoPct = computed<number | null>(() => {
  const { ingresoMes, adeudoPendiente } = props.stats;
  if (ingresoMes === null || adeudoPendiente === null) return null;
  const mes = Math.max(0, ingresoMes);
  const falta = Math.max(0, adeudoPendiente);
  return mes + falta > 0 ? Math.round((mes * 100) / (mes + falta)) : null;
});
</script>

<template>
  <DashPanel :title="tx('Ingresos', 'Income')">
    <template #actions><button type="button" class="db-link" @click="emit('detalles')">{{ tx('Ver detalles', 'View details') }}</button></template>
    <div class="di">
      <div id="tutorial-step-4" class="di__cab">
        <p class="db-cifra">
          <strong><DashCountUp :value="formatMoney(cifra.valor)" :duration="500" /></strong>
          <span>{{ cifra.texto }}<small>{{ cifra.antes || tx('Pagos confirmados', 'Confirmed payments') }}</small></span>
        </p>
        <FfTabs v-model="periodo" :pestanas="PERIODOS" :etiqueta="tx('Periodo de ingresos', 'Income period')" />
      </div>
      <DashIngresosGrafica v-if="puntos.length" v-model="elegido" :puntos="puntos" />
      <div class="di__pie">
        <div v-if="cobradoPct !== null" class="di__mes">
          <p><b>{{ cobradoPct }}%</b> {{ tx('del mes ya está cobrado', 'of this month is collected') }}</p>
          <span class="di__barra" aria-hidden="true"><i :style="{ width: `${cobradoPct}%` }"></i></span>
        </div>
        <div class="db-datos">
          <button type="button" class="db-dato" @click="emit('deudores')"><b><DashCountUp :value="formatMoney(stats.adeudoPendiente)" /></b><span style="--tono: var(--db-warning)"><i aria-hidden="true"></i>{{ tx('Por cobrar', 'Pending') }}</span></button>
          <button type="button" class="db-dato" @click="emit('renovaciones')"><b><DashCountUp :value="stats.morosidad" /></b><span style="--tono: var(--db-danger)"><i aria-hidden="true"></i>{{ tx('Morosidad', 'Overdue') }}</span></button>
          <button id="tutorial-step-5" type="button" class="db-dato" @click="emit('renovaciones')"><b><DashCountUp :value="stats.porVencer" /></b><span style="--tono: var(--db-accent)"><i aria-hidden="true"></i>{{ tx('Por vencer', 'Expiring soon') }}</span></button>
        </div>
      </div>
    </div>
  </DashPanel>
</template>

<style scoped>
.di { display: flex; flex: 1; flex-direction: column; justify-content: space-between; gap: 18px; }
.di__cab { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 14px; }
/* El texto va debajo de la cifra: así los periodos no cambian de renglón cuando la cantidad es larga. */
.di__cab .db-cifra { display: grid; }
.di__pie { display: grid; gap: 18px; }
.di__mes p { margin: 0 0 8px; color: var(--db-text); font-size: 0.86rem; }
.di__mes b { color: var(--db-title); font-weight: 700; }
.di__barra { display: block; height: 10px; overflow: hidden; border-radius: 99px; background: color-mix(in srgb, var(--db-warning) 46%, var(--db-card)); }
.di__barra i { display: block; height: 100%; border-radius: 99px; background: var(--db-success); box-shadow: 0 0 0 3px var(--db-card); transition: width 0.8s var(--db-ease); animation: di-llena 1.1s 0.25s var(--db-ease) backwards; }
@keyframes di-llena { from { width: 0; } }
@media (prefers-reduced-motion: reduce) { .di__barra i { animation: none; transition: none; } }
.di :deep(.db-dato + .db-dato) { padding-left: clamp(10px, 1.6vw, 20px); border-left: 1px solid var(--db-line); }
@media (max-width: 560px) {
  .di .db-datos { gap: 10px; }
  .di__cab :deep(.ff-ui-tabs) { display: flex; width: 100%; }
  .di__cab :deep(.ff-ui-tabs__tab) { flex: 1; }
}
</style>
