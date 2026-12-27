<script setup lang="ts">
// Barra superior móvil (< 900 px): menú lateral (si ese es el modo elegido), logo,
// sucursal, QR y notificaciones. Es fija y de alto exacto (--sh-top-h + zona segura):
// .sh-main reserva ese mismo espacio arriba, así nunca tapa el título ni la tarjeta superior.
import logoImg from '@/assets/logo-sahwa.svg';
import { useShell } from './shellContext';
import LangSwitch from '@/components/ui/LangSwitch.vue';
import HelpRestoreButton from '@/components/ui/HelpRestoreButton.vue';

const shell = useShell();
const { nav, label, t } = shell;
</script>

<template>
  <header class="sh-top">
    <button
      v-if="shell.mobileNav.mode.value === 'drawer'"
      type="button"
      class="sh-top-btn sh-top-menu"
      :aria-label="label('', 'Abrir menú', 'Open menu')"
      :aria-expanded="shell.drawerOpen.value"
      aria-controls="sh-drawer"
      @click="shell.toggleDrawer()"
    >
      <svg viewBox="0 0 24 24" class="is-stroke" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
    </button>

    <router-link :to="`${nav.base}/dashboard`" class="sh-top-logo" :aria-label="label('', 'Inicio', 'Home')">
      <img :src="logoImg" alt="" width="36" height="36" />
    </router-link>

    <button
      v-if="shell.canSwitch.value"
      type="button"
      class="sh-top-branch"
      :aria-label="label('', 'Seleccionar sucursal', 'Select branch')"
      @click="shell.toggleSheet('branch')"
    >
      <span class="sh-top-copy">
        <small>{{ label('currentBranch', 'Sucursal actual', 'Current branch') }}</small>
        <strong>{{ shell.branchName.value }}</strong>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" /></svg>
    </button>
    <div v-else class="sh-top-branch is-static">
      <span class="sh-top-copy">
        <small>{{ label('', 'Sucursal asignada', 'Assigned branch') }}</small>
        <strong>{{ shell.branchName.value }}</strong>
      </span>
    </div>

    <div class="sh-top-actions">
      <HelpRestoreButton v-if="nav.features.help" />
      <LangSwitch v-if="nav.features.lang" compact />
      <button v-if="nav.features.qr" type="button" class="sh-top-btn" :aria-label="t.qrGimnasio || 'QR'" @click="shell.openModal('qr')">
        <svg viewBox="0 0 24 24" class="is-stroke" aria-hidden="true">
          <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" /><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2" />
        </svg>
      </button>
      <button
        v-if="nav.features.notifications"
        type="button"
        class="sh-top-btn"
        :aria-label="t.notificaciones || label('', 'Notificaciones', 'Notifications')"
        @click="shell.openNotifications()"
      >
        <span v-if="shell.unread.value > 0" class="sh-top-num">{{ shell.badge.value }}</span>
        <svg viewBox="0 0 24 24" class="is-stroke" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" />
        </svg>
      </button>
    </div>
  </header>
</template>

<style scoped>
.sh-top {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 10px;
  height: calc(var(--sh-top-h) + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) max(12px, env(safe-area-inset-right)) 0 max(12px, env(safe-area-inset-left));
  border-bottom: 1px solid var(--sh-line);
  background: color-mix(in srgb, var(--sh-bar-bg) 94%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
}
@media (min-width: 900px) {
  .sh-top { display: none; }
}
.sh-top-logo { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 50%; box-shadow: 0 0 0 1px var(--sh-line-strong); }
.sh-top-logo img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; }

.sh-top-branch {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  height: 44px;
  padding: 0 10px;
  border: 1px solid var(--sh-line);
  border-radius: 12px;
  background: var(--sh-hover);
  color: var(--sh-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.sh-top-branch.is-static { cursor: default; background: transparent; border-color: transparent; padding: 0 4px; }
.sh-top-branch > svg { width: 18px; height: 18px; flex: none; fill: var(--sh-muted); }
.sh-top-copy { display: grid; min-width: 0; flex: 1; line-height: 1.2; }
.sh-top-copy small { color: var(--sh-muted); font-size: 0.64rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
.sh-top-copy strong { overflow: hidden; color: var(--sh-title); font-size: 0.86rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }

.sh-top-actions { display: flex; gap: 6px; flex: none; }
.sh-top-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid var(--sh-line);
  border-radius: 12px;
  background: var(--sh-hover);
  color: var(--sh-title);
  cursor: pointer;
}
.sh-top-btn:active { transform: scale(0.96); }
.sh-top-btn svg { width: 20px; height: 20px; }
.sh-top-menu { flex: none; }
.sh-top-num { position: absolute; top: 1px; right: 0; min-width: 19px; height: 19px; display: grid; place-items: center; padding: 0 5px; border: 2px solid var(--sh-bar-bg); border-radius: 999px; background: color-mix(in srgb, var(--ui-danger) 85%, #000); color: #fff; font-size: .68rem; font-weight: 700; line-height: 1; }

@media (max-width: 380px) {
  .sh-top { gap: 6px; padding-right: max(10px, env(safe-area-inset-right)); padding-left: max(10px, env(safe-area-inset-left)); }
  .sh-top-actions { gap: 4px; }
  .sh-top-copy small { display: none; }
  .sh-top-btn { width: 40px; height: 40px; }
}
</style>
