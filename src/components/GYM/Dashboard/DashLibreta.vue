<script setup lang="ts">
// Libreta de turno: recados que el equipo de la sucursal se deja entre turnos. Un pendiente se marca al resolverlo.
import { computed, ref, watch } from 'vue';
import DashPanel from './DashPanel.vue';
import FfButton from '@/components/ui/FfButton.vue';
import { dashRequest } from '@/composables/gym/dashboard/dashboardApi';
import { tx } from '@/composables/useUiLang';
import { textoSeguro } from '@/utils/erroresApi';
import { regionActual, zonaActual } from '@/utils/region';
import type { GymRoleKey } from '@/utils/gymSession';

interface Nota { id: number; texto: string; autor: string; mia: boolean; pendiente: boolean; hecha_en: string | null; hecha_por: string | null; creado_en: string }
const props = defineProps<{ role: GymRoleKey; sedeId: number }>();
const notas = ref<Nota[]>([]), cargando = ref(true), guardando = ref(false), error = ref('');
const texto = ref(''), pendiente = ref(true), todas = ref(false);
const VISIBLES = 5;

const pedir = <T,>(ruta = '', o: { method?: string; body?: unknown } = {}) => dashRequest<T>(props.role, `/api/gym/libreta${ruta}`, o as never);
async function cargar() {
  const sede = props.sedeId;
  if (!sede) return;
  try {
    const d = await pedir<{ notas: Nota[] }>(`?sede_id=${sede}`);
    if (sede === props.sedeId) { notas.value = d.notas; error.value = ''; }
  } catch (e) { error.value = textoSeguro(e, tx('No se pudo cargar la libreta.', 'The notebook could not be loaded.')); }
  finally { cargando.value = false; }
}
watch(() => props.sedeId, () => { notas.value = []; cargando.value = true; void cargar(); }, { immediate: true });

const orden = (n: Nota) => (n.pendiente && !n.hecha_en ? 0 : n.pendiente ? 2 : 1);
const lista = computed(() => [...notas.value].sort((a, b) => orden(a) - orden(b) || b.id - a.id));
const visibles = computed(() => (todas.value ? lista.value : lista.value.slice(0, VISIBLES)));
const faltan = computed(() => notas.value.filter((n) => n.pendiente && !n.hecha_en).length);
const cuando = (f: string) => new Intl.DateTimeFormat(regionActual(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: zonaActual() }).format(new Date(f));

async function hacer(fn: () => Promise<unknown>, falla: string) {
  if (guardando.value) return;
  guardando.value = true; error.value = '';
  try { await fn(); await cargar(); } catch (e) { error.value = textoSeguro(e, falla); } finally { guardando.value = false; }
}
const agregar = () => {
  const t = texto.value.trim();
  if (t.length < 2) return;
  void hacer(async () => { await pedir('', { method: 'POST', body: { sede_id: props.sedeId, texto: t, pendiente: pendiente.value } }); texto.value = ''; }, tx('No se pudo guardar el recado.', 'The note could not be saved.'));
};
const marcar = (n: Nota) => hacer(() => pedir(`/${n.id}`, { method: 'PATCH', body: { hecha: !n.hecha_en } }), tx('No se pudo actualizar el recado.', 'The note could not be updated.'));
const quitar = (n: Nota) => hacer(() => pedir(`/${n.id}`, { method: 'DELETE' }), tx('No se pudo eliminar el recado.', 'The note could not be deleted.'));
</script>

