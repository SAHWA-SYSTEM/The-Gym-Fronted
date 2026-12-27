// Contexto que GymShell comparte con sus piezas (barra de escritorio, barra
// móvil, hojas y diálogos), para no reenviar las mismas props por cada nivel.
import { inject, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import type { GymBranch } from '@/composables/gym/useGymBranch';
import type { useMobileNavPrefs } from '@/composables/useMobileNavPrefs';
import type { ShellGroup, ShellNav } from './shellNav';

export type ShellModal = 'qr' | 'website';
export type ShellSheet = string | null;

export interface ShellContext {
  nav: ShellNav;
  label: (key: string, es: string, en: string) => string;
  t: ComputedRef<Record<string, string>>;
  branches: Ref<GymBranch[]>;
  branchName: ComputedRef<string>;
  branchId: ComputedRef<number>;
  canSwitch: ComputedRef<boolean>;
  selectBranch: (branch: GymBranch) => void;
  unread: ComputedRef<number>;
  badge: ComputedRef<string>;
  openNotifications: () => void;
  userName: ComputedRef<string>;
  userInitials: ComputedRef<string>;
  /** Foto de quien inició sesión; null = se muestran sus iniciales. */
  userPhoto: ComputedRef<string | null>;
  activeTab: ComputedRef<string>;
  sheet: Ref<ShellSheet>;
  toggleSheet: (name: string) => void;
  closeSheet: () => void;
  openModal: (name: ShellModal) => void;
  groupActive: (group: ShellGroup) => boolean;
  logout: () => Promise<void>;
  /** Modo del menú móvil (barra inferior / menú lateral) y barra oculta. */
  mobileNav: ReturnType<typeof useMobileNavPrefs>;
  drawerOpen: Ref<boolean>;
  toggleDrawer: () => void;
  closeDrawer: () => void;
}

export const SHELL_KEY: InjectionKey<ShellContext> = Symbol('gym-shell');

export function useShell(): ShellContext {
  const ctx = inject(SHELL_KEY);
  if (!ctx) throw new Error('useShell() debe usarse dentro de <GymShell>.');
  return ctx;
}
