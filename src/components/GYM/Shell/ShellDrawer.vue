<script setup lang="ts">
// Menú lateral móvil (modo «Menú lateral»): toda la navegación del rol en un panel
// que se abre desde el botón de menú del encabezado, dejando libre la parte inferior.
// Usa las mismas rutas y grupos que la barra de escritorio (shellNav.ts).
import { ref, watch } from 'vue';
import logoImg from '@/assets/logo-sahwa.svg';
import MobileNavModeSwitch from '@/components/ui/MobileNavModeSwitch.vue';
import { SHELL_ICON as ICONOS_BASE } from './shellIcons';
import { useShell } from './shellContext';
import ShellLinkItem from './ShellLinkItem.vue';
import InstallAppButton from '@/pwa/InstallAppButton.vue';
import type { ShellGroupId } from './shellNav';

const shell = useShell();
// El entrenador usa su variante de línea; el resto de los roles, los iconos de siempre.
const SHELL_ICON = { ...ICONOS_BASE, ...(shell.nav.icons || {}) };
const { nav, label, t } = shell;

// Solo un grupo desplegado; al abrir, el del módulo actual.
const openGroup = ref<ShellGroupId | null>(null);
watch(() => shell.drawerOpen.value, (open) => {
  if (!open) return;
  const current = nav.desktop.find((e) => e.kind === 'group' && shell.groupActive(e.group));
  openGroup.value = current && current.kind === 'group' ? current.group.id : null;
});
const toggleGroup = (id: ShellGroupId) => { openGroup.value = openGroup.value === id ? null : id; };

const chooseBranch = () => {
  shell.closeDrawer();
  shell.toggleSheet('branch');
};
</script>

<template>
  <transition name="sh-drawer">
    <div v-if="shell.drawerOpen.value" class="sh-drawer-overlay ff-lock" @click.self="shell.closeDrawer()">
      <aside id="sh-drawer" class="sh-drawer" role="dialog" aria-modal="true" :aria-label="label('', 'Menú', 'Menu')">
        <header class="sh-drawer-head">
          <img :src="logoImg" alt="" width="38" height="38" />
          <span class="sh-drawer-who">
            <strong>{{ shell.userName.value }}</strong>
            <small>{{ shell.branchName.value }}</small>
          </span>
          <button type="button" class="sh-drawer-close" :aria-label="label('', 'Cerrar menú', 'Close menu')" @click="shell.closeDrawer()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <nav class="sh-drawer-body" :aria-label="label('', 'Navegación', 'Navigation')">
          <button v-if="shell.canSwitch.value" type="button" class="sh-drawer-row" @click="chooseBranch">
            <span class="sh-ico" data-tone="blue" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.pin" /></svg></span>
            <span class="sh-drawer-copy">
              <strong>{{ shell.branchName.value }}</strong>
              <small>{{ label('', 'Cambiar sucursal', 'Switch branch') }}</small>
            </span>
          </button>

          <template v-for="entry in nav.desktop" :key="entry.kind === 'link' ? entry.id : entry.group.id">
            <router-link
              v-if="entry.kind === 'link'"
              :to="entry.to"
              class="sh-drawer-row"
              active-class="is-current"
              @click="shell.closeDrawer()"
            >
              <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="entry.icon" /></svg></span>
              <span class="sh-drawer-copy"><strong>{{ label(entry.key, entry.es, entry.en) }}</strong></span>
            </router-link>

            <div v-else class="sh-drawer-group" :class="{ 'is-open': openGroup === entry.group.id }">
              <button
                type="button"
                class="sh-drawer-row"
                :class="{ 'is-current': shell.groupActive(entry.group) }"
                :aria-expanded="openGroup === entry.group.id"
                @click="toggleGroup(entry.group.id)"
              >
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="entry.group.icon" /></svg></span>
                <span class="sh-drawer-copy"><strong>{{ label(entry.group.key, entry.group.es, entry.group.en) }}</strong></span>
                <svg class="sh-drawer-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z" /></svg>
              </button>
              <div v-show="openGroup === entry.group.id" class="sh-drawer-items">
                <ShellLinkItem v-for="link in entry.group.items" :key="link.to" :link="link" @navigate="shell.closeDrawer()" />
              </div>
            </div>
          </template>

          <hr class="sh-drawer-divider" />

          <router-link :to="`${nav.base}/profile`" class="sh-drawer-row" active-class="is-current" @click="shell.closeDrawer()">
            <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.user" /></svg></span>
            <span class="sh-drawer-copy"><strong>{{ label('profile', 'Mi perfil', 'My profile') }}</strong></span>
          </router-link>
          <router-link :to="`${nav.base}/settings`" class="sh-drawer-row" active-class="is-current" @click="shell.closeDrawer()">
            <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.gear" /></svg></span>
            <span class="sh-drawer-copy"><strong>{{ label('settings', 'Configuración', 'Settings') }}</strong></span>
          </router-link>
          <router-link v-if="nav.helpTo" :to="nav.helpTo" class="sh-drawer-row" active-class="is-current" @click="shell.closeDrawer()">
            <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.help" /></svg></span>
            <span class="sh-drawer-copy"><strong>{{ label('help', 'Ayuda', 'Help') }}</strong></span>
          </router-link>
          <button v-if="nav.features.website" type="button" class="sh-drawer-row" @click="shell.openModal('website')">
            <span class="sh-ico" data-tone="neutral" aria-hidden="true">
              <svg viewBox="0 0 24 24" class="is-stroke">
                <circle cx="12" cy="12" r="9" /><path d="M3 12h18" />
                <path d="M12 3c2.3 2.5 3.5 5.5 3.5 9S14.3 18.5 12 21" /><path d="M12 3c-2.3 2.5-3.5 5.5-3.5 9S9.7 18.5 12 21" />
              </svg>
            </span>
            <span class="sh-drawer-copy"><strong>{{ t.irSitioWeb || label('', 'Sitio web', 'Website') }}</strong></span>
          </button>
        </nav>

        <footer class="sh-drawer-foot">
          <p>{{ label('', 'Menú en el celular', 'Menu on mobile') }}</p>
          <MobileNavModeSwitch :scope="nav.mobileScope || nav.role" compact />
          <InstallAppButton variant="menu" />
          <button type="button" class="sh-drawer-row is-danger" @click="shell.logout()">
            <span class="sh-ico" data-tone="red" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.logout" /></svg></span>
            <span class="sh-drawer-copy"><strong>{{ label('logout', 'Cerrar sesión', 'Log out') }}</strong></span>
          </button>
        </footer>
      </aside>
    </div>
  </transition>
