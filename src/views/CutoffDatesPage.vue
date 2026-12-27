<template>
  <component :is="HeadingComponent">
    <section class="cutoff-page">
      <CutoffDates page />
    </section>
  </component>
</template>

<script setup lang="ts">
// Página completa de «Fechas de corte»: reutiliza el mismo componente que el modal de los dashboards.
import { computed, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import CutoffDates from '@/components/GYM/Cutoff/CutoffDates.vue';

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER';
const HEADINGS: Record<RoleKey, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
};
const route = useRoute();
const roleKey = computed<RoleKey>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return (r in HEADINGS ? r : 'GYM_ACCOUNT') as RoleKey;
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
</script>

<style scoped>
.cutoff-page { width: 100%; min-width: 0; }
</style>
