import { traducir } from '@/i18n/traducir';
import { ref } from 'vue';
import { isNativeApp, registerAppServiceWorker } from '@/pwa/serviceWorker';
import { peticionLogout } from '@/utils/equipoCompartido';
import {
  canalNativo,
  endpointNativoActual,
  esPushNativo,
  obtenerTokenNativo,
  pedirPermisoNativo,
  permisoNativo,
  plataformaNativa,
  pushNativoListo,
  quitarRegistroNativo,
} from '@/native/pushNativo';
import {
  claveSyncGym,
  claveSyncMember,
  estadoPushCacheado,
  olvidarEstadoPush,
  recordarEstadoPush,
  sincronizarUnaVez,
} from '@/composables/notificacionesGate';

export type WebPushScope = 'gym' | 'member';
export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';
export type PushTone = 'idle' | 'ok' | 'warn' | 'error';

export interface UseWebPushOptions {
  scope: WebPushScope;
  /** Entrenador: sus rutas son /api/coach/push/* y su campana no se sincroniza (se arma al pedirla). */
  coach?: boolean;
  getToken: () => string;
  getSedeId?: () => number;
  getLang?: () => 'es' | 'en';
}

const API_BASE = String(import.meta.env.VITE_API_URL || '')
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

function isIosNonStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return !standalone;
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function vapidBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function uint8ArraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** El usuario apagó las notificaciones en este dispositivo: no reactivarlas solas al iniciar sesión. */
const OPT_OUT_KEY = 'ff-push-optout';

export function pushOptedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

function setPushOptOut(value: boolean): void {
  try {
    if (value) localStorage.setItem(OPT_OUT_KEY, '1');
    else localStorage.removeItem(OPT_OUT_KEY);
  } catch {
    // sin almacenamiento: solo dura la sesión actual
  }
}

async function getPushRegistration(): Promise<ServiceWorkerRegistration> {
  const reg = await registerAppServiceWorker();
  await navigator.serviceWorker.ready;
  return reg;
}

/**
 * Obtiene el endpoint Web Push activo del navegador sin solicitar permisos.
 */
export async function getCurrentPushEndpoint(): Promise<string | null> {
  // App nativa: el "endpoint" es 'fcm:<token>' / 'apns:<token>' (src/native/pushNativo.ts).
  if (esPushNativo()) return endpointNativoActual();
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) return null;
    const sub = await reg.pushManager.getSubscription();
    return sub?.endpoint || null;
  } catch {
    return null;
  }
}

/**
 * Cierra la sesión en el servidor (revoca el token). La suscripción push NO se cancela ni se
 * desliga, salvo en un equipo compartido (utils/equipoCompartido), donde se envía push_desvincular=true
 * y el backend deja el dispositivo solo con "avisos generales".
 * Así las notificaciones siguen llegando en segundo plano. Usado por el cierre por inactividad;
 * nunca tarda más de timeoutMs.
 */
export async function cerrarSesionEnServidor(token: string, timeoutMs = 2000): Promise<void> {
  if (!token || !API_BASE) return;
  const envio = (async () => {
    const pushEndpoint = await getCurrentPushEndpoint().catch(() => null);
    // En un equipo compartido también desvincula el push del usuario (utils/equipoCompartido).
    await fetch(`${API_BASE}/api/auth/logout`, { ...peticionLogout(token, pushEndpoint), keepalive: true });
  })().catch(() => {});
  await Promise.race([envio, new Promise((r) => setTimeout(r, timeoutMs))]);
}

/**
 * Cancela la suscripción local en el navegador (solo al apagar las notificaciones a mano;
 * al cerrar sesión se conserva para seguir recibiendo avisos generales)
 * (NO se usa al cerrar la pestaña ni por expiración de inactividad).
 */
export async function clearBrowserPushSubscription(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) return null;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return null;
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    return endpoint;
  } catch {
    return null;
  }
}

