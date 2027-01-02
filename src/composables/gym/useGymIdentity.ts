// Nombre e iniciales del usuario del panel.
// Propietario: nombre consultado en /api/gym/perfil (con respaldo en sesión).
// Resto de roles: nombre guardado en la sesión.
import { computed, onMounted, onUnmounted, ref, type Ref } from 'vue';
import { usarRegion } from '@/utils/region';
import { obtenerCompartido } from '@/utils/peticionCompartida';
import { SHELL_API_BASE, shellToken } from './gymShellSession';

/** Perfil del propietario. La cabecera y el Inicio lo piden a la vez al entrar: comparten la misma consulta mientras está en curso. */
export const perfilPropietario = (token: string, sede: number): Promise<any> => {
  const query = sede > 0 ? `?sede_id=${encodeURIComponent(sede)}` : '';
  return obtenerCompartido(`gym-perfil:${token}:${sede}`, async () => {
    const res = await fetch(`${SHELL_API_BASE}/api/gym/perfil${query}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || `Error HTTP ${res.status}`);
    return data;
  }, 0);
};

const clean = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim().replace(/\s+/gu, ' ') : '';

function sessionUser(): Record<string, any> {
  try {
    const raw = JSON.parse(sessionStorage.getItem('gym_account') || '{}');
    return raw.usuario || raw.user || raw || {};
  } catch {
    return {};
  }
}

function ownerNameFromSession(): string {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['gym_account', 'user', 'auth', 'session']) {
      try {
        const raw = JSON.parse(store.getItem(key) || 'null');
        const account = raw?.usuario || raw?.user || raw;
        const name = clean(account?.Nombre_Propietario ?? account?.nombrePropietario ?? account?.nombre_propietario);
        if (name) return name;
      } catch {
        // JSON inválido
      }
    }
  }
  return '';
}

export function useGymIdentity(options: {
  role: string;
  loadsOwnerName: boolean;
  defaultName: string;
  branchId: Ref<number>;
}) {
  const ownerName = ref('');
  let requestVersion = 0;

  const name = computed(() => {
    if (options.loadsOwnerName) return ownerName.value;
    const u = sessionUser();
    return clean(u.nombre || u.Nombre || u.propietario) || options.defaultName;
  });

  const initials = computed(() => {
    const words = name.value.split(' ').filter(Boolean);
    if (!words.length) return '—';
    return words
      .slice(0, 2)
      .map((w) => Array.from(w)[0] || '')
      .join('')
      .toLocaleUpperCase('es-MX');
  });

  const loadOwnerName = async () => {
    if (!options.loadsOwnerName) return;
    const current = ++requestVersion;
    const token = shellToken(options.role);
    if (!token) {
      ownerName.value = '';
      return;
    }
    const sede = Number(sessionStorage.getItem('selected_sede_id') || options.branchId.value || 0);
    try {
      const data = await perfilPropietario(token, sede);
      if (current !== requestVersion) return;
      usarRegion(data);
      ownerName.value = clean(
        data?.perfil?.nombrePropietario ?? data?.perfil?.Nombre_Propietario ?? data?.nombrePropietario ?? data?.Nombre_Propietario,
      );
    } catch (error) {
      if (current !== requestVersion) return;
      ownerName.value = ownerNameFromSession();
      console.warn('No se pudo consultar el nombre del propietario:', error);
    }
  };

  const onProfileUpdated = () => { void loadOwnerName(); };
  const onVisible = () => {
    if (document.visibilityState === 'visible') void loadOwnerName();
  };

  onMounted(() => {
    if (!options.loadsOwnerName) return;
    void loadOwnerName();
    window.addEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    document.addEventListener('visibilitychange', onVisible);
  });

  onUnmounted(() => {
    requestVersion++;
    window.removeEventListener('sahwa:gym-profile-updated', onProfileUpdated);
    document.removeEventListener('visibilitychange', onVisible);
  });

  return { name, initials };
}
