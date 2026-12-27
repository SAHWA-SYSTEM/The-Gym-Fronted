<script setup lang="ts">
/** Aviso bloqueante cuando la app instalada es más vieja que la versión mínima (src/native/versionMinima.ts). */
import { onMounted, ref } from 'vue';
import { revisarVersionMinima, type ActualizacionRequerida } from './versionMinima';
import { tx } from '@/composables/useUiLang';

const aviso = ref<ActualizacionRequerida | null>(null);
onMounted(async () => { aviso.value = await revisarVersionMinima(); });
const abrirTienda = () => { if (aviso.value?.tienda) window.open(aviso.value.tienda, '_system'); };
</script>

<template>
  <div v-if="aviso" class="act" role="alertdialog" aria-modal="true" aria-labelledby="act-titulo">
    <div class="act__caja">
      <h2 id="act-titulo">{{ tx('Actualiza SAHWA', 'Update SAHWA') }}</h2>
      <p>{{ aviso.mensaje || tx('Hay una versión nueva con mejoras importantes. Actualiza para continuar.', 'A new version with important improvements is available. Update to continue.') }}</p>
      <button v-if="aviso.tienda" type="button" @click="abrirTienda">{{ tx('Ir a la tienda', 'Open store') }}</button>
    </div>
  </div>
</template>

<style scoped>
.act { position: fixed; inset: 0; z-index: var(--ff-z-toast); display: grid; place-items: center; padding: 24px; background: color-mix(in srgb, var(--ff-bg, #000) 80%, transparent); }
.act__caja { max-width: 360px; padding: 24px; border-radius: 18px; background: var(--ff-surface, #111); color: var(--ff-text, #fff); border: 1px solid var(--ff-border, transparent); text-align: center; display: grid; gap: 12px; }
.act__caja h2 { margin: 0; font-size: 1.15rem; }
.act__caja p { margin: 0; font-size: 0.9rem; color: var(--ff-text-2, currentColor); }
.act__caja button { min-height: 44px; border: 0; border-radius: 12px; background: var(--color-botones, var(--ff-primary)); color: var(--ff-on-primary, #fff); font: inherit; font-weight: 700; cursor: pointer; }
</style>
