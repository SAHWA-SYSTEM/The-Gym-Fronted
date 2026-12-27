<script setup lang="ts">
/** Columna izquierda del perfil del propietario: foto, identidad, datos de la sede y navegación por secciones. */
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue';
import { useAccountProfileTexto } from '@/composables/gym/profile/useAccountProfileTexto';
import type { NavSection } from '@/composables/gym/profile/useSeccionesPerfil';

const props = defineProps<{
  lang: string;
  previewImage: string | null;
  nombreGimnasio: string;
  status: string;
  membresiaActual: string;
  branchName: string;
  ubicacionResumen: string;
  sections: NavSection[];
  activeSection: string;
}>();
const emit = defineEmits<{ (e: 'photo'): void; (e: 'navigate', id: string): void }>();
const { t, tr } = useAccountProfileTexto(() => props.lang);
</script>

<template>
<aside class="profile-sidebar">
  <section class="profile-summary">
    <div class="profile-top-label">
      {{ tr('gymProfileLabel', 'PERFIL DEL GIMNASIO') }}
    </div>

    <div
      class="avatar-wrapper"
      id="tutor-5"
      role="button"
      tabindex="0"
      :title="t('avatarUploadTitle')"
      @click="emit('photo')"
      @keydown.enter.prevent="emit('photo')"
    >
      <div class="avatar-circle">
        <img
          v-if="previewImage"
          :src="previewImage"
          :alt="t('avatarPreviewAlt')"
          class="avatar-img"
        />
        <svg v-else viewBox="0 0 24 24" fill="currentColor">
          <path
            d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"
          />
        </svg>
      </div>

      <span class="avatar-action" :title="t('avatarChangeTitle')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      </span>
    </div>

    <div class="profile-identity">
      <h2>{{ nombreGimnasio }}</h2>
      <span class="status-pill compact-status" :class="status">
        <span class="status-dot"></span>
        {{ status === 'activo' ? t('statusActive') : status === 'pendiente' ? t('statusPending') : t('statusSuspended') }}
      </span>
      <p>{{ t('profileHintText') }}</p>
    </div>

    <div class="profile-divider"></div>

    <div class="profile-data-list" id="tutor-27">
      <div class="profile-data-item">
        <span>{{ tr('branchLabel', 'Sede') }}</span>
        <strong :title="branchName">{{ branchName }}</strong>
      </div>
      <div class="profile-data-item">
        <span>{{ tr('membershipLabel', 'Membresía') }}</span>
        <strong :title="membresiaActual">{{ membresiaActual || '—' }}</strong>
      </div>
      <div class="profile-data-item">
        <span>{{ tr('locationLabel', 'Ubicación') }}</span>
        <strong :title="ubicacionResumen">{{ ubicacionResumen }}</strong>
      </div>
    </div>

    <button type="button" class="sidebar-photo-btn" @click="emit('photo')">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
      {{ tr('changeGymPhoto', 'Cambiar fotografía') }}
    </button>
  </section>

  <!-- NAVEGACIÓN -->
          <FfMenuSecciones :secciones="sections.map((s) => ({ id: s.id, titulo: tr(s.title[0], s.title[1]), detalle: tr(s.desc[0], s.desc[1]), icono: s.icon }))" :activa="activeSection" :etiqueta="tr('configurationSections', 'Secciones')" @ir="emit('navigate', $event)" />
</aside>
</template>

<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-sidebar.css"></style>

<style scoped>
.status-pill.pendiente { color: var(--ui-warning); background: color-mix(in srgb, color-mix(in srgb, var(--ff-tono-naranja) 80%, #000) 10%, transparent); border-color: color-mix(in srgb, color-mix(in srgb, var(--ff-tono-naranja) 80%, #000) 28%, transparent); }
.status-pill.suspendido { color: var(--ui-danger); background: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 10%, transparent); border-color: color-mix(in srgb, color-mix(in srgb, var(--ui-danger) 85%, #000) 28%, transparent); }
.avatar-wrapper:focus-visible,
.sidebar-photo-btn:focus-visible,
.save-button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.profile-divider,
.section-divider {
  height: 1px;
  margin: 20px 0;
  background: var(--line);
}
.profile-data-item strong {
  min-width: 0;
  max-width: 62%;
  overflow: hidden;
  color: var(--text);
  font-size: 0.75rem;
  font-weight: 600;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (max-width: 900px) {
.profile-summary { padding: 22px; }
}
.profile-data-item { gap: 12px; }
.profile-data-item > span { flex: none; }
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after {
    scroll-behavior: auto !important;
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
<style scoped src="../../GYM/Profile/profile-secciones.css"></style>
