<script setup lang="ts">
/**
 * La cuenta del gimnasio está vencida, en pausa o bloqueada: se dice qué pasa en lugar de dejar pantallas con errores.
 * Se abre cuando el servidor contesta 423 (utils/sesionCaducada avisa) y él mismo da el estado y el motivo.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import FfButton from '@/components/ui/FfButton.vue';
import LangSwitch from '@/components/ui/LangSwitch.vue';
import { tx } from '@/composables/useUiLang';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken, logoutGymSession } from '@/utils/gymSession';
import { EVENTO_CUENTA_INACTIVA } from '@/utils/sesionCaducada';

interface Cuenta { activo: boolean; estado: string; gimnasio: string; vigente_hasta: string | null; motivo: string; detalle: string }
const router = useRouter();
const cuenta = ref<Cuenta | null>(null), ocupado = ref(false), aviso = ref('');
let revisando = false;

async function revisar(a_mano = false) {
  if (revisando || (cuenta.value && !a_mano)) return;
  revisando = true; ocupado.value = a_mano; aviso.value = '';
  try {
    const d = await apiFetch<{ cuenta: Cuenta }>('/api/auth/estado-cuenta', { token: getGymToken() });
    if (!d.cuenta.activo) { cuenta.value = d.cuenta; if (a_mano) aviso.value = tx('Todavía no está activa.', 'It is not active yet.'); }
    // Recarga completa: las pantallas de atrás se quedaron sin datos.
    else if (cuenta.value) window.location.reload();
  } catch { if (a_mano) aviso.value = tx('No pudimos revisar. Intenta de nuevo.', 'We could not check. Try again.'); }
  finally { revisando = false; ocupado.value = false; }
}
const alAvisar = () => void revisar();
async function salir() {
  ocupado.value = true;
  try { await logoutGymSession(); cuenta.value = null; await router.replace({ name: 'login' }); } finally { ocupado.value = false; }
}
onMounted(() => window.addEventListener(EVENTO_CUENTA_INACTIVA, alAvisar));
onBeforeUnmount(() => window.removeEventListener(EVENTO_CUENTA_INACTIVA, alAvisar));
const titulo = (e: string) => ({
  Vencido: tx('Tu mensualidad venció', 'Your monthly fee expired'), Pausado: tx('Tu cuenta está en pausa', 'Your account is paused'), Suspendido: tx('Tu cuenta está bloqueada', 'Your account is blocked'), Pendiente: tx('Tu cuenta está por activarse', 'Your account is being activated'),
})[e] ?? tx('Esta cuenta está cerrada', 'This account is closed');
</script>

<template>
  <Teleport to="body">
    <div v-if="cuenta" class="ci" role="alertdialog" aria-modal="true" aria-labelledby="ci-t" aria-describedby="ci-d">
      <header><img src="@/assets/logo-sahwa.svg" alt="SAHWA" /><LangSwitch compact /></header>
      <main>
        <p class="ci-gym">{{ cuenta.gimnasio }}</p>
        <h1 id="ci-t">{{ titulo(cuenta.estado) }}</h1>
        <p id="ci-d">{{ cuenta.motivo }}</p>
        <p v-if="cuenta.detalle" class="ci-motivo"><b>{{ tx('Mensaje de SAHWA', 'Message from SAHWA') }}</b>{{ cuenta.detalle }}</p>
        <div><FfButton :cargando="ocupado" @click="revisar(true)">{{ tx('Revisar de nuevo', 'Check again') }}</FfButton><FfButton variante="secundario" :disabled="ocupado" @click="salir">{{ tx('Cerrar sesión', 'Sign out') }}</FfButton></div>
        <p v-if="aviso" role="status">{{ aviso }}</p>
      </main>
    </div>
  </Teleport>
</template>

<style scoped>
.ci { position: fixed; inset: 0; z-index: var(--ff-z-bloqueo); display: grid; grid-template-rows: auto 1fr; overflow-y: auto; padding: max(20px, env(safe-area-inset-top)) clamp(20px, 6vw, 72px) max(24px, env(safe-area-inset-bottom)); background: var(--ui-bg); color: var(--ui-text); }
.ci header { display: flex; align-items: center; justify-content: space-between; }
.ci header img { height: 34px; width: auto; }
.ci main { display: grid; align-content: center; justify-items: start; gap: 16px; width: 100%; max-width: 620px; margin-inline: auto; padding-block: 32px; }
.ci h1 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: clamp(2.1rem, 1.5rem + 3vw, 3.4rem); font-weight: 600; line-height: 1.08; text-wrap: balance; }
.ci p { margin: 0; font-size: 1.08rem; line-height: 1.5; overflow-wrap: anywhere; }
.ci .ci-gym { color: var(--ui-muted); font-weight: 600; }
.ci .ci-motivo { display: grid; gap: 4px; width: 100%; padding: 16px 18px; border-radius: 14px; background: var(--ui-surface); }
.ci-motivo b { color: var(--ui-title); }
.ci main div { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; }
</style>
