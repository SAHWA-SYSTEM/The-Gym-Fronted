<script setup lang="ts">
/**
 * Correo que, si no cabe, pasa a la siguiente línea justo después de la "@" (y solo si aun así no cabe, en
 * cualquier punto), en lugar de cortarse con "…" a media palabra.
 *
 *   <FfCorreo :valor="user.email" vacio="—" />
 */
import { computed } from 'vue';

const props = withDefaults(defineProps<{ valor?: string | null; vacio?: string }>(), { valor: '', vacio: '—' });

const partes = computed<[string, string]>(() => {
  const correo = String(props.valor || '').trim();
  if (!correo) return [props.vacio, ''];
  const i = correo.lastIndexOf('@');
  return i > 0 ? [correo.slice(0, i), correo.slice(i)] : [correo, ''];
});
</script>

<template>
  <span class="ff-correo" :title="valor || undefined">{{ partes[0] }}<wbr />{{ partes[1] }}</span>
</template>

<style scoped>
.ff-correo {
  min-width: 0;
  overflow-wrap: anywhere;
  white-space: normal;
}
</style>
