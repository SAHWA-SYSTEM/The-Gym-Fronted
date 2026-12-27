<template>
  <Teleport to="body">
    <div class="ns-stack" aria-live="polite">
      <TransitionGroup name="ns" tag="div" class="ns-list">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="ns-toast"
          :class="`ns-${toast.type}`"
          role="status"
          @mouseenter="pausar(toast.id)"
          @mouseleave="reanudar(toast.id)"
        >
          <div class="ns-icon">
            <!-- Success -->
            <svg v-if="toast.type === 'success'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            <!-- Warning -->
            <svg v-else-if="toast.type === 'warning'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
            <!-- Error -->
            <svg v-else-if="toast.type === 'error'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            <!-- Info -->
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
          </div>

          <div class="ns-body">
            <strong class="ns-title">{{ titleFor(toast.type) }}</strong>
            <p class="ns-message">{{ toast.message }}</p>
          </div>

          <button type="button" class="ns-close" :aria-label="$tx('Cerrar', 'Close')" @click="removeToast(toast.id)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>

          <!-- Barra visual de tiempo; el cierre real corre por setTimeout (nunca muere con data-motion="off"). -->
          <span
            class="ns-progress"
            :style="{ animationDuration: toast.duration + 'ms' }"
          ></span>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { textoSeguro } from '@/utils/erroresApi';
import { suscribirNotificaciones, type TipoNotificacionUi } from '@/utils/notificacionesBus';
import { uiLang } from '@/composables/useUiLang';
import { ref, onMounted, onUnmounted } from 'vue';

type ToastType = TipoNotificacionUi;

interface Toast {
  id: number;
  message: string;
  type: ToastType;
  duration: number;
}

interface TemporizadorToast {
  timer: number | null;
  restante: number;
  iniciadoEn: number;
}

const props = withDefaults(defineProps<{
  /** Si es true, escucha también el bus global emitirNotificacion(). */
  global?: boolean;
}>(), { global: false });

const MAX_VISIBLE = 3;

const toasts = ref<Toast[]>([]);
const temporizadores = new Map<number, TemporizadorToast>();
let uid = 0;
let desuscribirBus: (() => void) | null = null;

/* ---------- Idioma de los títulos ---------- */
const leerIdioma = (): string =>
  uiLang.value || localStorage.getItem('owner-idioma') || localStorage.getItem('ff-lang') || 'es';

const lang = ref(leerIdioma());

const TITLES_ES: Record<ToastType, string> = {
  success: 'Listo',
  warning: 'Atención',
  error: 'Error',
  info: 'Información',
};

const TITLES: Record<string, Record<ToastType, string>> = {
  es: TITLES_ES,
  en: { success: 'Done', warning: 'Heads up', error: 'Error', info: 'Info' },
  fr: { success: 'Terminé', warning: 'Attention', error: 'Erreur', info: 'Information' },
  pt: { success: 'Pronto', warning: 'Atenção', error: 'Erro', info: 'Informação' },
};

const titleFor = (type: ToastType): string => (TITLES[uiLang.value || lang.value] ?? TITLES_ES)[type];

const handleLangChange = (e: Event) => {
  const detail = (e as CustomEvent<{ idioma?: string }>).detail;
  if (detail?.idioma) lang.value = detail.idioma;
};

/* ---------- Temporizadores seguros (independientes de CSS animations) ---------- */
const limpiarTemporizador = (id: number) => {
  const t = temporizadores.get(id);
  if (t?.timer !== null && t?.timer !== undefined) window.clearTimeout(t.timer);
  temporizadores.delete(id);
};

const programarCierre = (id: number, ms: number) => {
  limpiarTemporizador(id);
  const dur = Math.max(800, ms);
  const timer = window.setTimeout(() => removeToast(id), dur);
  temporizadores.set(id, { timer, restante: dur, iniciadoEn: Date.now() });
};

const pausar = (id: number) => {
  const t = temporizadores.get(id);
  if (!t || t.timer === null) return;
  window.clearTimeout(t.timer);
  t.timer = null;
  t.restante = Math.max(400, t.restante - (Date.now() - t.iniciadoEn));
};

const reanudar = (id: number) => {
  const t = temporizadores.get(id);
  if (!t || t.timer !== null) return;
  t.iniciadoEn = Date.now();
  t.timer = window.setTimeout(() => removeToast(id), t.restante);
};

const removeToast = (id: number) => {
  limpiarTemporizador(id);
  toasts.value = toasts.value.filter((t) => t.id !== id);
};

