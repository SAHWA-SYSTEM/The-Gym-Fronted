// Estado abierto/cerrado de hoy y su cambio manual con confirmación (Propietario y Admin).
import { onBeforeUnmount, ref, watch } from 'vue';
import type { GymRoleKey } from '@/utils/gymSession';
import { dashRequest } from './dashboardApi';

export type GymNextState = 'abierto' | 'cerrado';

export interface GymOpenInfo { abierto?: boolean; motivo?: string; apertura?: string; cierre?: string }

export function useGymOpenState(role: GymRoleKey, sedeId: () => number) {
  const isOpen = ref(false);
  const info = ref<GymOpenInfo | null>(null);
  const loadError = ref('');
  const pending = ref<GymNextState | null>(null);
  const saving = ref(false);
  const saveError = ref('');

  const load = async () => {
    try {
      const data = await dashRequest(role, `/api/gym/estado?sede_id=${sedeId()}`);
      info.value = data.estado || null;
      isOpen.value = !!data.estado?.abierto;
      loadError.value = '';
    } catch (error) {
      info.value = null;
      isOpen.value = false;
      loadError.value = (error as Error)?.message || 'No se pudo consultar el estado del gimnasio.';
    }
  };

  /** Abre la confirmación con el estado contrario al actual. */
  const request = () => {
    if (saving.value) return;
    saveError.value = '';
    pending.value = isOpen.value ? 'cerrado' : 'abierto';
  };

  const cancel = () => {
    if (!saving.value) pending.value = null;
  };

  const confirm = async () => {
    const next = pending.value;
    if (!next || saving.value) return;
    saving.value = true;
    saveError.value = '';
    try {
      const id = sedeId();
      const data = await dashRequest(role, `/api/gym/estado?sede_id=${id}`, {
        method: 'PUT',
        body: { sede_id: id, estado: next, motivo: 'Cambio manual desde Dashboard' },
      });
      info.value = data.estado;
      isOpen.value = !!data.estado?.abierto;
      loadError.value = '';
      pending.value = null;
    } catch (error) {
      saveError.value = (error as Error)?.message || 'No se pudo actualizar el estado.';
    } finally {
      saving.value = false;
    }
  };

  const onEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') cancel();
  };
  watch(pending, (value) => {
    if (value) window.addEventListener('keydown', onEscape);
    else window.removeEventListener('keydown', onEscape);
  });
  onBeforeUnmount(() => window.removeEventListener('keydown', onEscape));

  return { isOpen, info, loadError, pending, saving, saveError, load, request, cancel, confirm };
}
