<script setup lang="ts">
// Contenedor del panel GYM_RECEPCIONIST. La navegación, la sucursal, las
// notificaciones y el cierre de sesión viven en GymShell (components/GYM/Shell).
import GymShell from '@/components/GYM/Shell/GymShell.vue';
</script>

<template>
  <GymShell role="GYM_RECEPCIONIST">
    <slot />
  </GymShell>
</template>
