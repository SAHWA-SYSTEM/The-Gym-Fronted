<script setup lang="ts">
// "Sede lista para operar": qué falta configurar en la sucursal elegida y un acceso directo para resolverlo.
// Se oculta sola cuando todo está completo (y se puede ocultar a mano por sede).
import { traducir } from '@/i18n/traducir';
import { computed, ref, watch } from 'vue';
import type { GymRoleKey } from '@/utils/gymSession';
import { dashRequest } from '@/composables/gym/dashboard/dashboardApi';
import DashPasos from './DashPasos.vue';

interface Item { clave: string; requerido: boolean; ok: boolean; titulo: string; detalle: string; ruta: string }
interface Checklist { sede: string; lista_para_operar: boolean; progreso: number; items: Item[] }

const props = defineProps<{ role: GymRoleKey; sedeId: number; lang?: string }>();
const emit = defineEmits<{ (e: 'go', ruta: string): void }>();
const tx = (es: string, en: string) => (props.lang === 'en' ? traducir(es, en) : es);

const datos = ref<Checklist | null>(null);
const oculto = ref(false);
const claveOculto = computed(() => `ff-setup-oculto-${props.sedeId}`);

const cargar = async () => {
  datos.value = null;
  if (!props.sedeId) return;
  oculto.value = localStorage.getItem(claveOculto.value) === '1';
  try { datos.value = await dashRequest<Checklist>(props.role, `/api/gym/configuracion-sede?sede_id=${props.sedeId}`); }
  catch { datos.value = null; } // el checklist es una ayuda: si falla, no estorba al resto del panel
};
watch(() => props.sedeId, cargar, { immediate: true });

const pendientes = computed(() => (datos.value?.items || []).filter((i) => !i.ok));
const visible = computed(() => !!datos.value && pendientes.value.length > 0 && !oculto.value);
const ocultar = () => { localStorage.setItem(claveOculto.value, '1'); oculto.value = true; };
</script>

<template>
  <DashPasos
    v-if="visible && datos"
    :titulo="datos.lista_para_operar ? tx(`${datos.sede}: lista para operar`, `${datos.sede}: ready`) : tx(`Termina de configurar ${datos.sede}`, `Finish setting up ${datos.sede}`)"
    :progreso="datos.progreso"
    :pasos="datos.items.map((i) => ({ clave: i.clave, titulo: i.titulo, detalle: i.detalle, hecho: i.ok, requerido: i.requerido }))"
    @ocultar="ocultar"
    @ir="(clave) => emit('go', datos!.items.find((i) => i.clave === clave)!.ruta)"
  />
</template>
