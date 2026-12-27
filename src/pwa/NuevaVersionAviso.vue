<template>
  <Teleport to="body">
    <transition name="ff-version">
      <div v-if="visible" class="ff-version-aviso" role="status" aria-live="polite">
        <svg class="ff-version-icono" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M20 12a8 8 0 1 1-2.6-5.9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
          <path d="M20 4v4.5h-4.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <div class="ff-version-texto">
          <strong>{{ $tx('Nueva versión disponible', 'New version available') }}</strong>
          <span>{{ $tx('Guarda lo que estés capturando y actualiza. Se aplicará sola al cambiar de pantalla.', 'Save what you are entering and update. It will apply when you change screens.') }}</span>
        </div>
        <div class="ff-version-acciones">
          <button type="button" class="ff-version-btn ff-version-btn--sec" @click="avisoPospuesto = true">
            {{ $tx('Más tarde', 'Later') }}
          </button>
          <button type="button" class="ff-version-btn" @click="aplicarNuevaVersion()">
            {{ $tx('Actualizar', 'Update') }}
          </button>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { aplicarNuevaVersion, avisoPospuesto, versionPendiente } from './nuevaVersion'

const visible = computed(() => Boolean(versionPendiente.value) && !avisoPospuesto.value)
</script>

<style scoped>
.ff-version-aviso {
  position: fixed;
  left: 50%;
  bottom: calc(var(--ff-bottom-clear, 0px) + 16px);
  z-index: var(--ff-z-toast, 6000);
  transform: translateX(-50%);
  width: min(560px, calc(100vw - 24px));
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--ff-border);
  border-radius: var(--ff-radius-md, 14px);
  background: var(--ff-surface-2);
  color: var(--ff-text);
  box-shadow: var(--ff-shadow-lg);
}
.ff-version-icono { flex: none; width: 22px; height: 22px; color: var(--color-botones, var(--ff-primary-hover)); }
.ff-version-texto { flex: 1; min-width: 0; display: grid; gap: 2px; font-size: var(--ff-text-sm, 0.875rem); line-height: 1.35; }
.ff-version-texto span { color: var(--ff-text-2); font-size: var(--ff-text-xs, 0.75rem); }
.ff-version-acciones { flex: none; display: flex; gap: 8px; }
.ff-version-btn {
  min-height: 38px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: var(--color-botones, var(--ff-primary));
  color: var(--ui-on-primary, var(--color-texto-botones, #0a0a0a));
  font: inherit;
  font-size: var(--ff-text-sm, 0.875rem);
  font-weight: 600;
  cursor: pointer;
}
.ff-version-btn--sec { background: transparent; color: var(--ff-text-2); border: 1px solid var(--ff-border); }
.ff-version-btn:focus-visible { outline: none; box-shadow: var(--ff-focus-ring); }
.ff-version-enter-active, .ff-version-leave-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.ff-version-enter-from, .ff-version-leave-to { opacity: 0; transform: translate(-50%, 12px); }

@media (max-width: 520px) {
  .ff-version-aviso { flex-wrap: wrap; }
  .ff-version-acciones { width: 100%; justify-content: flex-end; }
}
@media (prefers-reduced-motion: reduce) {
  .ff-version-enter-active, .ff-version-leave-active { transition: none; }
}
</style>
