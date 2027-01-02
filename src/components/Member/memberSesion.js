import { reactive } from 'vue';
import { obtenerCompartido } from '@/utils/peticionCompartida';

export const sesionMiembro = reactive({ cargando: false, error: '', miembro: null, gimnasio: null });
let solicitud = null;
const apiBase = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

// Sede que el miembro eligió en el menú de la cabecera. Se envía en X-Sede-Id y el backend la prioriza.
export function sedeElegidaMiembro() {
  try { return localStorage.getItem('member_sede_id') || ''; } catch { return ''; }
}
export function elegirSedeMiembro(id) {
  try { localStorage.setItem('member_sede_id', String(id)); } catch { /* sin almacenamiento */ }
}

// Claves de sesión que se borran al cerrar sesión o cuando el token caduca (401).
const CLAVES_SESION = ['auth_token', 'token', 'access_token', 'member_token', 'user_role', 'gym_account', 'user', 'selected_sede_id', 'member_sede_id', 'last_activity_timestamp'];

export function tokenMiembro() {
  // El router y el login solo usan sessionStorage.auth_token: es la fuente principal. Las otras claves
  // quedan como respaldo de versiones viejas de la app, pero nunca por encima del token vigente.
  const principal = sessionStorage.getItem('auth_token');
  if (principal) return principal.replace(/^Bearer\s+/i, '');
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['token', 'access_token', 'member_token']) {
      const t = store.getItem(key);
      if (t) return t.replace(/^Bearer\s+/i, '');
    }
  }
  return '';
}

/** Borra todo rastro de la sesión del miembro en este navegador (incluida la sede elegida). */
export function borrarSesionLocalMiembro() {
  for (const k of CLAVES_SESION) {
    try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch { /* sin almacenamiento */ }
  }
  limpiarSesionMiembro();
}

let redirigiendo = false;
function sesionCaducada() {
  if (redirigiendo) return;
  redirigiendo = true;
  borrarSesionLocalMiembro();
  const actual = `${window.location.pathname}${window.location.search}`;
  const destino = actual.startsWith('/Member') ? `/login?redirect=${encodeURIComponent(actual)}` : '/login';
  // Recarga completa: limpia estado en memoria (Pinia/refs) de la sesión anterior.
  window.location.assign(destino);
}

export async function solicitudMiembro(path, options = {}) {
  const token = tokenMiembro();
  if (!token) throw new Error('Sesión no disponible. Inicia sesión nuevamente.');
  const esJsonString = typeof options.body === 'string';
  const res = await fetch(`${apiBase}${path}`, {
    ...options,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(esJsonString ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...(sedeElegidaMiembro() ? { 'X-Sede-Id': sedeElegidaMiembro() } : {}),
      ...(options.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) {
    // Token revocado o caducado (p. ej. cambio de contraseña en otro dispositivo): volver al login
    // en lugar de dejar cada vista con "Unauthenticated".
    sesionCaducada();
    throw Object.assign(new Error('Tu sesión caducó. Inicia sesión nuevamente.'), { status: 401, errors: {} });
  }
  if (!res.ok) {
    // Se conservan status y errores por campo (422) para que los formularios marquen el campo exacto;
    // data lleva el cuerpo (p. ej. 402 requiere_pago con la cuota), nunca trazas: el backend no las envía.
    const primerError = json.errors && typeof json.errors === 'object' ? Object.values(json.errors).flat()[0] : '';
    throw Object.assign(new Error(primerError || json.message || `Error HTTP ${res.status}`), { status: res.status, errors: json.errors || {}, data: json });
  }
  return json;
}

/** Inicio del socio. La cabecera y el Inicio lo piden a la vez al entrar: comparten la misma consulta mientras está en curso. */
export const dashboardMiembro = () =>
  obtenerCompartido(`member-dashboard:${tokenMiembro()}:${sedeElegidaMiembro()}`, () => solicitudMiembro('/api/member/dashboard'), 0);

export async function cargarSesionMiembro(forzar = false) {
  if (solicitud) return solicitud;
  if (!forzar && sesionMiembro.miembro && sesionMiembro.gimnasio) return sesionMiembro;
  sesionMiembro.cargando = true;
  sesionMiembro.error = '';
  solicitud = dashboardMiembro()
    .then(datos => {
      sesionMiembro.miembro = datos.cliente || datos.miembro || null;
      sesionMiembro.gimnasio = datos.gimnasio || null;
      return sesionMiembro;
    })
    .catch(e => { sesionMiembro.error = e.message || 'No fue posible consultar los datos'; throw e; })
    .finally(() => { sesionMiembro.cargando = false; solicitud = null; });
  return solicitud;
}

export function limpiarSesionMiembro() {
  sesionMiembro.miembro = null;
  sesionMiembro.gimnasio = null;
  sesionMiembro.error = '';
}