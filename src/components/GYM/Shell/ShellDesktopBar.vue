<script setup lang="ts">
// Barra superior de escritorio (≥ 900 px): marca y sucursal, menú del rol,
// sitio web, QR, notificaciones y perfil.
import { onMounted, onUnmounted, ref } from 'vue';
import logoImg from '@/assets/logo-sahwa.svg';
import { SHELL_ICON as ICONOS_BASE } from './shellIcons';
import { useShell } from './shellContext';
import ShellLinkItem from './ShellLinkItem.vue';
import InstallAppButton from '@/pwa/InstallAppButton.vue';
import LangSwitch from '@/components/ui/LangSwitch.vue';
import HelpRestoreButton from '@/components/ui/HelpRestoreButton.vue';
import type { GymBranch } from '@/composables/gym/useGymBranch';

const shell = useShell();
// El entrenador usa su variante de línea; el resto de los roles, los iconos de siempre.
const SHELL_ICON = { ...ICONOS_BASE, ...(shell.nav.icons || {}) };
const { nav, label, t } = shell;

const open = ref<string | null>(null);
const toggle = (name: string) => { open.value = open.value === name ? null : name; };
const close = () => { open.value = null; };

const choose = (branch: GymBranch) => {
  shell.selectBranch(branch);
  close();
};

const onDocClick = (event: MouseEvent) => {
  const target = event.target;
  if (target instanceof Element && !target.closest('.sh-dd-root')) close();
};
const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
const onResize = () => { if (window.innerWidth < 900) close(); };

onMounted(() => {
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);
});
onUnmounted(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', onResize);
});
</script>

