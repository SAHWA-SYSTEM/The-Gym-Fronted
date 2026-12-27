/**
 * "Equipo compartido" (PC de recepción, tablet del mostrador…).
 *
 * Es una propiedad del DISPOSITIVO, no de la sesión: se guarda en localStorage y sobrevive a los
 * cierres de sesión. Al cerrar sesión (a mano o por inactividad) en un equipo marcado, el backend
 * desvincula la suscripción Web Push del usuario (push_desvincular=true): el equipo deja de recibir
 * sus avisos de cobros, clientes, etc. y solo conserva los avisos generales de la sucursal.
 * Sin la marca se conserva el comportamiento anterior: el push sigue llegando en segundo plano.
 */

const CLAVE = 'ff_equipo_compartido'

export function esEquipoCompartido(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

export function marcarEquipoCompartido(compartido: boolean): void {
  try {
    if (compartido) localStorage.setItem(CLAVE, '1')
    else localStorage.removeItem(CLAVE)
  } catch {
    // Almacenamiento bloqueado (modo privado estricto): se ignora.
  }
}

/**
 * Cabeceras y cuerpo de POST /api/auth/logout. Envía el endpoint push del navegador y, si el equipo
 * es compartido, push_desvincular=true. Usado por todos los cierres de sesión (shell, gymSession, inactividad).
 */
export function peticionLogout(token: string, pushEndpoint: string | null): RequestInit {
  const cuerpo: Record<string, unknown> = {}
  if (pushEndpoint) {
    cuerpo.push_endpoint = pushEndpoint
    if (esEquipoCompartido()) cuerpo.push_desvincular = true
  }
  const conCuerpo = Object.keys(cuerpo).length > 0
  return {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.replace(/^Bearer\s+/i, '')}`,
      Accept: 'application/json',
      ...(conCuerpo ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(conCuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  }
}
