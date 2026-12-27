<script setup lang="ts">
/**
 * Credencial completa en un diálogo (listados de clientes y personal, QR del socio).
 *
 *   <CredencialDialogo endpoint="/api/gym/clientes/123/credencial" @cerrar="…">
 *     <template #extra><FfButton …>Rostro</FfButton></template>
 *   </CredencialDialogo>
 */
import { ref } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import CredencialVista from './CredencialVista.vue';
import { tx } from '@/composables/useUiLang';

defineProps<{ endpoint: string; titulo?: string }>();
defineEmits<{ cerrar: [] }>();
const nombre = ref('');
</script>

<template>
  <FfDialogo :titulo="titulo || tx('Credencial', 'Badge')" :subtitulo="nombre" ancho="md" @cerrar="$emit('cerrar')">
    <CredencialVista :endpoint="endpoint" @cargada="(d) => (nombre = d?.nombre || '')">
      <template v-if="$slots.extra" #extra><slot name="extra" /></template>
    </CredencialVista>
  </FfDialogo>
</template>
