// Sucursal activa de los paneles GYM.
// - 'switch' (propietario y administrador): elige entre sus sucursales.
// - 'static' (gerente y recepción): muestra la sucursal asignada.
// Mantiene las mismas claves (selected_sede_id) y eventos
// (sahwa:branch-changed, sede-changed) que usaban los Heading.
import { computed, ref } from 'vue';

export interface GymBranch {
  ID_Sede: number | string;
  Sede_Colonia?: string;
  [key: string]: unknown;
}

const SEDE_KEY = 'selected_sede_id';

function readBranches(): GymBranch[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem('gym_account') || '{}');
    const user = raw?.usuario || raw?.user || raw || {};
    if (Array.isArray(user.sedes)) return user.sedes;
    if (Array.isArray(raw?.sedes)) return raw.sedes;
  } catch {
    // Sesión sin JSON válido
  }
  return [];
}

function storeSede(id: string): void {
  sessionStorage.setItem(SEDE_KEY, id);
  localStorage.setItem(SEDE_KEY, id);
}

export function useGymBranch(mode: 'switch' | 'static') {
  const branches = ref<GymBranch[]>(readBranches());
  const current = ref<GymBranch | null>(null);

  const pick = (): GymBranch | null => {
    const stored = sessionStorage.getItem(SEDE_KEY);
    return branches.value.find((b) => String(b.ID_Sede) === stored) || branches.value[0] || null;
  };
  current.value = pick();

  const canSwitch = computed(() => mode === 'switch');
  const branchId = computed(() => (current.value ? Number(current.value.ID_Sede) : 0));
  const branchName = computed(() =>
    current.value?.Sede_Colonia || (mode === 'switch' ? 'Sin sucursales' : 'Sin sucursal asignada'),
  );

  /**
   * Relee la sesión y corrige la sucursal guardada si ya no es válida.
   * Devuelve true cuando la corrigió (el llamador avisa al resto de la app).
   */
  const sync = (): boolean => {
    branches.value = readBranches();
    const stored = sessionStorage.getItem(SEDE_KEY);
    current.value = pick();
    const validId = current.value ? String(current.value.ID_Sede) : '';
    if (mode === 'static') {
      if (validId) storeSede(validId);
      return false;
    }
    if (validId && validId !== stored) {
      storeSede(validId);
      return true;
    }
    if (!validId) {
      sessionStorage.removeItem(SEDE_KEY);
      localStorage.removeItem(SEDE_KEY);
    }
    return false;
  };

  const selectBranch = (branch: GymBranch): boolean => {
    if (mode !== 'switch') return false;
    if (!branch?.ID_Sede || !branches.value.some((b) => String(b.ID_Sede) === String(branch.ID_Sede))) return false;
    current.value = branch;
    storeSede(String(branch.ID_Sede));
    window.dispatchEvent(new Event('sahwa:branch-changed'));
    window.dispatchEvent(new CustomEvent('sede-changed', { detail: { id: Number(branch.ID_Sede), sede: branch } }));
    return true;
  };

  return { branches, current, branchId, branchName, canSwitch, sync, selectBranch };
}
