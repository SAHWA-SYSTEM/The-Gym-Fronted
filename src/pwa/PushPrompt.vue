<script setup lang="ts">
import { esPushNativo, permisoNativo } from '@/native/pushNativo';
import { onMounted, onUnmounted, ref } from 'vue';
import { useWebPush, pushOptedOut } from '@/composables/useWebPush';
import { tx, uiLang } from '@/composables/useUiLang';
import { getActiveSedeId, getGymToken } from '@/utils/gymSession';
import { coachSesion } from '@/components/GYM_COACH/coachApi';
import { tokenMiembro } from '@/components/Member/memberSesion.js';

/**
 * Web Push al entrar a la app (montado en el shell del gimnasio y en el layout del miembro):
 * - Permiso ya concedido: amarra el dispositivo al usuario/rol actual sin preguntar.
 * - Permiso sin decidir: aviso discreto "Activar notificaciones" (se puede cerrar y se recuerda).
 * - Bloqueado, sin soporte (p. ej. Safari fuera de la app instalada) o apagado por el usuario: nada.
 */
const props = defineProps<{ scope: 'gym' | 'member'; coach?: boolean }>();

const DISMISS_KEY = `ff-push-prompt-dismissed-${props.scope}`;
const SHOW_DELAY_MS = 3500;
/** El entrenador elige su sede con otro aviso (elegirSedeCoach), también la primera vez que carga su resumen. */
const EVENTO_SEDE = props.coach ? 'sahwa:asistente-sede' : 'sahwa:branch-changed';

const push = useWebPush({
  scope: props.scope,
  getToken: () => (props.scope === 'gym' ? getGymToken() : tokenMiembro()),
  coach: props.coach,
  getSedeId: props.coach ? () => coachSesion.sedeId : props.scope === 'gym' ? getActiveSedeId : undefined,
  getLang: () => uiLang.value,
});

const visible = ref(false);
const error = ref('');
let showTimer: number | undefined;

/** Permiso actual: el del teléfono en la app nativa (no hay `Notification` en su WebView) o el del navegador. */
async function permisoActual(): Promise<NotificationPermission> {
  if (esPushNativo()) return permisoNativo();
  return Notification.permission;
}

function dismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function close() {
  visible.value = false;
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // sin almacenamiento: solo se oculta en esta visita
  }
}

async function activate() {
  error.value = '';
  const ok = await push.setEnabled(true);
  if (ok) {
    visible.value = false;
  } else if ((await permisoActual()) === 'denied') {
    close();
  } else {
    error.value = push.statusMessage.value;
  }
}

function sync() {
  void push.syncIfGranted().catch(() => false);
}

/** El SW avisa que el navegador renovó la suscripción push: se vuelve a registrar con este usuario. */
function onMensajeSw(e: MessageEvent) {
  if ((e.data as { kind?: string } | null)?.kind === 'sahwa:push-resuscribir') sync();
}

