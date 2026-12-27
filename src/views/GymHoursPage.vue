<template>
  <component :is="HeadingComponent">
    <section class="agenda-page">
      <GymOpeningHours page />
    </section>
  </component>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import { useRoute } from 'vue-router';
import GymOpeningHours from '@/components/Modals/GymOpeningHours.vue';

type RoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST';
const HEADINGS: Record<RoleKey, ReturnType<typeof defineAsyncComponent>> = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};
const route = useRoute();
const roleKey = computed<RoleKey>(() => {
  const r = String(route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT').trim();
  return (r in HEADINGS ? r : 'GYM_ACCOUNT') as RoleKey;
});
const HeadingComponent = computed(() => HEADINGS[roleKey.value]);
</script>

<style scoped>
.agenda-page { padding: 24px clamp(14px, 3vw, 32px) calc(32px + var(--ff-bottom-clear, 0px)); }
@media (max-width: 899px) { .agenda-page { padding: 12px 12px calc(24px + var(--ff-bottom-clear, 0px)); } }
</style>