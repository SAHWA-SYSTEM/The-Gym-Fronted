<script setup lang="ts">
// Contenedor común de todos los paneles (propietario, administrador, gerente, recepción,
// entrenador y socio): navegación, sucursal, notificaciones, QR, instalar app y cierre de sesión.
// Cada HeadingGYM_<ROL>.vue (y el layout del entrenador) lo envuelve, así las páginas
// que los usan no cambian. Lo que depende de /api/gym/* se apaga con nav.features.
import { computed, defineAsyncComponent, onMounted, onUnmounted, provide, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { uiLang } from '@/composables/useUiLang';
import { useMemberShell } from '@/composables/gym/useMemberShell';
// @ts-ignore: módulo JS sin tipos
import { borrarSesionLocalMiembro } from '@/components/Member/memberSesion.js';
import { AVISOS_PUSH } from '@/config/funciones';
import { useGymBranch, type GymBranch } from '@/composables/gym/useGymBranch';
import { useMemberNotifications } from '@/composables/gym/useMemberNotifications';
import { useGymNotifications, type ShellNotification } from '@/composables/gym/useGymNotifications';
import type { useCoachShell } from '@/composables/gym/useCoachShell';
import { useGymIdentity } from '@/composables/gym/useGymIdentity';
import { useShellLang } from '@/composables/gym/useShellLang';
import { useShellLogout } from '@/composables/gym/useShellLogout';
import { buildShellNav, isGroupActive, resolveActiveTab, type ShellGroup, type ShellRoleKey } from './shellNav';
import { SHELL_KEY, type ShellModal } from './shellContext';
import ShellDesktopBar from './ShellDesktopBar.vue';
import ShellMobileTop from './ShellMobileTop.vue';
import ShellBottomNav from './ShellBottomNav.vue';
import ShellSheet from './ShellSheet.vue';
import ShellDrawer from './ShellDrawer.vue';
import { syncBottomFreeFlag, useMobileNavPrefs } from '@/composables/useMobileNavPrefs';
import { iniciarRevelado } from '@/utils/revelar';
import './shell.css';

// Nada de esto se ve al entrar: se descarga después de la primera imagen y solo lo del rol activo.
const NotificationsPanel = defineAsyncComponent(() => import('@/components/GYM/Notifications/GymNotificationsPanel.vue'));
const CoachNotificaciones = defineAsyncComponent(() => import('@/components/GYM_COACH/CoachNotificaciones.vue'));
const MemberNotificationsPanel = defineAsyncComponent(() => import('@/components/Member/Notifications/MemberNotificationsPanel.vue'));
const MemberQrDialog = defineAsyncComponent(() => import('./MemberQrDialog.vue'));
const ShellQrDialog = defineAsyncComponent(() => import('./ShellQrDialog.vue'));
const PushPrompt = defineAsyncComponent(() => import('@/pwa/PushPrompt.vue'));

/** `coach`: datos del entrenador, que crea su layout; así los demás roles no descargan el código del entrenador. */
const props = defineProps<{ role: ShellRoleKey; coach?: ReturnType<typeof useCoachShell> }>();

const route = useRoute();
const nav = buildShellNav(props.role);

/* Entrada animada de las tarjetas en todas las pantallas del rol. */
const contenido = ref<HTMLElement | null>(null);
let pararRevelado = () => {};
onMounted(() => { if (contenido.value) pararRevelado = iniciarRevelado(contenido.value); });
onUnmounted(() => pararRevelado());

const { t, label } = useShellLang(nav.langKey);
const isMember = props.role === 'Member';
const memberQrOpen = ref(false);
// El entrenador toma sede, nombre y sus notificaciones (clases y socios sin venir) de /api/coach/resumen.
const coach = props.coach ?? null;
// El socio: /api/member/* (sedes, nombre, apariencia y su QR de acceso).
const member = isMember ? useMemberShell(() => { memberQrOpen.value = true; }) : null;
const branch = coach ? coach.branch : member ? member.branch : useGymBranch(nav.branchMode);
const sinNotificaciones = () => {
  const items = ref<ShellNotification[]>([]);
  const nada = () => {};
  return { items, unread: computed(() => 0), refreshForBranch: nada, reset: nada, replace: nada, markRead: nada, toggleRead: nada, remove: nada };
};
const notificacionesCoach = () => {
  const n = coach!.notificaciones;
  return { ...sinNotificaciones(), items: n.items as unknown as Ref<ShellNotification[]>, unread: n.unread, markRead: n.markRead, toggleRead: n.toggleRead, remove: n.remove };
};
const notes = isMember ? useMemberNotifications() : coach ? notificacionesCoach() : nav.features.notifications ? useGymNotifications(props.role, branch.branchId) : sinNotificaciones();
const identity = coach ? coach.identity : member ? member.identity : useGymIdentity({
  role: props.role,
  loadsOwnerName: nav.loadsOwnerName,
  defaultName: nav.defaultName,
  branchId: branch.branchId,
});

/* ---------- Hojas, diálogos y panel de notificaciones ---------- */
const sheet = ref<string | null>(null);
const modal = ref<ShellModal | null>(null);
const notificationsOpen = ref(false);

/* ---------- Menú móvil: barra inferior (ocultable) o menú lateral ---------- */
localStorage.removeItem(`${props.role}-nav-hidden`); // clave antigua, ya sin uso
const mobileNav = useMobileNavPrefs(nav.mobileScope || props.role);
const drawerOpen = ref(false);
const closeDrawer = () => { drawerOpen.value = false; };

const closeSheet = () => { sheet.value = null; };
const toggleSheet = (name: string) => {
  closeDrawer();
  sheet.value = sheet.value === name ? null : name;
};
const toggleDrawer = () => {
  closeSheet();
  drawerOpen.value = !drawerOpen.value;
};
const openModal = (name: ShellModal) => {
  closeSheet();
  closeDrawer();
  if (isMember && name === 'qr') { memberQrOpen.value = true; return; }
  modal.value = name;
};

watch([sheet, drawerOpen], ([s, d]) => { document.body.style.overflow = s || d ? 'hidden' : ''; });
watch(() => route.fullPath, () => { closeSheet(); closeDrawer(); notificationsOpen.value = false; });
watch(() => mobileNav.mode.value, closeDrawer);
watch(() => mobileNav.bottomFree.value, syncBottomFreeFlag, { immediate: true });

/* ---------- Sucursal ---------- */
const selectBranch = (b: GymBranch) => { branch.selectBranch(b); };
const onBranchChanged = () => {
  branch.sync();
  notes.refreshForBranch();
};

/* ---------- Sesión ---------- */
const { logout } = useShellLogout(props.role, () => {
  notes.reset();
  closeSheet();
  // Incluye member_sede_id: en un dispositivo compartido el siguiente socio no hereda la sede elegida.
  if (isMember) borrarSesionLocalMiembro();
});

const activeTab = computed(() => resolveActiveTab(nav, route.path));

provide(SHELL_KEY, {
  nav,
  label,
  t,
  branches: branch.branches,
  branchName: branch.branchName,
  branchId: branch.branchId,
  canSwitch: branch.canSwitch,
  selectBranch,
  unread: notes.unread,
  badge: computed(() => (notes.unread.value > nav.badgeMax ? `${nav.badgeMax}+` : String(notes.unread.value))),
  openNotifications: () => { notificationsOpen.value = true; },
  userName: identity.name,
  userInitials: identity.initials,
  userPhoto: computed(() => (coach ? coach.identity.foto.value : null)),
  activeTab,
  sheet,
  toggleSheet,
  closeSheet,
  openModal,
  groupActive: (g: ShellGroup) => isGroupActive(g, route.path),
  logout,
  mobileNav,
  drawerOpen,
  toggleDrawer,
  closeDrawer,
});

const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return;
  closeSheet();
  closeDrawer();
  modal.value = null;
  memberQrOpen.value = false;
};
const onResize = () => {
  if (window.innerWidth < 900) return;
  closeSheet();
  closeDrawer();
};