<template>
  <header class="sh-bar">
    <div class="sh-bar-inner">
      <!-- Marca + sucursal -->
      <div class="sh-brand sh-dd-root">
        <router-link :to="`${nav.base}/dashboard`" class="sh-logo" :aria-label="label('', 'Inicio', 'Home')">
          <img :src="logoImg" alt="" width="40" height="40" />
        </router-link>

        <button
          v-if="shell.canSwitch.value"
          type="button"
          class="sh-branch"
          :class="{ 'is-open': open === 'branch' }"
          :aria-expanded="open === 'branch'"
          :title="shell.branchName.value"
          @click.stop="toggle('branch')"
        >
          <span class="sh-branch-copy">
            <small>{{ label('currentBranch', 'Sucursal actual', 'Current branch') }}</small>
            <strong>{{ shell.branchName.value }}</strong>
          </span>
          <svg class="sh-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" /></svg>
        </button>
        <div v-else class="sh-branch is-static" :title="shell.branchName.value">
          <span class="sh-branch-copy">
            <small>{{ label('', 'Sucursal asignada', 'Assigned branch') }}</small>
            <strong>{{ shell.branchName.value }}</strong>
          </span>
        </div>

        <transition name="sh-dd">
          <div v-if="open === 'branch'" class="sh-dd sh-dd-branch" @click.stop>
            <p class="sh-dd-title">{{ label('', 'Seleccionar sucursal', 'Select branch') }}</p>
            <button
              v-for="gym in shell.branches.value"
              :key="gym.ID_Sede"
              type="button"
              class="sh-option"
              :class="{ 'is-selected': shell.branchId.value === Number(gym.ID_Sede) }"
              @click="choose(gym)"
            >
              <span class="sh-ico" data-tone="blue" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path :d="SHELL_ICON.pin" /></svg>
              </span>
              <span class="sh-option-copy">
                <strong>{{ gym.Sede_Colonia }}</strong>
                <small>
                  {{ shell.branchId.value === Number(gym.ID_Sede)
                    ? label('', 'Sucursal seleccionada', 'Selected branch')
                    : label('', 'Cambiar a esta sucursal', 'Switch to this branch') }}
                </small>
              </span>
              <svg v-if="shell.branchId.value === Number(gym.ID_Sede)" class="sh-check" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </button>
            <template v-if="nav.branchesTo">
              <hr class="sh-divider" />
              <router-link :to="nav.branchesTo" class="sh-option" @click="close">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.building" /></svg></span>
                <strong>{{ label('', 'Gimnasios y sedes', 'Gyms & branches') }}</strong>
              </router-link>
            </template>
          </div>
        </transition>
      </div>

      <!-- Menú del rol -->
      <nav class="sh-menu" :aria-label="label('', 'Navegación principal', 'Main navigation')">
        <template v-for="entry in nav.desktop" :key="entry.kind === 'link' ? entry.id : entry.group.id">
          <router-link v-if="entry.kind === 'link'" :to="entry.to" class="sh-item" active-class="is-current" @click="close">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="entry.icon" /></svg>
            <span>{{ label(entry.key, entry.es, entry.en) }}</span>
          </router-link>

          <div v-else class="sh-group sh-dd-root">
            <button
              type="button"
              class="sh-item"
              :class="{ 'is-open': open === entry.group.id, 'is-current': shell.groupActive(entry.group) }"
              :aria-expanded="open === entry.group.id"
              @click.stop="toggle(entry.group.id)"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="entry.group.icon" /></svg>
              <span>{{ label(entry.group.key, entry.group.es, entry.group.en) }}</span>
              <svg class="sh-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" /></svg>
            </button>
            <transition name="sh-dd">
              <div v-if="open === entry.group.id" class="sh-dd" :class="{ 'is-wide': entry.group.items.length > 4 }" @click.stop>
                <p class="sh-dd-title">{{ label('', entry.group.titleEs, entry.group.titleEn) }}</p>
                <div class="sh-dd-list">
                  <template v-for="link in entry.group.items" :key="link.to">
                    <hr v-if="link.divider" class="sh-divider" />
                    <ShellLinkItem :link="link" @navigate="close" />
                  </template>
                </div>
              </div>
            </transition>
          </div>
        </template>
      </nav>

      <!-- Acciones -->
      <div class="sh-actions">
        <HelpRestoreButton v-if="nav.features.help" />
        <LangSwitch v-if="nav.features.lang" />
        <button v-if="nav.features.website" type="button" class="sh-action" :title="t.irSitioWeb || label('', 'Sitio web', 'Website')" :aria-label="t.irSitioWeb || label('', 'Sitio web', 'Website')" @click="shell.openModal('website')">
          <svg viewBox="0 0 24 24" class="is-stroke" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="M3 12h18" />
            <path d="M12 3c2.3 2.5 3.5 5.5 3.5 9S14.3 18.5 12 21" /><path d="M12 3c-2.3 2.5-3.5 5.5-3.5 9S9.7 18.5 12 21" />
          </svg>
        </button>
        <button v-if="nav.features.qr" type="button" class="sh-action" :title="t.qrGimnasio || 'QR'" :aria-label="t.qrGimnasio || 'QR'" @click="shell.openModal('qr')">
          <svg viewBox="0 0 24 24" class="is-stroke" aria-hidden="true">
            <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" /><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2" />
          </svg>
        </button>
        <button
          v-if="nav.features.notifications"
          type="button"
          class="sh-action"
          :title="t.notificaciones || label('', 'Notificaciones', 'Notifications')"
          :aria-label="t.notificaciones || label('', 'Notificaciones', 'Notifications')"
          @click="shell.openNotifications()"
        >
          <span v-if="shell.unread.value > 0" class="sh-badge">{{ shell.badge.value }}</span>
          <svg viewBox="0 0 24 24" class="is-stroke" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" />
          </svg>
        </button>

        <span class="sh-sep" aria-hidden="true"></span>

        <div class="sh-profile sh-dd-root">
          <button
            type="button"
            class="sh-profile-btn"
            :class="{ 'is-open': open === 'profile' }"
            :aria-expanded="open === 'profile'"
            :aria-label="shell.userName.value ? `${label('profile', 'Mi perfil', 'My profile')}: ${shell.userName.value}` : label('profile', 'Mi perfil', 'My profile')"
            :title="shell.userName.value || label('profile', 'Mi perfil', 'My profile')"
            @click.stop="toggle('profile')"
          >
            <span class="sh-avatar"><img v-if="shell.userPhoto.value" :src="shell.userPhoto.value" alt="" /><template v-else>{{ shell.userInitials.value }}</template></span>
            <span v-if="shell.userName.value" class="sh-profile-name">{{ shell.userName.value }}</span>
            <svg class="sh-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" /></svg>
          </button>

          <transition name="sh-dd">
            <div v-if="open === 'profile'" class="sh-dd sh-dd-profile" @click.stop>
              <div class="sh-profile-head">
                <span class="sh-avatar is-lg"><img v-if="shell.userPhoto.value" :src="shell.userPhoto.value" alt="" /><template v-else>{{ shell.userInitials.value }}</template></span>
                <span class="sh-option-copy">
                  <strong>{{ shell.userName.value || label('profile', 'Mi perfil', 'My profile') }}</strong>
                  <small>{{ shell.branchName.value }}</small>
                </span>
              </div>
              <router-link :to="`${nav.base}/profile`" class="sh-option" @click="close">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.user" /></svg></span>
                <strong>{{ label('profile', 'Mi perfil', 'My profile') }}</strong>
              </router-link>
              <router-link :to="`${nav.base}/settings`" class="sh-option" @click="close">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.gear" /></svg></span>
                <strong>{{ label('settings', 'Configuración', 'Settings') }}</strong>
              </router-link>
              <router-link v-if="nav.helpTo" :to="nav.helpTo" class="sh-option" @click="close">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.help" /></svg></span>
                <strong>{{ label('help', 'Ayuda', 'Help') }}</strong>
              </router-link>
              <InstallAppButton variant="menu" />
              <hr class="sh-divider" />
              <button type="button" class="sh-option is-danger" @click="shell.logout()">
                <span class="sh-ico" data-tone="red" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.logout" /></svg></span>
                <strong>{{ label('logout', 'Cerrar sesión', 'Log out') }}</strong>
              </button>
            </div>
          </transition>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.sh-bar {
  position: sticky;
  top: 0;
  z-index: 2500;
  display: none;
  height: var(--sh-bar-h);
  border-bottom: 1px solid var(--sh-line);
  background: color-mix(in srgb, var(--sh-bar-bg) 92%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
}
@media (min-width: 900px) {
  .sh-bar { display: block; }
}
.sh-bar-inner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  height: 100%;
  max-width: 1680px;
  margin: 0 auto;
  padding: 0 clamp(16px, 2.2vw, 36px);
}

