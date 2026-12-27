// src/composables/useGymRole.js
import { computed, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { GYM_ROLE_CONFIG } from '@/config/gymRoleConfig';
import { normalizeGymRole } from '@/utils/gymSession';

const HEADINGS = {
  GYM_ACCOUNT: defineAsyncComponent(() => import('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue')),
  GYM_ADMIN: defineAsyncComponent(() => import('@/components/GYM_ADMIN/HeadingGYM_ADMIN.vue')),
  GYM_MANAGER: defineAsyncComponent(() => import('@/components/GYM_MANAGER/HeadingGYM_MANAGER.vue')),
  GYM_RECEPCIONIST: defineAsyncComponent(() => import('@/components/GYM_RECEPCIONIST/HeadingGYM_RECEPCIONIST.vue')),
};

export function useGymRole() {
  const route = useRoute();
  const router = useRouter();

  const role = computed(() => {
    const raw = route?.meta?.allowedRole || sessionStorage.getItem('user_role') || 'GYM_ACCOUNT';
    return normalizeGymRole(String(raw));
  });

  const roleConfig = computed(() => GYM_ROLE_CONFIG[role.value]);
  const HeadingComponent = computed(() => HEADINGS[role.value]);
  const langStorageKey = computed(() => `${role.value}-idioma`);
  const tutorialStorageKey = computed(() => `${role.value}-tutorialActivo`);

  // Navega respetando el prefijo de ruta del rol: goRole('edit-user', { id: 5 })
  const goRole = (baseName, params = {}, query = undefined) => {
    const prefix = roleConfig.value.routePrefix ?? '';
    return router.push({
      name: `${prefix}${baseName}`,
      params,
      ...(query ? { query } : {}),
    });
  };

  return {
    role,
    roleConfig,
    HeadingComponent,
    langStorageKey,
    tutorialStorageKey,
    goRole,
  };
}
