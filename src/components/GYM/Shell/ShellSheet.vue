<script setup lang="ts">
// Hoja inferior móvil: grupos del rol, selector de sucursal y «Más».
import { computed, ref, watch } from 'vue';
import { SHELL_ICON as ICONOS_BASE } from './shellIcons';
import { useShell } from './shellContext';
import ShellLinkItem from './ShellLinkItem.vue';
import InstallAppButton from '@/pwa/InstallAppButton.vue';
import MobileNavModeSwitch from '@/components/ui/MobileNavModeSwitch.vue';
import type { GymBranch } from '@/composables/gym/useGymBranch';

const shell = useShell();
// El entrenador usa su variante de línea; el resto de los roles, los iconos de siempre.
const SHELL_ICON = { ...ICONOS_BASE, ...(shell.nav.icons || {}) };
const { nav, label, t } = shell;

const group = computed(() => nav.sheetGroups.find((g) => g.id === shell.sheet.value) || null);
const title = computed(() => {
  if (group.value) return label('', group.value.titleEs, group.value.titleEn);
  if (shell.sheet.value === 'branch') return label('', 'Seleccionar sucursal', 'Select branch');
  return label('', 'Más opciones', 'More options');
});

// «Más»: cada grupo se abre al tocarlo, así todo el menú cabe sin deslizar. Arranca abierto el de la pantalla actual.
const abierto = ref('');
watch(shell.sheet, (hoja) => { if (hoja) abierto.value = nav.moreGroups.find((g) => shell.groupActive(g))?.id ?? ''; }, { immediate: true });
const alternar = (id: string) => { abierto.value = abierto.value === id ? '' : id; };

const choose = (branch: GymBranch) => {
  shell.selectBranch(branch);
  shell.closeSheet();
};
</script>

