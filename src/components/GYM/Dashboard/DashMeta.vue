<script setup lang="ts">
// Meta del mes de la sucursal: cuánto se quiere cobrar y cuántos socios nuevos, contra lo que va.
import { computed, reactive, ref, watch } from 'vue';
import DashPanel from './DashPanel.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import { dashRequest, formatMoney } from '@/composables/gym/dashboard/dashboardApi';
import { tx } from '@/composables/useUiLang';
import { textoSeguro } from '@/utils/erroresApi';
import { simboloMoneda } from '@/utils/region';
import type { GymRoleKey } from '@/utils/gymSession';

interface Meta { dia: number; dias: number; meta: { ingresos: number | null; altas: number | null }; van: { ingresos: number; altas: number }; puede_editar: boolean }
const props = defineProps<{ role: GymRoleKey; sedeId: number }>();
const d = ref<Meta | null>(null), abierto = ref(false), guardando = ref(false), error = ref('');
const form = reactive<{ ingresos: string | number | null; altas: string | number | null }>({ ingresos: '', altas: '' });

async function cargar() {
  const sede = props.sedeId;
  if (!sede) return;
  const r = await dashRequest<Meta>(props.role, `/api/gym/meta-mes?sede_id=${sede}`).catch(() => null);
  if (sede === props.sedeId) d.value = r;
}
watch(() => props.sedeId, () => { d.value = null; void cargar(); }, { immediate: true });

const filas = computed(() => {
  const m = d.value;
  if (!m) return [];
  const fila = (clave: string, nombre: string, va: number, meta: number | null, ver: (n: number) => string) => meta ? [{ clave, nombre, va: ver(va), meta: ver(meta), pct: Math.min(100, Math.round((va * 100) / meta)), falta: Math.max(0, meta - va), alDia: ver(Math.ceil(Math.max(0, meta - va) / Math.max(1, m.dias - m.dia + 1))) }] : [];
  return [
    ...fila('ingresos', tx('Cobrado', 'Collected'), m.van.ingresos, m.meta.ingresos, (n) => formatMoney(n)),
    ...fila('altas', tx('Socios nuevos', 'New members'), m.van.altas, m.meta.altas, (n) => String(n)),
  ];
});
/** Parte del mes que ya pasó: la rayita de la barra. */
const ritmo = computed(() => (d.value ? Math.round((d.value.dia * 100) / d.value.dias) : 0));
const quedan = computed(() => (d.value ? d.value.dias - d.value.dia : 0));

function editar() { form.ingresos = d.value?.meta.ingresos ?? ''; form.altas = d.value?.meta.altas ?? ''; error.value = ''; abierto.value = true; }
async function guardar() {
  if (guardando.value) return;
  guardando.value = true; error.value = '';
  try {
    await dashRequest(props.role, '/api/gym/meta-mes', { method: 'PUT', body: { sede_id: props.sedeId, ingresos: form.ingresos, altas: form.altas } } as never);
    abierto.value = false; await cargar();
  } catch (e) { error.value = textoSeguro(e, tx('No se pudo guardar la meta.', 'The goal could not be saved.')); }
  finally { guardando.value = false; }
}
</script>

<template>
  <DashPanel v-if="d" tag="section" :title="tx('Meta del mes', 'Goal of the month')" :detalle="quedan ? (quedan === 1 ? tx('Queda 1 día', '1 day left') : tx(`Quedan ${quedan} días`, `${quedan} days left`)) : tx('Hoy cierra el mes', 'The month closes today')">
    <template #actions><button v-if="d.puede_editar && filas.length" type="button" class="db-link" @click="editar">{{ tx('Cambiar', 'Change') }}</button></template>
    <div v-if="!filas.length" class="mt-nada">
      <p>{{ d.puede_editar ? tx('Pon una meta y mira cada día cuánto falta para llegar.', 'Set a goal and see every day how much is left.') : tx('La administración todavía no pone la meta de este mes.', 'Management has not set this month’s goal yet.') }}</p>
      <FfButton v-if="d.puede_editar" tamano="sm" @click="editar">{{ tx('Poner meta', 'Set goal') }}</FfButton>
    </div>
    <div v-for="f in filas" v-else :key="f.clave" class="mt-fila">
      <p><span>{{ f.nombre }}</span><b>{{ f.va }}</b><small>{{ tx('de', 'of') }} {{ f.meta }}</small></p>
      <div class="mt-barra" role="progressbar" :aria-label="f.nombre" :aria-valuenow="f.pct" aria-valuemin="0" aria-valuemax="100"><i :class="{ lista: f.pct >= 100 }" :style="{ width: `${f.pct}%` }"></i><em v-if="f.pct < 100" :style="{ left: `${ritmo}%` }"></em></div>
      <small>{{ f.falta ? `${f.pct}% · ${tx('hacen falta', 'you need')} ${f.alDia} ${tx('por día', 'per day')}` : tx('Meta cumplida', 'Goal reached') }}</small>
    </div>
    <p v-if="filas.some((f) => f.falta)" class="mt-pista">{{ tx('La raya marca dónde deberías ir hoy.', 'The mark shows where you should be today.') }}</p>

    <FfDialogo v-if="abierto" :titulo="tx('Meta del mes', 'Goal of the month')" :subtitulo="tx('Puedes poner una o las dos. Déjala vacía para quitarla.', 'Set one or both. Leave it empty to remove it.')" ancho="sm" :ocupado="guardando" @cerrar="abierto = false">
      <form id="mt-form" class="mt-form" @submit.prevent="guardar">
        <FfField v-model="form.ingresos" type="number" step="0.01" min="0" :prefix="simboloMoneda()" :label="tx('Cuánto quieres cobrar', 'How much you want to collect')" />
        <FfField v-model="form.altas" type="number" min="0" :label="tx('Cuántos socios nuevos', 'How many new members')" />
        <p v-if="error" class="mt-error" role="alert">{{ error }}</p>
      </form>
      <template #pie><FfButton type="submit" form="mt-form" :cargando="guardando">{{ tx('Guardar', 'Save') }}</FfButton></template>
    </FfDialogo>
  </DashPanel>
</template>

<style scoped>
.mt-nada { display: grid; justify-items: center; gap: 12px; padding: 18px; border: 1px dashed var(--db-line-2); border-radius: var(--db-radius-sm); text-align: center; }
.mt-nada p { margin: 0; font-size: 0.92rem; line-height: 1.45; }
.mt-fila + .mt-fila { margin-top: 20px; }
.mt-fila p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; margin: 0 0 8px; }
.mt-fila p span { flex: 1 1 auto; color: var(--db-text); font-size: 0.92rem; }
.mt-fila b { color: var(--db-title); font-family: var(--ff-font-heading); font-size: 1.5rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.mt-fila small, .mt-pista { color: var(--db-muted); font-size: 0.82rem; }
.mt-barra { position: relative; height: 12px; margin-bottom: 8px; border-radius: 6px; background: color-mix(in srgb, var(--db-text) 12%, transparent); }
.mt-barra i { display: block; height: 100%; border-radius: 6px; background: var(--db-accent); transition: width 0.6s var(--db-ease); }
.mt-barra i.lista { background: var(--db-success); }
.mt-barra em { position: absolute; top: -4px; bottom: -4px; width: 3px; border-radius: 2px; background: var(--db-warning); box-shadow: 0 0 0 2px var(--db-card); }
.mt-pista { margin: 14px 0 0; }
.mt-form { display: grid; gap: 16px; }
.mt-error { margin: 0; color: var(--ui-danger); }
</style>
