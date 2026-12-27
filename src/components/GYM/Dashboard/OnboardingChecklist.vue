<script setup lang="ts">
/**
 * Onboarding guiado (GET /api/gym/onboarding): pasos para dejar el gimnasio listo, calculados por el backend
 * con los datos reales. Se muestra al dueño y al Admin hasta completarlo o descartarlo (por rol y gimnasio).
 */
import { traducir } from '@/i18n/traducir';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { dashRequest } from '@/composables/gym/dashboard/dashboardApi';
import DashPasos from './DashPasos.vue';
import type { GymRoleKey } from '@/utils/gymSession';

interface Paso { clave: string; hecho: boolean; ruta: string; titulo: string; detalle: string }
interface Onboarding { pasos: Paso[]; completados: number; total: number; completo: boolean }

const props = defineProps<{ role: GymRoleKey; lang: string }>();
const tx = (es: string, en: string) => (props.lang === 'en' ? traducir(es, en) : es);
const router = useRouter();

const CLAVE = `ff_onboarding_descartado_${props.role}`;
const datos = ref<Onboarding | null>(null);
const descartado = ref(false);
try { descartado.value = localStorage.getItem(CLAVE) === '1'; } catch { /* sin almacenamiento */ }

const EN: Record<string, [string, string]> = {
  sede: ['Set up your branch', 'Address, hours and branch details.'],
  tarifas: ['Create your rates', 'Memberships, visits and packages you sell.'],
  personal: ['Add your team', 'Reception, managers and coaches with their own access.'],
  clases: ['Publish your classes', 'Weekly schedule so members can book.'],
  stripe: ['Connect online payments', 'Stripe so members pay from the app.'],
  cliente: ['Register your first client', 'They get an access QR and a member account.'],
};
const texto = (p: Paso): [string, string] => (props.lang === 'en' ? EN[p.clave] : undefined) ?? [p.titulo, p.detalle];

const visible = computed(() => !!datos.value && !datos.value.completo && !descartado.value);
const progreso = computed(() => (datos.value ? Math.round((datos.value.completados / Math.max(1, datos.value.total)) * 100) : 0));

onMounted(async () => {
  if (descartado.value) return;
  try { datos.value = await dashRequest<Onboarding>(props.role, '/api/gym/onboarding'); }
  catch { datos.value = null; } // sin permiso o sin red: no se muestra
});

function ir(p: Paso) {
  void router.push(`/${props.role}/${p.ruta}`);
}
function descartar() {
  descartado.value = true;
  try { localStorage.setItem(CLAVE, '1'); } catch { /* sin almacenamiento */ }
}
</script>

<template>
  <DashPasos
    v-if="visible && datos"
    :titulo="tx('Deja tu gimnasio listo para operar', 'Get your gym ready to run')"
    :progreso="progreso"
    :pasos="datos.pasos.map((p) => ({ clave: p.clave, titulo: texto(p)[0], detalle: texto(p)[1], hecho: p.hecho }))"
    @ocultar="descartar"
    @ir="(clave) => ir(datos!.pasos.find((p) => p.clave === clave)!)"
  />
</template>