<template>
  <transition name="sh-sheet">
    <div v-if="shell.sheet.value" class="sh-overlay ff-lock" @click.self="shell.closeSheet()">
      <section class="sh-sheet" role="dialog" aria-modal="true" :aria-label="title">
        <span class="sh-grab" aria-hidden="true"></span>
        <header class="sh-sheet-head">
          <h3>{{ title }}</h3>
          <button type="button" class="sh-sheet-close" :aria-label="label('', 'Cerrar', 'Close')" @click="shell.closeSheet()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div class="sh-sheet-body">
          <!-- Grupo de navegación -->
          <template v-if="group">
            <template v-for="link in group.items" :key="link.to">
              <hr v-if="link.divider" class="sh-sheet-divider" />
              <ShellLinkItem :link="link" @navigate="shell.closeSheet()" />
            </template>
          </template>

          <!-- Sucursal -->
          <template v-else-if="shell.sheet.value === 'branch'">
            <button
              v-for="gym in shell.branches.value"
              :key="gym.ID_Sede"
              type="button"
              class="sh-sheet-option"
              :class="{ 'is-selected': shell.branchId.value === Number(gym.ID_Sede) }"
              @click="choose(gym)"
            >
              <span class="sh-ico" data-tone="blue" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.pin" /></svg></span>
              <span class="sh-sheet-copy">
                <strong>{{ gym.Sede_Colonia }}</strong>
                <small>
                  {{ shell.branchId.value === Number(gym.ID_Sede)
                    ? label('', 'Sucursal seleccionada', 'Selected branch')
                    : label('', 'Cambiar a esta sucursal', 'Switch to this branch') }}
                </small>
              </span>
              <svg v-if="shell.branchId.value === Number(gym.ID_Sede)" class="sh-sheet-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
            </button>
          </template>

          <!-- Más -->
          <template v-else>
            <template v-for="g in nav.moreGroups" :key="g.id">
              <template v-if="nav.moreGroups.length > 1">
                <button type="button" class="sh-grupo" :class="{ abierto: abierto === g.id }" :aria-expanded="abierto === g.id" :aria-controls="`sh-grupo-${g.id}`" @click="alternar(g.id)">
                  <span class="sh-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="g.icon" /></svg></span>
                  <span class="sh-sheet-copy">
                    <strong>{{ label(g.key, g.es, g.en) }}</strong>
                    <small>{{ g.items.map((l) => label(l.key, l.es, l.en)).join(', ') }}</small>
                  </span>
                  <svg class="sh-grupo-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                <div v-show="abierto === g.id" :id="`sh-grupo-${g.id}`" class="sh-grupo-items">
                  <ShellLinkItem v-for="link in g.items" :key="link.to" :link="link" @navigate="shell.closeSheet()" />
                </div>
              </template>
              <template v-else>
                <p class="sh-sheet-sub">{{ label(g.key, g.es, g.en) }}</p>
                <ShellLinkItem v-for="link in g.items" :key="link.to" :link="link" @navigate="shell.closeSheet()" />
              </template>
            </template>
            <hr v-if="nav.moreGroups.length" class="sh-sheet-divider" />

            <p class="sh-sheet-sub">{{ label('', 'Menú en el celular', 'Menu on mobile') }}</p>
            <div class="sh-sheet-mode"><MobileNavModeSwitch :scope="nav.mobileScope || nav.role" compact @changed="shell.closeSheet()" /></div>
            <hr class="sh-sheet-divider" />

            <InstallAppButton variant="menu" />
            <div class="sh-tiles">
              <router-link v-if="nav.moreProfileTile" :to="`${nav.base}/profile`" class="sh-tile" @click="shell.closeSheet()">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.user" /></svg></span>
                <strong>{{ label('profile', 'Mi perfil', 'My profile') }}</strong>
              </router-link>
              <router-link :to="`${nav.base}/settings`" class="sh-tile" @click="shell.closeSheet()">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.gear" /></svg></span>
                <strong>{{ label('settings', 'Configuración', 'Settings') }}</strong>
              </router-link>
              <router-link v-if="nav.helpTo" :to="nav.helpTo" class="sh-tile" @click="shell.closeSheet()">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.help" /></svg></span>
                <strong>{{ label('help', 'Ayuda', 'Help') }}</strong>
              </router-link>
              <button v-if="nav.features.website" type="button" class="sh-tile" @click="shell.openModal('website')">
                <span class="sh-ico" data-tone="neutral" aria-hidden="true">
                  <svg viewBox="0 0 24 24" class="is-stroke">
                    <circle cx="12" cy="12" r="9" /><path d="M3 12h18" />
                    <path d="M12 3c2.3 2.5 3.5 5.5 3.5 9S14.3 18.5 12 21" /><path d="M12 3c-2.3 2.5-3.5 5.5-3.5 9S9.7 18.5 12 21" />
                  </svg>
                </span>
                <strong>{{ t.irSitioWeb || label('', 'Sitio web', 'Website') }}</strong>
              </button>
              <button type="button" class="sh-tile is-danger" :class="{ 'is-wide': (Number(nav.moreProfileTile) + Number(nav.features.website) + Number(!!nav.helpTo)) % 2 === 1 }" @click="shell.logout()">
                <span class="sh-ico" data-tone="red" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="SHELL_ICON.logout" /></svg></span>
                <strong>{{ label('logout', 'Cerrar sesión', 'Log out') }}</strong>
              </button>
            </div>
          </template>
        </div>
      </section>
    </div>
  </transition>
</template>