onMounted(async () => {
  if (!push.supported) return;
  const permiso = await permisoActual();
  if (permiso === 'granted') {
    sync();
  } else if (permiso === 'default' && !dismissed() && !pushOptedOut()) {
    showTimer = window.setTimeout(async () => {
      if ((await permisoActual()) === 'default') visible.value = true;
    }, SHOW_DELAY_MS);
  }
  // Staff: la suscripción va ligada a la sucursal; al cambiarla se reasigna el dispositivo.
  if (props.scope === 'gym') window.addEventListener(EVENTO_SEDE, sync);
  if (!esPushNativo() && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', onMensajeSw);
});

onUnmounted(() => {
  if (showTimer !== undefined) window.clearTimeout(showTimer);
  window.removeEventListener(EVENTO_SEDE, sync);
  if ('serviceWorker' in navigator) navigator.serviceWorker.removeEventListener('message', onMensajeSw);
});
</script>

<template>
  <Transition name="ff-push-prompt">
    <div v-if="visible" class="ff-push-prompt" role="dialog" :aria-label="tx('Activar notificaciones', 'Turn on notifications')">
      <span class="ff-push-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M6 9.5a6 6 0 1 1 12 0c0 3.6 1.2 5.6 2 6.5H4c.8-.9 2-2.9 2-6.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
          <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
        </svg>
      </span>
      <div class="ff-push-copy">
        <strong>{{ tx('Activa las notificaciones', 'Turn on notifications') }}</strong>
        <span v-if="!error">{{
          scope === 'member'
            ? tx('Entérate al momento de nuevos eventos y avisos de tu gimnasio.', 'Hear right away about new events and notices from your gym.')
            : coach
              ? tx('Entérate de las reservas de tus clases y de lo que tienes pendiente.', 'Hear about bookings in your classes and what you have pending.')
              : tx('Recibe en este dispositivo los avisos de tu sucursal.', 'Get your branch notices on this device.')
        }}</span>
        <span v-else class="ff-push-error">{{ error }}</span>
        <button type="button" class="ff-push-btn" :disabled="push.busy.value" @click="activate">
          {{ push.busy.value ? tx('Activando…', 'Turning on…') : tx('Activar notificaciones', 'Turn on notifications') }}
        </button>
      </div>
      <button type="button" class="ff-push-close" :aria-label="tx('Ahora no', 'Not now')" @click="close">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.ff-push-prompt {
  /* Colores del tema del gimnasio (con respaldo a los tokens --ff-*): antes era morado fijo en todas las marcas. */
  --pp-accent: var(--color-botones, var(--ff-accent, currentColor));
  --pp-accent-text: var(--color-texto-botones, #0a0a0a);
  --pp-card: var(--bg-cards, var(--ff-surface, #15151f));
  --pp-text: var(--color-texto-general, #f5f5f5);
  position: fixed;
  right: 16px;
  /* --ff-barra-guardar-h: altura de una barra "Guardar cambios" fija al pie (useBarraGuardarFlotante). */
  bottom: calc(16px + env(safe-area-inset-bottom) + var(--ff-barra-guardar-h, 0px));
  z-index: var(--ff-z-float, 2400);
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: min(360px, calc(100vw - 32px));
  padding: 14px 10px 14px 14px;
  border: 1px solid color-mix(in srgb, var(--pp-accent) 30%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--pp-card) 96%, transparent);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
  color: var(--pp-text);
  font-family: 'Inter', system-ui, sans-serif;
  backdrop-filter: blur(10px);
}
/* La barra de navegación inferior existe por debajo de 900 px (no 768): entre 769 y 899 la tarjeta quedaba
   debajo de la barra con su botón tapado. --ff-bottom-clear ya incluye la barra y su botón central. */
@media (max-width: 899px) {
  .ff-push-prompt { bottom: calc(var(--ff-bottom-clear, 0px) + 60px + var(--ff-barra-guardar-h, 0px)); }
}
@media (max-width: 768px) {
  .ff-push-prompt { right: 12px; left: 12px; width: auto; }
}
.ff-push-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--pp-accent) 16%, transparent);
  color: var(--pp-accent);
}
.ff-push-icon svg { width: 20px; height: 20px; }
.ff-push-copy { flex: 1; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ff-push-copy strong { font-size: 0.92rem; }
.ff-push-copy span { color: color-mix(in srgb, var(--pp-text) 72%, transparent); font-size: 0.82rem; line-height: 1.4; }
.ff-push-copy .ff-push-error { color: var(--ff-danger, #fca5a5); }
.ff-push-btn {
  align-self: flex-start;
  margin-top: 6px;
  padding: 7px 14px;
  border: 0;
  border-radius: 999px;
  background: var(--pp-accent);
  color: var(--pp-accent-text);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}
.ff-push-btn:hover:not(:disabled) { filter: brightness(1.08); }
.ff-push-btn:disabled { opacity: 0.7; cursor: progress; }
.ff-push-close {
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  opacity: 0.7;
  cursor: pointer;
}
.ff-push-close:hover { opacity: 1; background: rgba(255, 255, 255, 0.08); }
.ff-push-close svg { width: 16px; height: 16px; }
.ff-push-btn:focus-visible,
.ff-push-close:focus-visible { outline: 2px solid var(--pp-accent); outline-offset: 2px; }

.ff-push-prompt-enter-active,
.ff-push-prompt-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.ff-push-prompt-enter-from,
.ff-push-prompt-leave-to { opacity: 0; transform: translateY(12px); }
@media (prefers-reduced-motion: reduce) {
  .ff-push-prompt-enter-active,
  .ff-push-prompt-leave-active { transition: none; }
}
</style>