export function useWebPush(options: UseWebPushOptions) {
  // App Android/iOS con @capacitor/push-notifications: push nativo (FCM/APNs) en vez de Web Push.
  const nativo = esPushNativo();
  const supported = nativo || isWebPushSupported();
  const iosNeedsPwa = !nativo && isIosNonStandalone();
  const permission = ref<PushPermissionState>(
    nativo ? 'default' : supported ? (Notification.permission as PushPermissionState) : 'unsupported'
  );
  const enabled = ref(false);
  const busy = ref(false);
  const statusMessage = ref('');
  const statusTone = ref<PushTone>('idle');

  const isEn = () => (options.getLang ? options.getLang() === 'en' : false);
  const tx = (es: string, en: string) => (isEn() ? traducir(es, en) : es);

  const apiPrefix = options.scope === 'member' ? '/api/member' : options.coach ? '/api/coach' : '/api/gym';

  // La app (Capacitor) corre en un WebView sin PushManager: ahí se usa el push nativo. Este mensaje
  // solo aparece en un APK compilado sin el plugin o sin Firebase (google-services.json).
  const mensajeNoCompatible = () =>
    isNativeApp()
      ? tx(
          'Esta versión de la app todavía no puede recibir notificaciones. Actualiza SAHWA desde la tienda o instálala desde Chrome (Instalar app).',
          'This version of the app cannot receive notifications yet. Update SAHWA from the store or install it from Chrome (Install app).'
        )
      : iosNeedsPwa
        ? tx(
            'En iPhone/iPad, agrega SAHWA a la pantalla de inicio para activar notificaciones push.',
            'On iPhone/iPad, add SAHWA to your Home Screen to enable push notifications.'
          )
        : tx(
            'Tu navegador no admite notificaciones Web Push o requiere HTTPS.',
            'Your browser does not support Web Push notifications or requires HTTPS.'
          );

  const requestPushApi = async (subpath: string, payload?: Record<string, unknown>) => {
    const token = options.getToken();
    if (!token) {
      throw new Error(tx('Sesión no disponible. Inicia sesión nuevamente.', 'Session unavailable. Please sign in again.'));
    }

    const bodyPayload: Record<string, unknown> | undefined = payload
      ? {
          ...payload,
          ...(options.scope === 'gym' ? { sede_id: options.getSedeId ? options.getSedeId() : 0 } : {}),
        }
      : undefined;

    const url =
      options.scope === 'gym' && !payload && !subpath.includes('?')
        ? `${API_BASE}${apiPrefix}/push/${subpath}?sede_id=${options.getSedeId ? options.getSedeId() : 0}`
        : `${API_BASE}${apiPrefix}/push/${subpath}`;

    const res = await fetch(url, {
      method: payload ? 'POST' : 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(bodyPayload ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(bodyPayload ? { body: JSON.stringify(bodyPayload) } : {}),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(String((json as { message?: string }).message || `Error HTTP ${res.status}`));
    }
    return json as Record<string, any>;
  };

  const claveEstado = (endpoint: string) =>
    `${options.scope}:${options.getSedeId ? options.getSedeId() : 0}:${options.getToken().slice(-8)}:${endpoint.slice(-32)}`;

  // Antes de suscribir se sincroniza la bandeja: lo que ya estaba pendiente queda con fecha
  // anterior a Fecha_Alta y el servidor no lo envía como push. Se comparte con GymShell y el
  // panel (una vez cada 45 s). Si falla (p. ej. 429), la activación sigue igual.
  const syncNotificationsBeforeSubscribe = async () => {
    const token = options.getToken();
    if (!token || options.coach) return;
    const clave =
      options.scope === 'gym'
        ? claveSyncGym(options.getSedeId ? options.getSedeId() : 0, token)
        : claveSyncMember(token);
    await sincronizarUnaVez(clave, () => syncRequest(token)).catch(() => {});
  };

  const syncRequest = async (token: string) => {
    const body =
      options.scope === 'gym'
        ? JSON.stringify({ sede_id: options.getSedeId ? options.getSedeId() : 0 })
        : undefined;
    const res = await fetch(`${API_BASE}${apiPrefix}/notificaciones/sincronizar`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body } : {}),
    });
    if (!res.ok) {
      throw new Error(
        tx(
          'No se pudo sincronizar el historial de notificaciones.',
          'Could not synchronize notification history.'
        )
      );
    }
  };

  const textoActivas = () =>
    tx(
      'Activas en este dispositivo (recibirás avisos incluso con la app cerrada).',
      'Active on this device (you will receive alerts even when the app is closed).'
    );

  const checkStatusNativo = async (force: boolean) => {
    permission.value = await permisoNativo();
    if (permission.value === 'denied') {
      enabled.value = false;
      statusTone.value = 'warn';
      statusMessage.value = tx(
        'Bloqueadas en el teléfono. Actívalas en Ajustes > Apps > SAHWA > Notificaciones.',
        'Blocked on this phone. Enable them in Settings > Apps > SAHWA > Notifications.'
      );
      return false;
    }
    const endpoint = endpointNativoActual();
    if (!endpoint || (options.scope === 'gym' && (!options.getSedeId || options.getSedeId() <= 0))) {
      enabled.value = false;
      statusTone.value = 'idle';
      statusMessage.value = '';
      return false;
    }
    try {
      enabled.value = await estadoPushCacheado(
        claveEstado(endpoint),
        async () => Boolean((await requestPushApi('estado', { endpoint })).enabled),
        force,
      );
      statusTone.value = enabled.value ? 'ok' : 'idle';
      statusMessage.value = enabled.value ? textoActivas() : '';
      return enabled.value;
    } catch (error) {
      enabled.value = false;
      statusTone.value = 'error';
      statusMessage.value =
        error instanceof Error ? error.message : tx('No se pudo consultar el estado.', 'Could not check status.');
      return false;
    }
  };

  const checkStatus = async (force = false) => {
    if (nativo) return checkStatusNativo(force);
    if (!supported) {
      permission.value = 'unsupported';
      enabled.value = false;
      statusTone.value = 'warn';
      statusMessage.value = mensajeNoCompatible();
      return false;
    }

    permission.value = Notification.permission as PushPermissionState;
    if (permission.value === 'denied') {
      enabled.value = false;
      statusTone.value = 'warn';
      statusMessage.value = tx(
        'Bloqueadas en el navegador. Habilítalas desde el ícono de candado junto a la URL y recarga.',
        'Blocked in your browser. Enable them from the lock icon next to the URL and reload.'
      );
      return false;
    }

    try {
      const reg = await getPushRegistration();
      const sub = await reg.pushManager.getSubscription();
      if (!sub) {
        enabled.value = false;
        statusTone.value = 'idle';
        statusMessage.value = '';
        return false;
      }

      if (options.scope === 'gym' && (!options.getSedeId || options.getSedeId() <= 0)) {
        enabled.value = false;
        return false;
      }

      // Cacheado 5 min y compartido: PushPrompt, el panel y Ajustes ya no lo piden cada uno.
      enabled.value = await estadoPushCacheado(
        claveEstado(sub.endpoint),
        async () => Boolean((await requestPushApi('estado', { endpoint: sub.endpoint })).enabled),
        force,
      );
      statusTone.value = enabled.value ? 'ok' : 'idle';
      statusMessage.value = enabled.value
        ? tx(
            'Activas en este dispositivo (recibirás avisos incluso con la pestaña cerrada).',
            'Active on this device (you will receive alerts even when the tab is closed).'
          )
        : '';
      return enabled.value;
    } catch (error) {
      enabled.value = false;
      statusTone.value = 'error';
      statusMessage.value =
        error instanceof Error
          ? error.message
          : tx('No se pudo consultar el estado de Web Push.', 'Could not check Web Push status.');
      return false;
    }
  };

  /** Push nativo (APK / iOS): mismo flujo que Web Push, con token FCM/APNs en vez de endpoint + llaves. */
  const setEnabledNativo = async (activar: boolean): Promise<boolean> => {
    const canal = canalNativo();
    const plataforma = plataformaNativa();
    if (activar) {
      if (!canal || !plataforma || !(await pushNativoListo())) throw new Error(mensajeNoCompatible());
      const config = await requestPushApi('config');
      if (!config.nativo?.[canal]) {
        throw new Error(
          tx(
            'El servidor aún no tiene configuradas las notificaciones de la app. Inténtalo más tarde.',
            'The server does not have app notifications configured yet. Try again later.'
          )
        );
      }
      permission.value = await pedirPermisoNativo();
      if (permission.value !== 'granted') {
        throw new Error(
          tx(
            'No se concedió permiso de notificaciones. Actívalo en Ajustes > Apps > SAHWA.',
            'Notification permission was not granted. Enable it in Settings > Apps > SAHWA.'
          )
        );
      }
      await syncNotificationsBeforeSubscribe();
      let token: string;
      try {
        token = await obtenerTokenNativo();
      } catch {
        throw new Error(
          tx(
            'No se pudo registrar este teléfono para notificaciones. Revisa tu conexión e inténtalo de nuevo.',
            'Could not register this phone for notifications. Check your connection and try again.'
          )
        );
      }
      await requestPushApi('suscribir', { canal, token, plataforma });
      enabled.value = true;
      olvidarEstadoPush();
      recordarEstadoPush(claveEstado(`${canal}:${token}`), true);
      setPushOptOut(false);
      statusTone.value = 'ok';
      statusMessage.value = textoActivas();
    } else {
      const endpoint = endpointNativoActual();
      if (endpoint) await requestPushApi('desuscribir', { endpoint }).catch(() => {});
      await quitarRegistroNativo();
      enabled.value = false;
      olvidarEstadoPush();
      setPushOptOut(true);
      statusTone.value = 'idle';
      statusMessage.value = tx('Notificaciones desactivadas en este dispositivo.', 'Notifications disabled on this device.');
    }
    return enabled.value;
  };

  const setEnabled = async (activar: boolean): Promise<boolean> => {
    if (busy.value) return enabled.value;

    if (nativo) {
      busy.value = true;
      statusMessage.value = '';
      try {
        await setEnabledNativo(activar);
        window.dispatchEvent(
          new CustomEvent('sahwa:push-changed', { detail: { enabled: enabled.value, scope: options.scope } })
        );
      } catch (error) {
        enabled.value = !activar;
        statusTone.value = 'error';
        statusMessage.value =
          error instanceof Error ? error.message : tx('No se pudo actualizar las notificaciones.', 'Could not update notifications.');
      } finally {
        busy.value = false;
      }
      return enabled.value;
    }

    if (!supported) {
      enabled.value = false;
      statusTone.value = 'warn';
      statusMessage.value = mensajeNoCompatible();
      return false;
    }

    busy.value = true;
    statusMessage.value = '';

    try {
      if (activar) {
        if (Notification.permission === 'denied') {
          permission.value = 'denied';
          throw new Error(
            tx(
              'Las notificaciones están bloqueadas en este navegador. Habilítalas desde el ícono junto a la URL y recarga.',
              'Notifications are blocked in this browser. Enable them from the address bar icon and reload.'
            )
          );
        }

        if (Notification.permission !== 'granted') {
          const result = await Notification.requestPermission();
          permission.value = result as PushPermissionState;
          if (result !== 'granted') {
            throw new Error(
              tx(
                'No se concedió permiso de notificaciones en el navegador.',
                'Browser notification permission was not granted.'
              )
            );
          }
        } else {
          permission.value = 'granted';
        }

        const config = await requestPushApi('config');
        if (!config.configured || !config.publicKey) {
          throw new Error(
            tx(
              'El servidor aún no tiene configuradas las claves VAPID de Web Push.',
              'The server does not have Web Push VAPID keys configured yet.'
            )
          );
        }

        const reg = await getPushRegistration();
        const vapidKey = vapidBase64ToUint8Array(String(config.publicKey));

        // Sincronizar historial antes de registrar para no inundar con alertas viejas
        await syncNotificationsBeforeSubscribe();

        let sub = await reg.pushManager.getSubscription();
        if (sub && sub.options?.applicationServerKey) {
          const existingKey = new Uint8Array(sub.options.applicationServerKey);
          if (!uint8ArraysEqual(existingKey, vapidKey)) {
            await sub.unsubscribe().catch(() => {});
            sub = null;
          }
        }

        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: vapidKey as unknown as BufferSource,
          });
        }

        const json = sub.toJSON();
        if (!json.keys?.p256dh || !json.keys?.auth) {
          throw new Error(
            tx(
              'No se pudieron obtener las llaves de cifrado push del dispositivo.',
              'Could not obtain device push encryption keys.'
            )
          );
        }

        await requestPushApi('suscribir', {
          endpoint: sub.endpoint,
          keys: json.keys,
          expirationTime: sub.expirationTime ?? null,
        });

        enabled.value = true;
        olvidarEstadoPush();
        recordarEstadoPush(claveEstado(sub.endpoint), true);
        setPushOptOut(false);
        statusTone.value = 'ok';
        statusMessage.value = tx(
          'Notificaciones activadas en este dispositivo (funcionan en segundo plano).',
          'Notifications enabled on this device (they work in the background).'
        );
      } else {
        const reg = await getPushRegistration();
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await requestPushApi('desuscribir', { endpoint: sub.endpoint }).catch(() => {});
          await sub.unsubscribe().catch(() => {});
        }
        enabled.value = false;
        olvidarEstadoPush();
        setPushOptOut(true);
        statusTone.value = 'idle';
        statusMessage.value = tx(
          'Notificaciones desactivadas en este dispositivo.',
          'Notifications disabled on this device.'
        );
      }

      window.dispatchEvent(
        new CustomEvent('sahwa:push-changed', {
          detail: { enabled: enabled.value, scope: options.scope },
        })
      );
      return enabled.value;
    } catch (error) {
      enabled.value = !activar;
      statusTone.value = 'error';
      statusMessage.value =
        error instanceof Error
          ? error.message
          : tx('No se pudo actualizar la suscripción push.', 'Could not update push subscription.');
      return enabled.value;
    } finally {
      busy.value = false;
    }
  };

  /**
   * Al iniciar sesión: si el permiso ya está concedido (y el usuario no las apagó aquí),
   * amarra este dispositivo al usuario y rol actuales sin preguntar nada.
   */
  const syncIfGranted = async (): Promise<boolean> => {
    if (nativo) {
      // Nativo: sin preguntar nada, solo si el teléfono ya concedió permiso y la app puede registrarse.
      if (pushOptedOut() || (await permisoNativo()) !== 'granted' || !(await pushNativoListo())) return false;
    } else if (!supported || Notification.permission !== 'granted' || pushOptedOut()) return false;
    if (options.scope === 'gym' && (!options.getSedeId || options.getSedeId() <= 0)) return false;
    if (!options.getToken()) return false;
    if (await checkStatus()) return true;
    // Si la consulta falló (red, 429…) no se reintenta suscribiendo: sería otra ráfaga.
    if (statusTone.value === 'error') return false;
    return setEnabled(true);
  };

  return {
    supported,
    iosNeedsPwa,
    permission,
    enabled,
    busy,
    statusMessage,
    statusTone,
    checkStatus,
    setEnabled,
    syncIfGranted,
  };
}
