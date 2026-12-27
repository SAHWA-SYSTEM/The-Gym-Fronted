<script setup lang="ts">
/** Qué hacer con el socio del que se habla: llamarle, escribirle, abrir su ficha o cobrarle. */
import { enlaceWhatsApp } from '@/utils/whatsapp';
import { computed } from 'vue';
import type { SocioAsistente } from '@/composables/useAsistente';
import { tx } from '@/composables/useUiLang';

const props = defineProps<{ socio: SocioAsistente; puedeIr: (ruta: string) => boolean }>();
const emit = defineEmits<{ ir: [ruta: string] }>();

const digitos = computed(() => (props.socio.telefono ?? '').replace(/\D/g, ''));
const whatsapp = computed(() => enlaceWhatsApp(props.socio.telefono));
</script>

<template>
  <div class="asc" role="group" :aria-label="socio.nombre">
    <a v-if="digitos" :href="`tel:${socio.telefono}`"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4.5 1.500v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.700a2 2 0 0 1 2-2.200Z" /></svg>{{ tx('Llamar', 'Call') }}</a>
    <a v-if="digitos" :href="whatsapp" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.3 19L4 20Z" /><path d="M9 9.500c.3 2.5 2.7 4.9 5.3 5.300l1.2-1.5-2-1.1-.9.800a5 5 0 0 1-1.7-1.700l.8-.9-1-2Z" /></svg>WhatsApp</a>
    <a v-else-if="socio.correo" :href="`mailto:${socio.correo}`"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>{{ tx('Correo', 'Email') }}</a>
    <button v-if="puedeIr(socio.ficha)" type="button" @click="emit('ir', socio.ficha)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" /></svg>{{ tx('Ver ficha', 'Profile') }}</button>
    <button v-if="socio.pago && puedeIr(socio.pago)" type="button" @click="emit('ir', socio.pago)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2.5" /><circle cx="12" cy="12" r="2.6" /></svg>{{ tx('Cobrar', 'Charge') }}</button>
  </div>
</template>

<style scoped>
.asc { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; width: 100%; }
.asc > * { display: grid; justify-items: center; align-content: center; gap: 5px; min-height: 62px; padding: 8px 4px; border: 0; border-radius: 16px; background: color-mix(in srgb, var(--ui-primary) 18%, var(--ui-surface-2)); color: var(--ui-title); font: 600 .78rem/1.2 var(--ff-font-body); text-align: center; text-decoration: none; cursor: pointer; }
.asc > :hover { background: color-mix(in srgb, var(--ui-primary) 30%, var(--ui-surface-2)); }
.asc > :focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.asc svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
</style>
