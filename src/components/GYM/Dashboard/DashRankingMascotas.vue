<script setup lang="ts">
// Competencia de mascotas de la sede en el panel del personal. Se vuelve a pedir si cambia la sede.
import { defineAsyncComponent } from 'vue';
import DashPanel from './DashPanel.vue';
import type { RankingSede } from '@/components/mascota/RankingMascotas.vue';
import { dashRequest } from '@/composables/gym/dashboard/dashboardApi';
import { tx } from '@/composables/useUiLang';
import type { GymRoleKey } from '@/utils/gymSession';

const RankingMascotas = defineAsyncComponent(() => import('@/components/mascota/RankingMascotas.vue'));
const props = defineProps<{ role: GymRoleKey; sedeId: number }>();
const cargar = () => dashRequest<RankingSede>(props.role, `/api/gym/mascotas/ranking?sede_id=${props.sedeId}`);
</script>

<template>
  <DashPanel v-if="sedeId" tag="section" :title="tx('Competencia de mascotas', 'Pet ranking')" :detalle="tx('Socios activos de esta sede, de más a menos días de racha', 'Active members of this branch, from longest to shortest streak')">
    <RankingMascotas :key="sedeId" :cargar="cargar" />
  </DashPanel>
</template>
