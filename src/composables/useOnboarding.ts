// Recorrido inicial (onboarding) de cada rol. Un solo estado para toda la app:
// lo abre solo <OnboardingTour> la primera vez en el dispositivo y, cuando el usuario
// quiera, el botón de Configuración o el panel del botón «?».
// Se recuerda por rol + usuario en localStorage: ff_onboarding_done_<rol>_<id> = 'done' | 'skipped'.
import { ref } from 'vue';
import { readGymAccount } from '@/utils/gymSession';

export type OnboardingRole = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST' | 'Member';
export const ONBOARDING_ROLES: readonly OnboardingRole[] = ['GYM_ACCOUNT', 'GYM_ADMIN', 'GYM_MANAGER', 'GYM_RECEPCIONIST', 'Member'];

/** El recorrido está abierto. */
export const onboardingOpen = ref(false);
/**
 * Al cerrar, volver al Inicio del rol. Solo cuando lo abrió el usuario (Configuración o «?»):
 * el recorrido navega por varias pantallas y no debe dejarlo en la última.
 */
export const onboardingReturnHome = ref(false);

export function activeOnboardingRole(): OnboardingRole | null {
  const raw = (sessionStorage.getItem('user_role') || '').trim();
  return (ONBOARDING_ROLES as readonly string[]).includes(raw) ? (raw as OnboardingRole) : null;
}

/** Identificador estable del usuario en sesión (id, o el correo si el backend no manda id). */
export function activeUserId(): string {
  const account = readGymAccount();
  for (const key of ['id', 'ID_Usuario', 'ID_Personal', 'ID_Staff', 'ID_Cliente', 'ID_Miembro', 'ID_Gimnasio', 'email']) {
    const value = account?.[key];
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '');
    }
  }
  return 'device';
}

export const onboardingKey = (role: string, id: string) => `ff_onboarding_done_${role}_${id}`;

export function isOnboardingDone(role = activeOnboardingRole(), id = activeUserId()): boolean {
  if (!role) return true;
  try {
    return localStorage.getItem(onboardingKey(role, id)) !== null;
  } catch {
    return true;
  }
}

function markOnboarding(state: 'done' | 'skipped'): void {
  const role = activeOnboardingRole();
  if (!role) return;
  try {
    localStorage.setItem(onboardingKey(role, activeUserId()), state);
  } catch {
    // Sin almacenamiento disponible: solo se cierra.
  }
}

/**
 * Abre el recorrido del rol actual. Configuración y el botón «?» lo abren a mano
 * (regresa al Inicio al terminar); el primer inicio pasa `{ returnHome: false }`.
 */
export function openOnboarding(options: { returnHome?: boolean } | Event = {}): void {
  if (!activeOnboardingRole()) return;
  // Si se usa directo como @click, llega el evento: cuenta como apertura manual.
  const returnHome = options instanceof Event ? true : options.returnHome ?? true;
  onboardingReturnHome.value = returnHome;
  onboardingOpen.value = true;
}

/** Cierra el recorrido y deja registrado que ya se vio (terminado u omitido). */
export function closeOnboarding(state: 'done' | 'skipped'): void {
  markOnboarding(state);
  onboardingOpen.value = false;
}
