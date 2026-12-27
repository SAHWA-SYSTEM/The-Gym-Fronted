<script setup lang="ts">
// Contenedor del panel GYM_ADMIN. La navegación, la sucursal, las
// notificaciones y el cierre de sesión viven en GymShell (components/GYM/Shell).
import GymShell from '@/components/GYM/Shell/GymShell.vue';
</script>

<template>
  <GymShell role="GYM_ADMIN">
    <slot />
  </GymShell>
</template>
