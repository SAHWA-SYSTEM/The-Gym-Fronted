<script setup lang="ts">
/**
 * Imagen de un producto del punto de venta (personal y socios). Si no hay imagen o no carga, muestra un
 * respaldo visual según la categoría (ícono y tono) para que el catálogo nunca se vea con huecos.
 */
import { computed, ref, watch } from 'vue';

const props = withDefaults(defineProps<{ url?: string | null; nombre: string; categoria?: string | null; redondo?: boolean }>(),
  { url: null, categoria: null, redondo: false });

const fallo = ref(false);
watch(() => props.url, () => { fallo.value = false; });

type Grupo = 'hidratacion' | 'energia' | 'snacks' | 'accesorios' | 'suplementos' | 'otro';
const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function clasificar(c: string): Grupo {
  if (/energ|cafe|pre.?entreno|caffeine/.test(c)) return 'energia';
  if (/hidrat|agua|bebida|electrolit|isoton|water|drink/.test(c)) return 'hidratacion';
  if (/snack|barra|galleta|\bbar\b|botana|cookie/.test(c)) return 'snacks';
  if (/protein|whey|suplement|creatin|aminoac|bcaa|supplement/.test(c)) return 'suplementos';
  if (/acceso|toalla|guante|playera|ropa|termo|shaker|candado|towel|glove|shirt/.test(c)) return 'accesorios';
  return 'otro';
}
// La categoría manda; el nombre solo decide cuando la categoría no dice nada.
const grupo = computed<Grupo>(() => {
  const porCategoria = clasificar(norm(props.categoria || ''));
  return porCategoria !== 'otro' ? porCategoria : clasificar(norm(props.nombre));
});
const ICONOS: Record<Grupo, string> = {
  hidratacion: 'M12 3c3 4 6 7.2 6 10.5A6 6 0 0 1 6 13.5C6 10.2 9 7 12 3z',
  energia: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z',
  snacks: 'M4 9h16v6H4zM7 9V7M12 9V7M17 9V7M7 15v2M12 15v2M17 15v2',
  accesorios: 'M6 4h12l-1 16H7L6 4zM9 4v3a3 3 0 0 0 6 0V4',
  suplementos: 'M8 3h8v3H8zM7 6h10l-1 15H8L7 6zM9.5 12h5M12 9.5v5',
  otro: 'M3 8l9-5 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8',
};
const verImagen = computed(() => !!props.url && !fallo.value);
</script>

<template>
  <span class="ff-prod-img" :class="[`g-${grupo}`, { redondo }]">
    <img v-if="verImagen" :src="url!" :alt="nombre" loading="lazy" decoding="async" @error="fallo = true" />
    <span v-else class="ff-prod-img__ph" role="img" :aria-label="nombre">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONOS[grupo]" /></svg>
    </span>
  </span>
</template>

<style scoped>
.ff-prod-img {
  --tono: var(--ff-tono-neutro, var(--ff-accent));
  position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: inherit;
  background: radial-gradient(circle at 30% 25%, color-mix(in srgb, var(--tono) 30%, transparent), color-mix(in srgb, var(--tono) 8%, transparent) 70%);
}
.ff-prod-img.redondo { border-radius: 50%; }
.g-hidratacion { --tono: var(--ff-accent); }
.g-energia { --tono: var(--ff-warning); }
.g-snacks { --tono: var(--ff-tono-naranja); }
.g-accesorios { --tono: var(--ff-tono-rosa); }
.g-suplementos { --tono: var(--ff-success); }
.ff-prod-img img { display: block; width: 100%; height: 100%; object-fit: cover; }
.ff-prod-img__ph { display: grid; place-items: center; width: 100%; height: 100%; color: color-mix(in srgb, var(--tono) 80%, #fff); }
.ff-prod-img__ph svg { width: 42%; height: 42%; max-width: 46px; max-height: 46px; min-width: 16px; min-height: 16px; }
</style>
