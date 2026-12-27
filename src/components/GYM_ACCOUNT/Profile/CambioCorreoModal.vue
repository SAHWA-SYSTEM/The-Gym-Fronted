<script setup lang="ts">
/** Confirmación al cambiar el correo de acceso: exige nueva contraseña (se cerrará la sesión al guardar). */
import PasswordRules from '@/components/ui/PasswordRules.vue';
import { useAccountProfileTexto } from '@/composables/gym/profile/useAccountProfileTexto';
import type { PerfilForm } from '@/composables/gym/profile/formPerfil';

const props = defineProps<{ form: PerfilForm; lang: string; saving: boolean }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'confirm'): void }>();
const { t, txt } = useAccountProfileTexto(() => props.lang);
</script>

<template>
<div class="modal-container modal-small animate-modal" role="dialog" aria-modal="true" :aria-label="t('credentialsUpdateModalTitle')">
  <div class="modal-header">
    <h3>{{ t('credentialsUpdateModalTitle') }}</h3>
    <button type="button" class="close-btn" @click="emit('close')">×</button>
  </div>

  <div class="modal-body text-center">
    <div class="warning-icon-wrapper info">
      <svg viewBox="0 0 24 24" fill="none" stroke="#d4d4d4" stroke-width="2">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      </svg>
    </div>

    <p class="modal-text">{{ t('emailChangeWarningText') }}</p>

    <div class="input-group text-left">
      <label>{{ t('newAccessPasswordLabel') }}</label>
      <input
        v-model="form.password"
        type="password"
        autocomplete="new-password"
        :placeholder="t('enterNewPasswordPlaceholder')"
        required
      />
      <PasswordRules :password="form.password" :confirm="form.confirmPassword" :lang="lang" />
    </div>

    <div class="input-group text-left modal-field-gap">
      <label>{{ t('confirmPasswordLabel') }}</label>
      <input
        v-model="form.confirmPassword"
        type="password"
        :placeholder="t('confirmNewPasswordPlaceholder')"
        required
      />
    </div>

    <div class="input-group text-left modal-field-gap">
      <label for="passwordActualModal">{{ txt('Contraseña actual', 'Current password') }}</label>
      <input
        id="passwordActualModal"
        v-model="form.passwordActual"
        type="password"
        autocomplete="current-password"
        maxlength="128"
        :placeholder="txt('La que usas para entrar', 'The one you sign in with')"
        required
      />
    </div>

    <div class="modal-actions">
      <button type="button" class="btn-secondary-modal" @click="emit('close')">
        {{ t('cancelBtn') }}
      </button>
      <button type="button" class="btn-primary-modal" :disabled="saving" @click="emit('confirm')">
        {{ saving ? txt('Guardando...', 'Saving...') : t('confirmChangeBtn') }}
      </button>
    </div>
  </div>
</div>
</template>

<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-modal.css"></style>

<style scoped>
.input-group label,
.field-heading label,
.address-search label {
  color: var(--text);
  font-size: 0.7812rem;
  font-weight: 600;
  line-height: 1.2;
}
.input-group > input,
.input-group > textarea,
.plain-input {
  width: 100%;
  min-width: 0;
  color: var(--text);
  background: var(--field);
  border: 1px solid var(--line-strong);
  border-radius: 11px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.input-group > input,
.plain-input { height: 46px; padding: 0 14px; font-size: 0.875rem; }
.input-group > input:hover,
.input-group > textarea:hover,
.plain-input:hover { border-color: rgba(255, 255, 255, 0.25); }
.input-group > input:focus,
.input-group > textarea:focus,
.plain-input:focus {
  background: var(--field);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.input-group > input::placeholder,
.input-group > textarea::placeholder,
.plain-input::placeholder { color: var(--muted2); }
.warning-icon-wrapper svg { width: 28px; height: 28px; }
@media (max-width: 650px) {
.modal-body { padding: 16px; }
.modal-actions { flex-direction: column-reverse; }
.modal-actions button { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after {
    scroll-behavior: auto !important;
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
