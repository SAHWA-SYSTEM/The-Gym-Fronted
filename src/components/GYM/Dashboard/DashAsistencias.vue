<script setup lang="ts">
// Asistencias de la sede: entradas de hoy en grande y la semana en barras.
// «En las instalaciones» solo aparece si el servidor manda ese dato.
import { computed } from 'vue';
import DashPanel from './DashPanel.vue';
import DashCountUp from './DashCountUp.vue';
import DashWeekChart from './DashWeekChart.vue';
import { tx } from '@/composables/useUiLang';
import type { WeekDay } from '@/composables/gym/dashboard/dashboardApi';

const props = withDefaults(defineProps<{
  hoy: number | string;
  semana: number | string;
  week: WeekDay[];
  /** false = la API de asistencias no respondió. */
  cargado: boolean;
  dentro?: number | string;
  verTodo?: boolean;
  /** Ids que usa el tutorial de ayuda. */
  idHoy?: string;
  idSemana?: string;
}>(), { dentro: '—', verTodo: false, idHoy: undefined, idSemana: undefined });
const emit = defineEmits<{ detalles: [] }>();
/** Promedio de los días ya terminados que tuvieron entradas. */
const promedio = computed(() => {
  const v = props.week.filter((d) => !d.futuro && !d.hoy && Number(d.value) > 0).map((d) => Number(d.value));
  return v.length > 1 ? Math.round(v.reduce((s, n) => s + n, 0) / v.length) : null;
});
</script>

<template>
  <DashPanel :title="tx('Asistencias', 'Attendance')">
    <template v-if="verTodo" #actions><button type="button" class="db-link" @click="emit('detalles')">{{ tx('Ver todas', 'View all') }}</button></template>
    <div class="as">
      <p :id="idHoy" class="db-cifra">
        <strong><DashCountUp :value="hoy" /></strong>
        <span>{{ Number(hoy) === 1 ? tx('entrada hoy', 'entry today') : tx('entradas hoy', 'entries today') }}
          <small v-if="cargado"><DashCountUp :value="semana" /> {{ tx('esta semana', 'this week') }}<template v-if="promedio"> · {{ tx(`promedio ${promedio} al día`, `${promedio} a day on average`) }}</template></small>
          <small v-if="typeof dentro === 'number'">{{ dentro }} {{ tx('en las instalaciones', 'on site now') }}</small>
        </span>
      </p>
      <DashWeekChart v-if="cargado" :id="idSemana" :week="week" />
      <p v-else :id="idSemana" class="as__nada">{{ tx('Todavía no hay datos de asistencia de esta semana.', 'No attendance data for this week yet.') }}</p>
    </div>
  </DashPanel>
</template>

<style scoped>
.as { display: flex; flex: 1; flex-direction: column; justify-content: space-between; gap: 20px; }
.as__nada { flex: 1; display: grid; place-items: center; min-height: 120px; margin: 0; padding: 16px; border: 1px dashed var(--db-line-2); border-radius: var(--db-radius-sm); color: var(--db-text); font-size: 0.88rem; text-align: center; }
</style>