// notify(mensaje, tipo = 'success', duracionMs = 3500)
const notify = (crudo: string, type: ToastType = 'success', duration = 3500) => {
  // Último filtro antes de pintar: nunca se muestran trazas, SQL ni errores de JavaScript.
  const message = type === 'error' || type === 'warning' ? textoSeguro(crudo) : String(crudo ?? '');
  const dur = Math.max(1200, Number(duration) || 3500);
  // Si el mismo mensaje ya está visible lo reiniciamos en vez de duplicarlo
  for (const prev of toasts.value) {
    if (prev.message === message) limpiarTemporizador(prev.id);
  }
  toasts.value = toasts.value.filter((t) => t.message !== message);
  const id = ++uid;
  toasts.value.push({ id, message, type, duration: dur });
  programarCierre(id, dur);

  while (toasts.value.length > MAX_VISIBLE) {
    const saliente = toasts.value.shift();
    if (saliente) limpiarTemporizador(saliente.id);
  }
};

onMounted(() => {
  window.addEventListener('idioma-changed', handleLangChange);
  if (props.global) {
    desuscribirBus = suscribirNotificaciones((ev) => notify(ev.mensaje, ev.tipo, ev.duracion));
  }
});
onUnmounted(() => {
  window.removeEventListener('idioma-changed', handleLangChange);
  desuscribirBus?.();
  desuscribirBus = null;
  for (const id of Array.from(temporizadores.keys())) limpiarTemporizador(id);
});

defineExpose({ notify });
</script>

<style scoped>

/* Clases propias (ns-*): así no les afectan los :deep(.toast-container) de otras pantallas */
.ns-stack {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 100000; /* por encima de los modales */
  width: min(380px, calc(100vw - 32px));
  pointer-events: none;
}

.ns-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ns-toast {
  --ns-color: var(--color-highlight, #d4d4d4);

  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  overflow: hidden;
  padding: 14px 12px 16px 14px;
  pointer-events: auto;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-left: 3px solid var(--ns-color);
  border-radius: 14px;
  background: var(--bg-cards, #161616);
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.5);
  font-family: var(--ff-font-body);
}

/* Tinte suave del color del tipo */
.ns-toast::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, color-mix(in srgb, var(--ns-color) 13%, transparent), transparent 65%);
  pointer-events: none;
}

.ns-success { --ns-color: color-mix(in srgb, var(--ui-success) 75%, #000); }
.ns-warning { --ns-color: color-mix(in srgb, var(--ff-tono-naranja) 80%, #000); }
.ns-error   { --ns-color: color-mix(in srgb, var(--ui-danger) 85%, #000); }
.ns-info    { --ns-color: var(--color-highlight, #d4d4d4); }

.ns-icon {
  position: relative;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ns-color) 18%, transparent);
  color: var(--ns-color);
}
.ns-icon svg { width: 17px; height: 17px; }

.ns-body { position: relative; flex: 1; min-width: 0; padding-top: 1px; }

.ns-title {
  display: block;
  margin-bottom: 2px;
  color: var(--color-titulos, #fff);
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.1px;
}

.ns-message {
  margin: 0;
  color: var(--color-texto-general, #cbd5e1);
  font-size: 0.8rem;
  line-height: 1.45;
  opacity: 0.9;
  overflow-wrap: anywhere;
}

.ns-close {
  position: relative;
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(255, 255, 255, 0.45);
  transition: background 0.2s, color 0.2s;
}
.ns-close:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
.ns-close svg { width: 14px; height: 14px; }

/* Barra de tiempo */
.ns-progress {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 3px;
  background: var(--ns-color);
  opacity: 0.75;
  transform-origin: left center;
  animation-name: ns-countdown;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}
.ns-toast:hover .ns-progress { animation-play-state: paused; }

@keyframes ns-countdown {
  from { transform: scaleX(1); }
  to   { transform: scaleX(0); }
}

/* Entrada / salida / reordenamiento */
.ns-enter-active { transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease; }
.ns-leave-active { transition: transform 0.25s ease, opacity 0.2s ease; position: absolute; left: 0; right: 0; }
.ns-enter-from   { opacity: 0; transform: translateX(32px) scale(0.97); }
.ns-leave-to     { opacity: 0; transform: translateX(32px); }
.ns-move         { transition: transform 0.3s ease; }

/* Móvil: aviso a lo ancho, arriba */
@media (max-width: 600px) {
  .ns-stack { top: 12px; right: 16px; left: 16px; width: auto; }
  .ns-enter-from,
  .ns-leave-to { transform: translateY(-20px); }
}

@media (prefers-reduced-motion: reduce) {
  .ns-enter-active,
  .ns-leave-active,
  .ns-move { transition: opacity 0.15s ease; }
  .ns-enter-from,
  .ns-leave-to { transform: none; }
}
</style>