<style scoped>
.sh-overlay {
  position: fixed;
  inset: 0;
  /* Sobre la barra inferior, su pestaña y el botón «?»: nada tapa las opciones. */
  z-index: var(--ff-z-sheet, 2700);
  display: flex;
  align-items: flex-end;
  background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 60%, transparent);
}
@media (min-width: 900px) {
  .sh-overlay { display: none; }
}
.sh-sheet {
  position: relative;
  width: 100%;
  max-height: calc(100vh - 56px - env(safe-area-inset-top));
  max-height: calc(100dvh - 56px - env(safe-area-inset-top));
  padding: 10px max(14px, env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 20px) max(14px, env(safe-area-inset-left));
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--sh-line-strong);
  border-bottom: 0;
  border-radius: 24px 24px 0 0;
  background: var(--sh-surface);
  box-shadow: 0 -18px 50px rgba(0, 0, 0, 0.45);
}
.sh-sheet-mode { padding: 2px 6px 4px; }
.sh-grab { display: block; width: 40px; height: 4px; margin: 0 auto 8px; border-radius: 4px; background: var(--sh-line-strong); }
.sh-sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 6px 10px; }
.sh-sheet-head h3 { margin: 0; color: var(--sh-title); font-size: 1.05rem; font-weight: 700; }
.sh-sheet-close { display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--sh-hover); color: var(--sh-muted); cursor: pointer; }
.sh-sheet-close svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.sh-sheet-body { display: grid; gap: 2px; }
.sh-sheet-sub { margin: 10px 10px 4px; color: var(--sh-muted); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.sh-sheet-divider { height: 1px; margin: 8px 4px; border: 0; background: var(--sh-line); }

.sh-sheet-option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 58px;
  padding: 8px 10px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--sh-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.sh-sheet-option.is-selected { background: var(--sh-active); }
.sh-sheet-copy { display: grid; gap: 2px; min-width: 0; flex: 1; }
.sh-sheet-copy strong { overflow: hidden; color: var(--sh-title); font-size: 0.92rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.sh-sheet-copy small { display: -webkit-box; overflow: hidden; color: var(--sh-muted); font-size: 0.76rem; line-height: 1.35; white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
.sh-sheet-check { width: 20px; height: 20px; flex: none; fill: none; stroke: var(--sh-accent); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }

.sh-grupo { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 8px 12px 8px 10px; color: var(--sh-text); font: inherit; text-align: left; border: 1px solid var(--sh-line); border-radius: 14px; background: var(--sh-hover); cursor: pointer; }
.sh-grupo + .sh-grupo, .sh-grupo-items + .sh-grupo { margin-top: 8px; }
.sh-grupo.abierto { border-color: color-mix(in srgb, var(--sh-accent) 50%, transparent); }
.sh-grupo .sh-sheet-copy small { -webkit-line-clamp: 1; line-clamp: 1; }
.sh-grupo:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: -2px; }
.sh-grupo-flecha { width: 20px; height: 20px; flex: none; fill: none; stroke: var(--sh-accent); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; transition: transform .18s ease; }
.abierto .sh-grupo-flecha { transform: rotate(180deg); }
.sh-grupo-items { display: grid; gap: 2px; padding: 6px 0 2px; }

.sh-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding-top: 4px; }
.sh-tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  min-height: 84px;
  padding: 12px;
  border: 1px solid var(--sh-line);
  border-radius: 16px;
  background: var(--sh-hover);
  color: var(--sh-title);
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.sh-tile:active { transform: scale(0.98); }
.sh-tile strong { font-size: 0.88rem; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.sh-tile.is-danger strong { color: color-mix(in srgb, var(--ui-danger) 65%, #fff); }
.sh-tile.is-wide { grid-column: 1 / -1; min-height: 64px; flex-direction: row; align-items: center; }

.sh-sheet-enter-active, .sh-sheet-leave-active { transition: opacity 0.22s ease; }
.sh-sheet-enter-active .sh-sheet, .sh-sheet-leave-active .sh-sheet { transition: transform 0.3s var(--sh-ease); }
.sh-sheet-enter-from, .sh-sheet-leave-to { opacity: 0; }
.sh-sheet-enter-from .sh-sheet, .sh-sheet-leave-to .sh-sheet { transform: translateY(100%); }
</style>
