// Preferencias del menú móvil (< 900 px), por rol y solo en este dispositivo:
//  - mode:   'bottom' → barra inferior · 'drawer' → menú lateral (la parte inferior queda libre).
//  - hidden: la barra inferior está oculta (se muestra de nuevo con la pestaña del borde).
// Un solo estado reactivo por rol: el encabezado, la barra, el menú lateral y
// Configuración ven el mismo valor al instante. Otras pestañas se sincronizan con `storage`.
import { computed, reactive } from 'vue';

export type MobileNavMode = 'bottom' | 'drawer';
export type MobileNavScope = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST' | 'member';

interface ScopeState { mode: MobileNavMode; hidden: boolean }

const keyMode = (scope: string) => `mobile-nav-mode-${scope}`;
const keyHidden = (scope: string) => `mobile-nav-hidden-${scope}`;

const normalizeMode = (value: unknown): MobileNavMode => (value === 'drawer' ? 'drawer' : 'bottom');

const read = (scope: string): ScopeState => {
  try {
    return {
      mode: normalizeMode(localStorage.getItem(keyMode(scope))),
      hidden: localStorage.getItem(keyHidden(scope)) === '1',
    };
  } catch {
    return { mode: 'bottom', hidden: false };
  }
};

const store = reactive<Record<string, ScopeState>>({});

const ensure = (scope: string): ScopeState => {
  if (!store[scope]) store[scope] = read(scope);
  return store[scope];
};

const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Almacenamiento lleno o bloqueado: la preferencia vive solo en memoria.
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (!event.key?.startsWith('mobile-nav-')) return;
    for (const scope of Object.keys(store)) Object.assign(store[scope]!, read(scope));
  });
}

/** Preferencias reactivas del menú móvil de un rol. */
export function useMobileNavPrefs(scope: MobileNavScope | string) {
  const state = ensure(scope);

  const mode = computed<MobileNavMode>({
    get: () => state.mode,
    set: (value) => {
      state.mode = normalizeMode(value);
      write(keyMode(scope), state.mode);
      // Al cambiar de modo la barra vuelve a mostrarse (no "desaparece" el menú).
      state.hidden = false;
      write(keyHidden(scope), null);
    },
  });

  const hidden = computed<boolean>({
    get: () => state.mode === 'bottom' && state.hidden,
    set: (value) => {
      state.hidden = !!value;
      write(keyHidden(scope), state.hidden ? '1' : null);
    },
  });

  /** La parte inferior está libre: menú lateral o barra oculta. */
  const bottomFree = computed(() => state.mode === 'drawer' || state.hidden);

  return {
    mode,
    hidden,
    bottomFree,
    setMode: (value: MobileNavMode) => { mode.value = value; },
    toggleHidden: () => { hidden.value = !hidden.value; },
  };
}

/**
 * Marca <html> cuando la parte inferior está libre, para que elementos globales fuera
 * del panel (el botón «?» de ayuda) bajen a la esquina. Ver assets/design/polish.css.
 */
export function syncBottomFreeFlag(free: boolean): void {
  if (typeof document === 'undefined') return;
  if (free) document.documentElement.setAttribute('data-mobile-nav-free', '');
  else document.documentElement.removeAttribute('data-mobile-nav-free');
}
