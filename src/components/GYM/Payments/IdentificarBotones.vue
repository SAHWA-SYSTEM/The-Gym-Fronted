<script setup lang="ts">
import { BIOMETRIA } from '@/config/funciones';
/** Botones QR / Rostro / Lector para encontrar al socio sin escribir. Los usan el listado de Pagos y el cobro. */
import { defineAsyncComponent, ref } from 'vue';
import { tx } from '@/composables/useUiLang';

const IdentificarSocioDialogo = defineAsyncComponent(() => import('./IdentificarSocioDialogo.vue'));

defineProps<{ sedeId: number | null }>();
const emit = defineEmits<{ identificado: [idInscripto: number] }>();

const modo = ref<'' | 'qr' | 'rostro' | 'lector'>('');
const alIdentificar = (id: number) => {
  modo.value = '';
  emit('identificado', id);
};
</script>

<template>
  <div class="idb" role="group" :aria-label="tx('Identificar socio', 'Identify member')">
    <button type="button" :aria-label="tx('Escanear QR', 'Scan QR')" :data-tip="tx('Escanear QR', 'Scan QR')" @click="modo = 'qr'">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 13v3" /></svg>
      <span>QR</span>
    </button>
    <button v-if="BIOMETRIA" type="button" :aria-label="tx('Identificar por rostro', 'Identify by face')" :data-tip="tx('Identificar por rostro', 'Identify by face')" @click="modo = 'rostro'">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><circle cx="12" cy="10" r="3" /><path d="M7.5 17a5 5 0 0 1 9 0" /></svg>
      <span>{{ tx('Rostro', 'Face') }}</span>
    </button>
    <button type="button" :aria-label="BIOMETRIA ? tx('Lector o huella', 'Reader or fingerprint') : tx('Lector de códigos', 'Code reader')" :data-tip="BIOMETRIA ? tx('Lector o huella', 'Reader or fingerprint') : tx('Lector de códigos', 'Code reader')" @click="modo = 'lector'">
      <svg v-if="!BIOMETRIA" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6v12M8 6v12M11 6v12M15 6v12M17.5 6v12M20 6v12" /></svg>
      <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5" /></svg>
      <span>{{ tx('Lector', 'Reader') }}</span>
    </button>
    <IdentificarSocioDialogo v-if="modo" :sede-id="sedeId" :modo="modo" @identificado="alIdentificar" @cerrar="modo = ''" />
  </div>
</template>

<style scoped>
.idb { display: flex; gap: 4px; flex: none; }
.idb button { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 0 13px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-input); color: var(--ui-text); font-size: 0.8rem; font-weight: 600; cursor: pointer; transition: border-color var(--ui-dur) var(--ui-ease), background-color var(--ui-dur) var(--ui-ease); }
.idb button:hover { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 10%, var(--ui-input)); }
.idb button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.idb svg { width: 18px; height: 18px; flex: none; fill: none; stroke: var(--ui-accent); stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
/* Etiqueta propia bajo el botón, alineada a su borde derecho para no salirse de la pantalla (puntero fino o teclado). */
.idb button::after { content: attr(data-tip); position: absolute; top: calc(100% + 8px); right: 0; z-index: 60; padding: 6px 10px; border: 1px solid var(--ui-border-strong); border-radius: 8px; background: var(--ui-surface); color: var(--ui-text); font-size: 0.74rem; font-weight: 600; white-space: nowrap; box-shadow: var(--ui-shadow); opacity: 0; transform: translateY(-3px); pointer-events: none; transition: opacity 0.14s ease, transform 0.14s ease; }
@media (hover: hover) and (pointer: fine) {
  .idb button:hover::after { opacity: 1; transform: none; transition-delay: 0.25s; }
}
.idb button:focus-visible::after { opacity: 1; transform: none; }
@media (max-width: 640px) {
  .idb { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .idb button { padding: 0 8px; }
}
</style>
