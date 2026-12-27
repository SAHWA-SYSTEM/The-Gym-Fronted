<template>
  <teleport to="body">
    <div v-if="isOpen" class="modal-overlay ff-layer" @click.self="$emit('close')">
      <div class="modal-content">
        <button class="close-btn" @click="$emit('close')">×</button>
        <slot></slot>
      </div>
    </div>
  </teleport>
</template>

<script setup>
defineProps({ isOpen: Boolean });
defineEmits(['close']);
</script>

<style scoped>
.modal-overlay { 
  position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
  background: rgba(0, 0, 0, 0.85); display: flex; 
  justify-content: center; align-items: center; z-index: var(--ff-z-dialog, 4000);
  padding: max(16px, env(safe-area-inset-top, 0px)) 16px max(16px, env(safe-area-inset-bottom, 0px));
  backdrop-filter: blur(4px);
}
.modal-content { 
  background: var(--bg-cards, #0f0f0f); color: var(--color-texto-general, inherit); padding: clamp(20px, 5vw, 30px); border-radius: 16px;
  max-height: calc(100dvh - 32px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); overflow-y: auto; overflow-x: hidden;
  width: 90%; max-width: 400px; min-width: 0; text-align: center; overflow-wrap: anywhere; 
  position: relative; border: 1px solid color-mix(in srgb, var(--color-texto-general, #fff) 14%, transparent); 
}
.close-btn { 
  position: absolute; top: 15px; right: 15px; background: none; 
  border: none; color: var(--ui-muted); font-size: 1.75rem; cursor: pointer; 
}
.close-btn:hover { color: #fff; }
</style>