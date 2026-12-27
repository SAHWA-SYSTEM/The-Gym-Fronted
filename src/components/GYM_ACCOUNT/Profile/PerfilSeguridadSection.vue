<script setup lang="ts">
/** "Cuenta de acceso": correo y contraseña (edita el formulario del perfil; la validación en vivo viene del padre). */
import { ref } from 'vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import { useAccountProfileTexto } from '@/composables/gym/profile/useAccountProfileTexto';
import type { PerfilForm, CamposValidados } from '@/composables/gym/profile/formPerfil';

const props = defineProps<{ form: PerfilForm; lang: string; correoCambia: boolean; v: CamposValidados<'email' | 'password' | 'confirmPassword' | 'passwordActual'> }>();
const { t, tr, txt } = useAccountProfileTexto(() => props.lang);
const showPassword = ref(false);
</script>

<template>
<section id="gym-security" class="settings-card">
  <header class="card-header">
    <div class="card-header-icon security">
      <svg viewBox="0 0 24 24">
        <rect x="4" y="10" width="16" height="11" rx="2"/>
        <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
      </svg>
    </div>
    <div>
      <span class="card-eyebrow warn">{{ tr('securityEyebrow', 'SEGURIDAD') }}</span>
      <h2>{{ tr('sectionAccessAccount', 'Cuenta de acceso') }}</h2>
      <p>{{ tr('securityDescription', 'Administra el correo de acceso y cambia la contraseña de la cuenta.') }}</p>
    </div>
  </header>

  <div class="security-notice">
    <svg viewBox="0 0 24 24">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      <path d="m9 12 2 2 4-4"/>
    </svg>
    <div>
      <strong>{{ tr('securityNoticeTitle', 'Protege el acceso de tu gimnasio') }}</strong>
      <span>
        {{ tr('securityNoticeText', 'Si modificas el correo de acceso deberás confirmar una nueva contraseña.') }}
      </span>
    </div>
  </div>

  <div class="security-grid">
    <div class="input-group email-field">
      <label for="email">{{ t('labelEmailModifiable') }}</label>
      <div class="input-with-icon ff-field-box">
        <svg viewBox="0 0 24 24">
          <path d="M4 4h16v16H4z"/>
          <path d="m4 7 8 6 8-6"/>
        </svg>
        <input
          id="email"
          v-model="form.email"
          v-bind="v.bind('email')"
          type="email"
          inputmode="email"
          autocomplete="email"
          autocapitalize="off"
          spellcheck="false"
          required
          placeholder="correo@ejemplo.com"
        />
      </div>
      <small v-if="v.error('email')" class="lv-msg">{{ v.error('email') }}</small>
    </div>

    <div class="input-group">
      <label for="password">{{ t('labelNewPassword') }}</label>
      <div class="input-with-icon password-input ff-field-box">
        <svg viewBox="0 0 24 24">
          <rect x="4" y="10" width="16" height="11" rx="2"/>
          <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
        </svg>
        <input
          id="password"
          v-model="form.password"
          v-bind="v.bind('password')"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="new-password"
          :placeholder="t('passwordPlaceholder')"
        />
        <button
          type="button"
          class="toggle-password-btn"
          :title="showPassword ? txt('Ocultar', 'Hide') : txt('Mostrar', 'Show')"
          @click="showPassword = !showPassword"
        >
          <svg v-if="showPassword" viewBox="0 0 24 24">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
          <svg v-else viewBox="0 0 24 24">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
            <path d="M3 3l18 18"/>
          </svg>
        </button>
      </div>
      <small v-if="v.error('password')" class="lv-msg">{{ v.error('password') }}</small>
      <PasswordRules :password="form.password" :confirm="form.confirmPassword" :lang="lang" optional />
    </div>

    <div class="input-group confirm-password-field">
      <label for="confirmPassword">{{ t('labelConfirmPassword') }}</label>
      <div class="input-with-icon ff-field-box">
        <svg viewBox="0 0 24 24">
          <path d="m5 12 4 4L19 6"/>
        </svg>
        <input
          id="confirmPassword"
          v-model="form.confirmPassword"
          v-bind="v.bind('confirmPassword')"
          type="password"
          autocomplete="new-password"
          :placeholder="t('confirmPasswordPlaceholder')"
        />
      </div>
      <small v-if="v.error('confirmPassword')" class="lv-msg">{{ v.error('confirmPassword') }}</small>
    </div>

    <div v-if="form.password || correoCambia" class="input-group">
      <label for="passwordActual">{{ txt('Contraseña actual', 'Current password') }}</label>
      <div class="input-with-icon ff-field-box">
        <svg viewBox="0 0 24 24">
          <circle cx="8" cy="15" r="4"/>
          <path d="m11 12 9-9M16 7l3 3"/>
        </svg>
        <input
          id="passwordActual"
          v-model="form.passwordActual"
          v-bind="v.bind('passwordActual')"
          type="password"
          autocomplete="current-password"
          maxlength="128"
          :placeholder="txt('La que usas para entrar', 'The one you sign in with')"
        />
      </div>
      <small v-if="v.error('passwordActual')" class="lv-msg">{{ v.error('passwordActual') }}</small>
    </div>
  </div>
</section>
</template>

<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-form.css"></style>

<style scoped>
.card-header > div:last-child,
.card-header-main > div:last-child { min-width: 0; }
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
.input-with-icon input { width: 100%; min-width: 0; height: 100%; padding: 0 12px 0 6px; color: var(--text); font-size: 0.875rem; background: transparent; border: 0; outline: none; }
.input-with-icon input::placeholder { color: var(--muted2); }
.security-notice > svg { width: 22px; height: 22px; flex: none; fill: none; stroke: var(--ui-warning); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.security-notice > div { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.security-notice strong { color: var(--text); font-size: 0.7812rem; }
.security-notice span { color: var(--muted); font-size: 0.75rem; line-height: 1.45; }
.security-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 18px 20px; }
.email-field { grid-column: 1 / -1; }
@media (max-width: 1180px) {
.settings-card { padding: 24px; }
}
@media (max-width: 900px) {
.form-grid,
  .security-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 650px) {
.settings-card { padding: 20px 14px; border-radius: 16px; }
.card-header { margin-bottom: 20px; }
.security-notice { align-items: flex-start; }
}
@media (max-width: 380px) {
.settings-card { padding: 18px 12px; }
}
@media (max-width: 899px) {
.settings-card { scroll-margin-bottom: calc(var(--ff-bottom-clear, 0px) + 80px); }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after {
    scroll-behavior: auto !important;
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
