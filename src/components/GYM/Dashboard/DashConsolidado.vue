<script setup lang="ts">
import { traducir } from '@/i18n/traducir';
import EstadoVista from '@/components/ui/EstadoVista.vue';
// Resumen de todas las sedes que el usuario puede ver (GET /api/gym/dashboard/consolidado).
// Dueño y admin: todo el gimnasio; gerente: sus sedes asignadas. Con una sola sede no se muestra.
import { computed, onMounted, ref } from 'vue';
import DashPanel from './DashPanel.vue';
import { dashRequest, formatMoney } from '@/composables/gym/dashboard/dashboardApi';
import type { GymRoleKey } from '@/utils/gymSession';

interface FilaSede {
  sede_id: number;
  sede: string;
  clientes_vigentes: number;
  por_vencer_7_dias: number;
  vencidos: number;
  altas_mes: number;
  ingresos_hoy: number;
  ingresos_mes: number;
  asistencias_hoy: number;
}
interface Consolidado {
  fecha: string;
  sedes: FilaSede[];
  totales: Omit<FilaSede, 'sede_id' | 'sede'>;
}

const props = defineProps<{ role: GymRoleKey; lang: string }>();
const tx = (es: string, en: string) => (props.lang === 'en' ? traducir(es, en) : es);

const datos = ref<Consolidado | null>(null);
const error = ref('');
const cargando = ref(false);
const visible = computed(() => (datos.value?.sedes?.length ?? 0) > 1);

/** La barra de cada sede se mide contra la que más ingresó este mes. */
const mayorIngreso = computed(() => Math.max(1, ...(datos.value?.sedes ?? []).map((x) => x.ingresos_mes)));

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try {
    datos.value = await dashRequest<Consolidado>(props.role, '/api/gym/dashboard/consolidado');
  } catch (e) {
    error.value = e instanceof Error ? e.message : tx('No se pudo cargar el resumen.', 'Could not load the summary.');
  } finally {
    cargando.value = false;
  }
};

onMounted(cargar);
</script>

<template>
  <DashPanel
    v-if="visible || (error && datos)"
    tag="section"
    :title="tx('Todas tus sedes', 'All your branches')"
  >
    <template #actions>
      <button type="button" class="db-link" :disabled="cargando" @click="cargar">{{ tx('Actualizar', 'Refresh') }}</button>
    </template>
    <EstadoVista v-if="error" estado="error" compacto :titulo="error" @reintentar="cargar" />
    <div v-if="datos" class="cons-scroll">
      <table class="cons-tabla">
        <thead>
          <tr>
            <th scope="col">{{ tx('Sede', 'Branch') }}</th>
            <th scope="col">{{ tx('Vigentes', 'Active') }}</th>
            <th scope="col">{{ tx('Por vencer (7 d)', 'Expiring (7 d)') }}</th>
            <th scope="col">{{ tx('Vencidos', 'Expired') }}</th>
            <th scope="col">{{ tx('Altas del mes', 'New this month') }}</th>
            <th scope="col">{{ tx('Asistencias hoy', 'Check-ins today') }}</th>
            <th scope="col">{{ tx('Ingresos hoy', 'Revenue today') }}</th>
            <th scope="col">{{ tx('Ingresos del mes', 'Revenue this month') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in datos.sedes" :key="s.sede_id">
            <th scope="row">{{ s.sede }}</th>
            <td :data-label="tx('Vigentes', 'Active')">{{ s.clientes_vigentes }}</td>
            <td :data-label="tx('Por vencer (7 d)', 'Expiring (7 d)')" :class="{ aviso: s.por_vencer_7_dias > 0 }">{{ s.por_vencer_7_dias }}</td>
            <td :data-label="tx('Vencidos', 'Expired')" :class="{ alerta: s.vencidos > 0 }">{{ s.vencidos }}</td>
            <td :data-label="tx('Altas del mes', 'New this month')">{{ s.altas_mes }}</td>
            <td :data-label="tx('Asistencias hoy', 'Check-ins today')">{{ s.asistencias_hoy }}</td>
            <td :data-label="tx('Ingresos hoy', 'Revenue today')">{{ formatMoney(s.ingresos_hoy) }}</td>
            <td :data-label="tx('Ingresos del mes', 'Revenue this month')">{{ formatMoney(s.ingresos_mes) }}<i class="cons-barra" aria-hidden="true"><b :style="{ width: `${Math.round((s.ingresos_mes / mayorIngreso) * 100)}%` }"></b></i></td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{{ tx('Total', 'Total') }}</th>
            <td :data-label="tx('Vigentes', 'Active')">{{ datos.totales.clientes_vigentes }}</td>
            <td :data-label="tx('Por vencer (7 d)', 'Expiring (7 d)')">{{ datos.totales.por_vencer_7_dias }}</td>
            <td :data-label="tx('Vencidos', 'Expired')">{{ datos.totales.vencidos }}</td>
            <td :data-label="tx('Altas del mes', 'New this month')">{{ datos.totales.altas_mes }}</td>
            <td :data-label="tx('Asistencias hoy', 'Check-ins today')">{{ datos.totales.asistencias_hoy }}</td>
            <td :data-label="tx('Ingresos hoy', 'Revenue today')">{{ formatMoney(datos.totales.ingresos_hoy) }}</td>
            <td :data-label="tx('Ingresos del mes', 'Revenue this month')">{{ formatMoney(datos.totales.ingresos_mes) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </DashPanel>
</template>

<style scoped>
.cons-scroll { overflow-x: auto; }
.cons-tabla { width: 100%; border-collapse: collapse; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
.cons-tabla th, .cons-tabla td { padding: 12px 10px; border-bottom: 1px solid var(--db-line); text-align: right; }
.cons-tabla tr > :first-child { padding-left: 0; text-align: left; }
.cons-tabla tr > :last-child { padding-right: 0; min-width: 130px; }
.cons-tabla thead th { color: var(--db-muted); font-size: 0.8rem; font-weight: 500; line-height: 1.3; vertical-align: bottom; }
.cons-tabla th[scope='row'] { color: var(--db-title); font-weight: 600; }
.cons-tabla tbody td:last-child { color: var(--db-title); font-weight: 600; }
.cons-tabla tfoot th, .cons-tabla tfoot td { border-bottom: 0; color: var(--db-title); font-weight: 700; }
.cons-tabla td.aviso { color: var(--db-warning); font-weight: 700; }
.cons-tabla td.alerta { color: var(--db-danger); font-weight: 700; }
.cons-barra { display: block; height: 5px; margin-top: 5px; overflow: hidden; border-radius: 3px; background: color-mix(in srgb, var(--db-text) 10%, transparent); }
.cons-barra b { display: block; height: 100%; min-width: 3px; border-radius: 3px; background: var(--db-success); }

@media (max-width: 860px) {
  .cons-tabla, .cons-tabla :is(tbody, tfoot) { display: block; }
  .cons-tabla thead { display: none; }
  .cons-tabla tr { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px 16px; padding: 16px 0; border-bottom: 1px solid var(--db-line); }
  .cons-tabla tfoot tr { padding-bottom: 0; border-bottom: 0; }
  .cons-tabla tr > :is(th, td) { min-width: 0; padding: 0; border: 0; text-align: left; }
  .cons-tabla tr > th { grid-column: 1 / -1; font-size: 1rem; }
  .cons-tabla td::before { content: attr(data-label); display: block; color: var(--db-muted); font-size: 0.78rem; font-weight: 500; }
}
</style>
