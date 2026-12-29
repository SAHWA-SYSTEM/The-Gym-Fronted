<script setup lang="ts">
// Marco del panel de administración de SAHWA. El acceso real lo decide el servidor en cada petición;
// aquí solo se evita mostrar una pantalla vacía a quien no es administración.
import { onMounted, ref } from 'vue';
import { RouterView, useRouter } from 'vue-router';
import FfButton from '@/components/ui/FfButton.vue';
import LangSwitch from '@/components/ui/LangSwitch.vue';
import { tx } from '@/composables/useUiLang';
import { getGymToken, logoutGymSession } from '@/utils/gymSession';
import { invalidarCompartido } from '@/utils/peticionCompartida';
import '@/components/GYM/Dashboard/dashboard.css';

const router = useRouter();
const saliendo = ref(false);
onMounted(() => {
  if (!getGymToken() || sessionStorage.getItem('user_role')?.trim() !== 'Admin') void router.replace({ name: 'login' });
});
async function salir() {
  if (saliendo.value) return;
  saliendo.value = true;
  try { invalidarCompartido(); await logoutGymSession(); await router.replace({ name: 'login' }); } finally { saliendo.value = false; }
}
</script>

<template>
  <div class="adm db">
    <header class="adm-cab">
      <img src="@/assets/logo-sahwa.svg" alt="" /><b>SAHWA</b>
      <span>{{ tx('Administración', 'Administration') }}</span>
      <div><LangSwitch compact /><FfButton variante="secundario" class="adm-salir" tamano="sm" :cargando="saliendo" @click="salir">{{ tx('Salir', 'Sign out') }}</FfButton></div>
    </header>
    <main class="db-main"><RouterView /></main>
  </div>
</template>

<style scoped>
.adm { min-height: 100dvh; background: var(--ui-bg); }
.adm-cab { position: sticky; top: 0; z-index: var(--ff-z-sticky); display: flex; align-items: center; gap: 14px; padding: calc(10px + env(safe-area-inset-top)) max(clamp(12px, 2.5vw, 32px), env(safe-area-inset-right)) 10px max(clamp(12px, 2.5vw, 32px), env(safe-area-inset-left)); border-bottom: 1px solid var(--db-line); background: var(--ui-bg); }
.adm-cab img { height: 30px; width: auto; }
.adm-cab b { margin-left: -6px; color: var(--db-title); font-family: var(--ff-font-heading); font-size: 1.35rem; font-weight: 600; letter-spacing: 0.02em; }
.adm-cab span { color: var(--db-muted); font-size: 0.95rem; }
.adm-cab div { display: flex; align-items: center; gap: 10px; margin-left: auto; }
.adm-salir { min-height: 40px; padding-inline: 16px; }
@media (max-width: 480px) { .adm-cab { gap: 10px; } .adm-cab img { height: 26px; } .adm-cab span { display: none; } }
</style>