<template>
  <DashPanel tag="section" :title="tx('Libreta de turno', 'Shift notebook')" :detalle="faltan ? (faltan === 1 ? tx('1 pendiente por resolver', '1 task to solve') : tx(`${faltan} pendientes por resolver`, `${faltan} tasks to solve`)) : tx('Recados para el siguiente turno', 'Notes for the next shift')">
    <form class="lb-form" @submit.prevent="agregar">
      <input v-model="texto" maxlength="500" :placeholder="tx('Ej. Falta cambio en la caja', 'E.g. The register is short on change')" :aria-label="tx('Nuevo recado', 'New note')" />
      <label class="lb-check"><input v-model="pendiente" type="checkbox" /><i aria-hidden="true"></i><span>{{ tx('Hay que resolverlo', 'Needs solving') }}</span></label>
      <FfButton type="submit" tamano="sm" :disabled="guardando || texto.trim().length < 2">{{ tx('Anotar', 'Add note') }}</FfButton>
    </form>
    <p v-if="error" class="lb-error" role="alert">{{ error }}</p>
    <p v-if="!cargando && !lista.length && !error" class="lb-nada">{{ tx('Sin recados. Lo que anotes aquí lo ve todo el equipo de esta sucursal.', 'No notes. Everyone on this branch’s team sees what you write here.') }}</p>
    <ul v-else class="lb-lista">
      <li v-for="n in visibles" :key="n.id" :class="{ hecha: n.hecha_en }">
        <label v-if="n.pendiente" class="lb-check"><input type="checkbox" :checked="!!n.hecha_en" :disabled="guardando" :aria-label="n.texto" @change="marcar(n)" /><i aria-hidden="true"></i></label>
        <span v-else class="lb-nota" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 9h7M8.500 13h4" /></svg></span>
        <p><span>{{ n.texto }}</span><small>{{ n.hecha_en ? tx(`Resuelto por ${n.hecha_por}`, `Solved by ${n.hecha_por}`) : `${n.autor} · ${cuando(n.creado_en)}` }}</small></p>
        <button v-if="n.mia || role !== 'GYM_RECEPCIONIST'" type="button" class="lb-x" :disabled="guardando" :aria-label="`${tx('Eliminar', 'Delete')}: ${n.texto}`" @click="quitar(n)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
      </li>
    </ul>
    <button v-if="lista.length > VISIBLES" type="button" class="db-link lb-mas" @click="todas = !todas">{{ todas ? tx('Ver menos', 'See less') : `${tx('Ver todos', 'See all')} (${lista.length})` }}</button>
  </DashPanel>
</template>

<style scoped>
.lb-form { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 10px 16px; margin-bottom: 12px; }
.lb-form > input { min-width: 0; min-height: 46px; padding: 0 14px; border: 1px solid var(--db-line-2); border-radius: var(--db-radius-sm); background: color-mix(in srgb, var(--db-text) 5%, transparent); color: var(--db-title); font: inherit; }
.lb-form > input:focus { outline: 2px solid var(--db-accent); outline-offset: -1px; }
.lb-form > input::placeholder { color: var(--db-muted); }
.lb-check { position: relative; display: inline-flex; align-items: center; gap: 10px; min-height: 44px; min-width: 26px; color: var(--db-text); font-size: 0.88rem; cursor: pointer; }
.lb-check input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.lb-check i { display: grid; place-items: center; flex: none; width: 22px; height: 22px; border: 2px solid var(--db-line-2); border-radius: 7px; }
.lb-check input:checked + i { border-color: var(--db-success); background: var(--db-success); }
.lb-check input:checked + i::after { content: ''; width: 10px; height: 5px; border: solid var(--db-card); border-width: 0 0 2.5px 2.5px; transform: translateY(-1px) rotate(-45deg); }
.lb-check input:focus-visible + i { outline: 2px solid var(--db-accent); outline-offset: 2px; }
.lb-error { margin: 0 0 10px; color: var(--db-danger); font-size: 0.88rem; }
.lb-nada { margin: 0; padding: 18px; border: 1px dashed var(--db-line-2); border-radius: var(--db-radius-sm); font-size: 0.9rem; line-height: 1.45; text-align: center; }
.lb-lista { display: grid; margin: 0; padding: 0; list-style: none; }
.lb-lista li { display: flex; align-items: center; gap: 12px; min-height: 58px; padding: 6px 0; border-bottom: 1px solid var(--db-line); }
.lb-lista li:last-child { border-bottom: 0; }
.lb-lista p { flex: 1; min-width: 0; margin: 0; overflow-wrap: anywhere; line-height: 1.4; }
.lb-lista p span { display: block; color: var(--db-title); font-size: 0.95rem; }
.lb-lista small { color: var(--db-muted); font-size: 0.8rem; }
.lb-lista .hecha p span { color: var(--db-muted); text-decoration: line-through; }
.lb-nota { flex: none; width: 26px; color: var(--db-muted); }
.lb-nota svg, .lb-x svg { display: block; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.lb-x { display: grid; place-items: center; flex: none; width: 44px; height: 44px; padding: 0; border: 0; border-radius: var(--db-radius-sm); background: transparent; color: var(--db-muted); cursor: pointer; }
.lb-x:hover { background: var(--db-hover); color: var(--db-danger); }
.lb-x:focus-visible { outline: 2px solid var(--db-accent); }
.lb-mas { align-self: center; margin: 8px 0 0; }
@media (max-width: 640px) { .lb-form { grid-template-columns: minmax(0, 1fr) auto; } .lb-form > input { grid-column: 1 / -1; } }
</style>
