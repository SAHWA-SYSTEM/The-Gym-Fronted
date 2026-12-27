// Utilidades de sesión compartidas por el contenedor de los paneles GYM.

export const SHELL_API_BASE = String(import.meta.env.VITE_API_URL || '')
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

/** Token del panel con las mismas claves que leían los Heading originales. */
export function shellToken(role: string): string {
  const keys = ['auth_token', 'token', 'access_token', 'gym_token', `${role}_token`, 'gymAccountToken'];
  for (const store of [sessionStorage, localStorage]) {
    for (const key of keys) {
      const value = store.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
  }
  return '';
}

/** Sucursal para consultas: la activa o la primera que traiga la sesión. */
export function shellSedeId(activeId: number): number | null {
  const stored = activeId || Number(sessionStorage.getItem('selected_sede_id') || 0);
  if (Number.isSafeInteger(stored) && stored > 0) return stored;
  for (const key of ['user', 'gym_account']) {
    for (const storage of [sessionStorage, localStorage]) {
      try {
        const raw = JSON.parse(storage.getItem(key) || '{}');
        const user = raw.usuario || raw.user || raw;
        const id = Number(user.ID_Sede || user.id_sede || user.sede_id || user.sedes?.[0]?.ID_Sede);
        if (Number.isSafeInteger(id) && id > 0) return id;
      } catch {
        // Sin información de sede en esta clave
      }
    }
  }
  return null;
}