/* Marca y sucursal */
.sh-brand { position: relative; display: flex; align-items: center; gap: 10px; min-width: 0; }
.sh-logo {
  display: grid;
  place-items: center;
  flex: none;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--sh-line-strong);
  transition: transform 0.2s var(--sh-ease);
}
.sh-logo:hover { transform: scale(1.04); }
.sh-logo img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }

.sh-branch {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 220px;
  height: 44px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: var(--sh-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}
.sh-branch:hover, .sh-branch.is-open { border-color: var(--sh-line); background: var(--sh-hover); }
.sh-branch.is-static { cursor: default; }
.sh-branch.is-static:hover { border-color: transparent; background: transparent; }
.sh-branch-copy { display: grid; min-width: 0; line-height: 1.2; }
.sh-branch-copy small { color: var(--sh-muted); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
.sh-branch-copy strong { overflow: hidden; color: var(--sh-title); font-size: 0.88rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }

/* Menú */
.sh-menu { display: flex; align-items: center; justify-content: center; gap: 2px; min-width: 0; }
.sh-group { position: relative; }
.sh-item {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--sh-muted);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease;
}
.sh-item > svg:first-child { width: 18px; height: 18px; fill: currentColor; }
.sh-item:hover, .sh-item.is-open { background: var(--sh-hover); color: var(--sh-title); }
.sh-item.is-current { color: var(--sh-title); }
.sh-item.is-current::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: -14px;
  height: 2px;
  border-radius: 2px;
  background: var(--sh-accent);
}
.sh-item:focus-visible, .sh-action:focus-visible, .sh-branch:focus-visible, .sh-profile-btn:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: 2px; }

.sh-chev { width: 16px; height: 16px; flex: none; fill: currentColor; opacity: 0.7; transition: transform 0.2s var(--sh-ease); }
.is-open > .sh-chev { transform: rotate(180deg); }

