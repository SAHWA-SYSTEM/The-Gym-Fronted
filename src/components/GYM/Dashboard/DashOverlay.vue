<script setup lang="ts">
// Capa de fondo para los modales del Dashboard: cierra con Escape o clic fuera
// y bloquea el desplazamiento de la página mientras está abierta.
import { onBeforeUnmount, watch } from 'vue';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();

const onKey = (event: KeyboardEvent) => {
  if (event.key === 'Escape') emit('close');
};

watch(() => props.open, (open, wasOpen) => {
  if (open) {
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
  } else if (wasOpen) {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKey);
  }
}, { immediate: true });

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  if (props.open) document.body.style.overflow = '';
});
</script>

<template>
  <Teleport to="body"><Transition name="db-pop">
    <div v-if="open" class="db-overlay ff-layer" @click.self="emit('close')"><slot /></div>
  </Transition></Teleport>
</template>
