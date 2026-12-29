<script setup lang="ts">
/** Sello de un gimnasio: sus iniciales sobre un color propio, siempre el mismo, para reconocerlo de un vistazo. */
import { computed } from 'vue';
const props = defineProps<{ id: number; nombre: string }>();
const COLORES = ['coral', 'azul', 'sol', 'menta', 'rosa', 'lima'];
const letras = computed(() => {
  const p = props.nombre.trim().split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x));
  return ((p.length > 1 ? [...p[0]!][0]! + [...p[1]!][0]! : [...(p[0] ?? 'S')].slice(0, 2).join(''))).toUpperCase();
});
</script>

<template><span class="ad-marca" :style="{ '--c': `var(--ld-${COLORES[id % COLORES.length]})` }" aria-hidden="true">{{ letras }}</span></template>

<style scoped>
.ad-marca { display: grid; place-items: center; width: var(--lado, 52px); height: var(--lado, 52px); flex: none; border-radius: 28%; background: linear-gradient(145deg, color-mix(in srgb, var(--c) 82%, #fff), var(--c) 60%); color: var(--ld-tinta); font-family: var(--ff-font-heading); font-size: calc(var(--lado, 52px) * 0.4); font-weight: 600; line-height: 1; }
</style>
