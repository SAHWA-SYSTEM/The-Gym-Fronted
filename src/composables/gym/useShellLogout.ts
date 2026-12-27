// Cierre de sesión del panel. El endpoint Web Push viaja al backend, que revoca el token.
// En un equipo marcado como compartido (utils/equipoCompartido) también pide push_desvincular:
// el dispositivo queda en modo "solo avisos generales" (sin usuario ni rol). La suscripción del
// navegador se conserva en ambos casos.
import { useRouter } from 'vue-router';
import { getCurrentPushEndpoint } from '@/composables/useWebPush';
import { SHELL_API_BASE, shellToken } from './gymShellSession';
import { peticionLogout } from '@/utils/equipoCompartido';
import { invalidarCompartido } from '@/utils/peticionCompartida';

const SESSION_KEYS = [
  'auth_token', 'token', 'access_token', 'gym_token', 'member_token',
  'GYM_ACCOUNT_token', 'GYM_ADMIN_token', 'GYM_MANAGER_token', 'GYM_RECEPCIONIST_token', 'GYM_COACH_token',
  'gymAccountToken', 'user_role', 'gym_account', 'gymAccount', 'user',
  'selected_sede_id', 'sede_id', 'member_sede_id', 'member_checkout_session',
  'coach_sede_id', 'coach_prefs', 'coach_inicio_aplicado', 'last_activity_timestamp',
];

const limpiarPiiLocal = () => {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('sahwa_body_calc_history_') || k.startsWith('sahwa_nutrition_'))) {
        localStorage.removeItem(k);
      }
    }
  } catch { /* ignorar */ }
};

export function useShellLogout(role: string, beforeLeave: () => void) {
  const router = useRouter();
  let loggingOut = false;

  const logout = async () => {
    if (loggingOut) return;
    loggingOut = true;
    const token = shellToken(role);
    const pushEndpoint = await getCurrentPushEndpoint().catch(() => null);
    try {
      if (token && SHELL_API_BASE) {
        const res = await fetch(`${SHELL_API_BASE}/api/auth/logout`, peticionLogout(token, pushEndpoint));
        if (!res.ok) console.warn('No se pudo cerrar la sesión en el servidor.');
      }
    } catch {
      // Sin detalles en consola: la sesión local se borra igual.
      console.warn('No se pudo cerrar la sesión en el servidor.');
    } finally {
      invalidarCompartido();
      beforeLeave();
      SESSION_KEYS.forEach((key) => {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      });
      limpiarPiiLocal();
      localStorage.removeItem(`${role}-selected-gym`);
      loggingOut = false;
      await router.replace({ name: 'login' });
    }
  };

  return { logout };
}
