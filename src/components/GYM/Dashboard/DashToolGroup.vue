<script setup lang="ts">
// Grupo de herramientas con título.
defineProps<{ title: string }>();
</script>

<template>
  <div class="group">
    <h2>{{ title }}</h2>
    <slot />
  </div>
</template>

<style scoped>
.group { display: grid; align-content: start; gap: 10px; min-width: 0; }
.group h2 { margin: 0 0 2px; color: var(--db-title); font-size: 1.15rem; font-weight: 600; }
</style>
