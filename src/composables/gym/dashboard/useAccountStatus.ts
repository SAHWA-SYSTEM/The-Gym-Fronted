// Estado de la suscripción del GIMNASIO propietario (los 4 roles solo lo consultan).
// Nunca se deduce del horario, la sede ni los ingresos.
import { computed, onMounted, onUnmounted, ref, type ComputedRef } from 'vue';
import type { GymRoleKey } from '@/utils/gymSession';
import { dashRequest } from './dashboardApi';
import type { DashText } from './useDashLang';

export type BillingStatus = 'active' | 'pending' | 'blocked' | 'unknown';

export function useAccountStatus(role: GymRoleKey, t: ComputedRef<DashText>, tx: (es: string, en: string) => string) {
  const billingStatus = ref<BillingStatus>('unknown');
  let seq = 0;
  let timer: number | null = null;

  const refresh = async () => {
    const current = ++seq;
    try {
      const data = await dashRequest(role, '/api/auth/estado-cuenta');
      const cuenta = data?.cuenta;
      if (!cuenta || typeof cuenta.activo !== 'boolean') throw new Error('Estado de cuenta invalido');
      if (current !== seq) return;
      const estado = String(cuenta.estado || '').toLowerCase();
      billingStatus.value = cuenta.activo ? 'active' : estado.includes('pendiente') ? 'pending' : 'blocked';
    } catch (error) {
      if (current === seq) {
        billingStatus.value = 'unknown';
        console.warn('No fue posible consultar la suscripcion del gimnasio:', error);
      }
    }
  };

  const billingText = computed(() => {
    switch (billingStatus.value) {
      case 'active': return t.value.cuentaCorriente || tx('Cuenta al Corriente', 'Account in good standing');
      case 'pending': return t.value.pendientePago || tx('Pago pendiente', 'Payment pending');
      case 'blocked': return t.value.bloqueadoPago || tx('Cuenta suspendida', 'Account suspended');
      default: return tx('Estado no disponible', 'Status unavailable');
    }
  });

  const onFocus = () => void refresh();
  const onVisible = () => {
    if (document.visibilityState === 'visible') void refresh();
  };

  onMounted(() => {
    void refresh();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 60000);
  });
  onUnmounted(() => {
    seq++;
    if (timer !== null) window.clearInterval(timer);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisible);
  });

  return { billingStatus, billingText, refresh };
}