</template>

<style scoped>
.sh-drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--ff-z-sheet, 2700);
  display: flex;
  background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 60%, transparent);
}
@media (min-width: 900px) {
  .sh-drawer-overlay { display: none; }
}
.sh-drawer {
  display: flex;
  flex-direction: column;
  width: min(86vw, 340px);
  height: 100%;
  padding: calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 12px) max(12px, env(safe-area-inset-left));
  border-right: 1px solid var(--sh-line-strong);
  border-radius: 0 22px 22px 0;
  background: var(--sh-surface);
  box-shadow: 18px 0 50px rgba(0, 0, 0, 0.45);
}
.sh-drawer-head { display: flex; align-items: center; gap: 10px; padding: 2px 4px 12px; border-bottom: 1px solid var(--sh-line); }
.sh-drawer-head img { flex: none; width: 38px; height: 38px; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 1px var(--sh-line-strong); }
.sh-drawer-who { display: grid; flex: 1; min-width: 0; line-height: 1.25; }
.sh-drawer-who strong, .sh-drawer-who small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sh-drawer-who strong { color: var(--sh-title); font-size: 0.92rem; font-weight: 700; }
.sh-drawer-who small { color: var(--sh-muted); font-size: 0.74rem; }
.sh-drawer-close { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--sh-hover); color: var(--sh-muted); cursor: pointer; }
.sh-drawer-close svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }

.sh-drawer-body { display: grid; align-content: start; gap: 2px; flex: 1; min-height: 0; padding: 10px 0; overflow-y: auto; overscroll-behavior: contain; }
.sh-drawer-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 50px;
  padding: 6px 8px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--sh-text);
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.sh-drawer-row:hover { background: var(--sh-hover); }
.sh-drawer-row.is-current { background: var(--sh-active); }
.sh-drawer-row:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: -2px; }
.sh-drawer-copy { display: grid; flex: 1; min-width: 0; gap: 1px; }
.sh-drawer-copy strong { overflow: hidden; color: var(--sh-title); font-size: 0.9rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.sh-drawer-copy small { color: var(--sh-muted); font-size: 0.74rem; }
.sh-drawer-row.is-danger strong { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.sh-drawer-chev { flex: none; width: 20px; height: 20px; fill: var(--sh-muted); transition: transform 0.2s var(--sh-ease); }
.sh-drawer-group.is-open .sh-drawer-chev { transform: rotate(180deg); }
.sh-drawer-items { display: grid; gap: 2px; margin: 2px 0 6px 14px; padding-left: 8px; border-left: 1px solid var(--sh-line); }
.sh-drawer-divider { height: 1px; margin: 6px 4px; border: 0; background: var(--sh-line); }

.sh-drawer-foot { display: grid; gap: 8px; padding-top: 10px; border-top: 1px solid var(--sh-line); }
/* Pantallas bajas (celular horizontal o 375×667 con zoom): el panel completo
   se desplaza para que «Instalar aplicación» y «Cerrar sesión» siempre se alcancen. */
@media (max-height: 640px) {
  .sh-drawer { overflow-y: auto; overscroll-behavior: contain; }
  .sh-drawer-body { flex: none; overflow: visible; }
}
.sh-drawer-foot p { margin: 0 4px; color: var(--sh-muted); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }

.sh-drawer-enter-active, .sh-drawer-leave-active { transition: opacity 0.22s ease; }
.sh-drawer-enter-active .sh-drawer, .sh-drawer-leave-active .sh-drawer { transition: transform 0.3s var(--sh-ease); }
.sh-drawer-enter-from, .sh-drawer-leave-to { opacity: 0; }
.sh-drawer-enter-from .sh-drawer, .sh-drawer-leave-to .sh-drawer { transform: translateX(-100%); }
</style>