onMounted(() => {
  if (branch.sync()) window.dispatchEvent(new Event('sahwa:branch-changed'));
  window.addEventListener('sahwa:branch-changed', onBranchChanged);
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('resize', onResize);
  // Activa --ff-bottom-clear (tokens.css): los elementos fijos del contenido
  // (barras de guardado, avisos, botón «?») se colocan sobre la barra inferior.
  document.documentElement.setAttribute('data-shell-bar', '');
});

onUnmounted(() => {
  window.removeEventListener('sahwa:branch-changed', onBranchChanged);
  document.removeEventListener('keydown', onKeydown);
  window.removeEventListener('resize', onResize);
  document.body.style.overflow = '';
  syncBottomFreeFlag(false);
  document.documentElement.removeAttribute('data-shell-bar');
});
</script>

<template>
  <div class="gym-shell" :data-role="role">
    <ShellDesktopBar />
    <ShellMobileTop />

    <main
      ref="contenido"
      class="sh-main"
      :class="{ 'is-nav-collapsed': mobileNav.bottomFree.value, 'is-nav-drawer': mobileNav.mode.value === 'drawer' }"
    >
      <slot />
    </main>

    <ShellBottomNav v-if="mobileNav.mode.value === 'bottom'" v-model:hidden="mobileNav.hidden.value" />
    <ShellDrawer />
    <ShellSheet />
    <ShellQrDialog v-if="!isMember" v-model="modal" />
    <MemberQrDialog v-else v-model="memberQrOpen" />

    <MemberNotificationsPanel
      v-if="isMember"
      :is-open="notificationsOpen"
      :notifications="notes.items.value"
      @notifications-updated="notes.replace"
      @close="notificationsOpen = false"
    />
    <CoachNotificaciones
      v-else-if="coach"
      :key="uiLang"
      :is-open="notificationsOpen"
      :notifications="coach.notificaciones.items.value"
      :hoy="coach.notificaciones.hoy.value"
      :silenciados="coach.notificaciones.silenciados.value"
      :ocultas="coach.notificaciones.ocultas.value"
      :error="coach.notificaciones.error.value"
      @recargar="coach.notificaciones.recargar"
      @silenciar="coach.notificaciones.silenciar"
      @restaurar="coach.notificaciones.restaurar"
      @mark-read="coach.notificaciones.markRead"
      @toggle-read="coach.notificaciones.toggleRead"
      @delete-notifications="coach.notificaciones.remove"
      @close="notificationsOpen = false"
    />
    <NotificationsPanel
      v-else-if="nav.features.notifications"
      :is-open="notificationsOpen"
      :notifications="notes.items.value"
      @notifications-updated="notes.replace"
      @mark-read="notes.markRead"
      @toggle-read="notes.toggleRead"
      @delete-notifications="notes.remove"
      @close="notificationsOpen = false"
    />

    <!-- Web Push: sincroniza el dispositivo al entrar o invita a activar notificaciones -->
    <PushPrompt v-if="AVISOS_PUSH && nav.features.push" :scope="nav.pushScope" :coach="Boolean(coach)" />
  </div>
</template>