/* Menús desplegables */
.sh-dd {
  position: absolute;
  top: calc(100% + 12px);
  left: 50%;
  z-index: 10;
  width: 320px;
  padding: 8px;
  border: 1px solid var(--sh-line-strong);
  border-radius: 16px;
  background: var(--sh-surface);
  box-shadow: var(--sh-shadow);
  transform: translateX(-50%);
}
.sh-dd.is-wide { width: min(600px, calc(100vw - 32px)); }
.sh-dd.is-wide .sh-dd-list { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; }
.sh-dd.is-wide .sh-divider { display: none; }
.sh-dd-branch { left: 0; width: 300px; transform: none; }
.sh-dd-profile { right: 0; left: auto; width: 270px; transform: none; }
.sh-dd-title {
  margin: 4px 10px 8px;
  color: var(--sh-muted);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.sh-divider { height: 1px; margin: 6px 4px; border: 0; background: var(--sh-line); }

.sh-option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 50px;
  padding: 7px 10px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--sh-text);
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.16s ease;
}
.sh-option:hover { background: var(--sh-hover); }
.sh-option.is-selected { background: var(--sh-active); }
.sh-option > strong { font-size: 0.88rem; font-weight: 600; color: var(--sh-title); }
.sh-option.is-danger > strong { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.sh-option-copy { display: grid; gap: 2px; min-width: 0; flex: 1; }
.sh-option-copy strong { overflow: hidden; color: var(--sh-title); font-size: 0.88rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.sh-option-copy small { color: var(--sh-muted); font-size: 0.75rem; }
.sh-check { width: 18px; height: 18px; flex: none; fill: none; stroke: var(--sh-accent); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }

/* Acciones */
.sh-actions { display: flex; align-items: center; gap: 4px; }
.sh-action {
  position: relative;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--sh-muted);
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease;
}
.sh-action:hover { background: var(--sh-hover); color: var(--sh-title); }
.sh-action svg { width: 20px; height: 20px; }
.sh-badge {
  position: absolute;
  top: 3px;
  right: 2px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border: 2px solid var(--sh-bar-bg);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ui-danger) 85%, #000);
  color: #fff;
  font-size: 0.62rem;
  font-weight: 800;
  line-height: 14px;
  text-align: center;
}
.sh-sep { width: 1px; height: 24px; margin: 0 8px; background: var(--sh-line); }

.sh-profile { position: relative; }
.sh-profile-btn {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 44px;
  padding: 0 8px 0 4px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--sh-text);
  font: inherit;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}
.sh-profile-btn:hover, .sh-profile-btn.is-open { border-color: var(--sh-line); background: var(--sh-hover); }
.sh-profile-name { max-width: 150px; overflow: hidden; color: var(--sh-title); font-size: 0.86rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.sh-profile-head { display: flex; align-items: center; gap: 12px; padding: 10px 10px 12px; margin-bottom: 4px; border-bottom: 1px solid var(--sh-line); }

/* Pantallas de escritorio estrechas */
@media (min-width: 900px) and (max-width: 1360px) {
  .sh-bar-inner { gap: 10px; }
  .sh-item { padding: 0 9px; font-size: 0.82rem; }
  .sh-profile-name { display: none; }
  .sh-branch { max-width: 170px; }
}
@media (min-width: 900px) and (max-width: 1180px) {
  .sh-item > svg:first-child { display: none; }
  .sh-branch-copy small { display: none; }
  .sh-branch { max-width: 140px; }
  .sh-dd.is-wide { width: 340px; }
  .sh-dd.is-wide .sh-dd-list { display: block; }
}
@media (min-width: 900px) and (max-width: 1020px) {
  /* Compacto, nunca oculto: en este ancho (tablet horizontal, laptop chica) era la única forma de cambiar de sede. */
  .sh-branch { max-width: 108px; padding-inline: 8px; }
  .sh-branch .sh-chev { display: none; }
  .sh-item { padding: 0 7px; }
  .sh-item .sh-chev { display: none; }
  .sh-sep { display: none; }
}

.sh-dd-enter-active, .sh-dd-leave-active { transition: opacity 0.16s ease, transform 0.18s var(--sh-ease); }
.sh-dd-enter-from, .sh-dd-leave-to { opacity: 0; }
.sh-dd:not(.sh-dd-branch):not(.sh-dd-profile).sh-dd-enter-from,
.sh-dd:not(.sh-dd-branch):not(.sh-dd-profile).sh-dd-leave-to { transform: translate(-50%, -6px); }
.sh-dd-branch.sh-dd-enter-from, .sh-dd-profile.sh-dd-enter-from,
.sh-dd-branch.sh-dd-leave-to, .sh-dd-profile.sh-dd-leave-to { transform: translateY(-6px); }
</style>
