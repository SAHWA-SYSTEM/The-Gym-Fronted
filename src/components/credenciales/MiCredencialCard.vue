<script setup lang="ts">
import { BIOMETRIA } from '@/config/funciones';
/**
 * Credencial propia mostrada completa en el perfil, con su QR, descarga e impresión
 * (dueño: /api/gym/mi-credencial · personal: /api/personal/mi-credencial · coach: /api/coach/mi-credencial ·
 * socio: /api/member/credencial). Al socio también le ofrece registrar o eliminar su rostro.
 */
import { defineAsyncComponent, ref } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import CredencialVista from './CredencialVista.vue';
import { tx } from '@/composables/useUiLang';

const RostroDialogo = defineAsyncComponent(() => import('@/components/biometria/RostroDialogo.vue'));

withDefaults(defineProps<{ endpoint: string; endpointRostro?: string; descripcion?: string }>(), { endpointRostro: '', descripcion: '' });
const verRostro = ref(false);
</script>

<template>
  <section class="mi-cred" :aria-label="tx('Mi credencial', 'My badge')">
    <header class="mi-cred__cabecera">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2" /><circle cx="8" cy="12" r="2.2" /><path d="M13 10h5M13 14h3" /></svg>
      <div>
        <h3>{{ tx('Mi credencial', 'My badge') }}</h3>
        <p>{{ descripcion || tx('Tu tarjeta con foto y QR de acceso. Descárgala o imprímela.', 'Your card with photo and access QR. Download or print it.') }}</p>
      </div>
    </header>
    <CredencialVista :endpoint="endpoint" :nota="false">
      <template v-if="BIOMETRIA && endpointRostro" #extra>
        <FfButton variante="fantasma" tamano="sm" @click="verRostro = true">{{ tx('Rostro', 'Face') }}</FfButton>
      </template>
    </CredencialVista>
    <RostroDialogo v-if="verRostro && endpointRostro" :endpoint="endpointRostro" quien="socio" @cerrar="verRostro = false" />
  </section>
</template>

<style scoped>
.mi-cred { display: flex; flex-direction: column; gap: 14px; padding: 18px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); color: var(--ui-text); }
.mi-cred__cabecera { display: flex; gap: 12px; }
.mi-cred__cabecera svg { box-sizing: border-box; width: 40px; height: 40px; flex: none; padding: 9px; border-radius: 12px; background: color-mix(in srgb, var(--ui-accent) 14%, transparent); fill: none; stroke: var(--ui-accent); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.mi-cred__cabecera h3 { margin: 0; color: var(--ui-title); font-size: 1.25rem; font-weight: 700; }
.mi-cred__cabecera p { margin: 4px 0 0; color: var(--ui-muted); font-size: .88rem; line-height: 1.5; }
</style>
