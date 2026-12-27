/**
 * Freno compartido de las peticiones de notificaciones y de Web Push.
 *
 * GymShell se monta de nuevo en cada pantalla del staff (va dentro de cada Heading). Sin
 * este freno, cada navegación, cada regreso a la pestaña, el panel y PushPrompt pedían su
 * propia sincronización y consultaban de nuevo el estado del push. Eso sumaba ráfagas que
 * terminaban en 429. El estado vive a nivel de módulo, así que sobrevive a los remontajes.
 */

const SYNC_MIN_MS = 45_000;

/** Clave de un usuario del gimnasio en una sede (el token distingue usuario y rol). */
export const claveSyncGym = (sede: number | string, token: string) =>
  `gym:${sede}:${String(token).replace(/^Bearer\s+/i, '').slice(-8)}`;
/** Clave de un socio. */
export const claveSyncMember = (token: string) =>
  `member:${String(token).replace(/^Bearer\s+/i, '').slice(-8)}`;
const ESTADO_MIN_MS = 5 * 60_000;

const ultimaSync = new Map<string, number>();
const syncEnCurso = new Map<string, Promise<void>>();

/**
 * Ejecuta `tarea` (POST …/notificaciones/sincronizar) como mucho una vez cada 45 s por
 * clave (rol + sede). Si ya hay una en curso, devuelve esa misma promesa. Con force se
 * salta solo el intervalo, no la deduplicación.
 */
export function sincronizarUnaVez(clave: string, tarea: () => Promise<void>, force = false): Promise<void> {
  const enCurso = syncEnCurso.get(clave);
  if (enCurso) return enCurso;
  const ultima = ultimaSync.get(clave) ?? 0;
  if (!force && Date.now() - ultima < SYNC_MIN_MS) return Promise.resolve();

  const p = tarea()
    .then(() => { ultimaSync.set(clave, Date.now()); })
    .finally(() => { syncEnCurso.delete(clave); });
  syncEnCurso.set(clave, p);
  return p;
}

interface EstadoCache { enabled: boolean; at: number }
const estadoPush = new Map<string, EstadoCache>();
const estadoEnCurso = new Map<string, Promise<boolean>>();

/** Igual que sincronizarUnaVez, pero para POST …/push/estado: guarda el resultado 5 min. */
export function estadoPushCacheado(clave: string, consulta: () => Promise<boolean>, force = false): Promise<boolean> {
  const enCurso = estadoEnCurso.get(clave);
  if (enCurso) return enCurso;
  const previo = estadoPush.get(clave);
  if (!force && previo && Date.now() - previo.at < ESTADO_MIN_MS) return Promise.resolve(previo.enabled);

  const p = consulta()
    .then((enabled) => {
      estadoPush.set(clave, { enabled, at: Date.now() });
      return enabled;
    })
    .finally(() => { estadoEnCurso.delete(clave); });
  estadoEnCurso.set(clave, p);
  return p;
}

/** Guarda el estado que se acaba de fijar (al suscribir), sin volver a preguntarlo. */
export function recordarEstadoPush(clave: string, enabled: boolean): void {
  estadoPush.set(clave, { enabled, at: Date.now() });
}

/** Al activar o desactivar el push, el estado cacheado deja de valer. */
export function olvidarEstadoPush(): void {
  estadoPush.clear();
}

/** Al cerrar sesión, el siguiente usuario empieza sin caché. */
export function reiniciarNotificacionesGate(): void {
  ultimaSync.clear();
  estadoPush.clear();
}
