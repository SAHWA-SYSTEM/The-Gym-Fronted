/**
 * Push nativo de la app (Capacitor): FCM en Android y APNs en iOS, con @capacitor/push-notifications.
 *
 * El servidor guarda el dispositivo como Endpoint = '<canal>:<token>' ('fcm:…' / 'apns:…') en la misma
 * tabla que Web Push, así que estado, desuscribir y el cierre de sesión en "equipo compartido"
 * (push_endpoint + push_desvincular) funcionan igual que en el navegador.
 *
 * Seguridad del APK: sin android/app/google-services.json Firebase no se inicializa y register() cerraría
 * la app. Antes de registrar se pregunta al plugin propio SahwaNativo (MainActivity) si Firebase
 * está listo; si no, el push nativo simplemente no se ofrece.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import type { ActionPerformed, PushNotificationSchema, Token } from '@capacitor/push-notifications';
import { registrarCanalesAndroid } from './canalesNotificacion';

export type CanalNativo = 'fcm' | 'apns';
export type PermisoNativo = 'default' | 'granted' | 'denied';

const TOKEN_KEY = 'ff_push_nativo_token';
const ESPERA_TOKEN_MS = 12000;

interface SahwaNativo {
  fcmDisponible(): Promise<{ disponible: boolean }>;
}
const Nativo = registerPlugin<SahwaNativo>('SahwaNativo');

/** Hay app nativa con el plugin de push instalado (Android o iOS). */
export function esPushNativo(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PushNotifications');
}

export function plataformaNativa(): 'android' | 'ios' | null {
  const p = Capacitor.getPlatform();
  return p === 'android' || p === 'ios' ? p : null;
}

export function canalNativo(): CanalNativo | null {
  const p = plataformaNativa();
  return p === 'android' ? 'fcm' : p === 'ios' ? 'apns' : null;
}

/** Android: Firebase inicializado (APK con google-services.json). iOS: APNs siempre está. */
export async function pushNativoListo(): Promise<boolean> {
  if (!esPushNativo()) return false;
  if (plataformaNativa() === 'ios') return true;
  if (!Capacitor.isPluginAvailable('SahwaNativo')) return false; // APK anterior a este cambio
  try {
    return Boolean((await Nativo.fcmDisponible()).disponible);
  } catch {
    return false;
  }
}

function leerToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function guardarToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // sin almacenamiento: se vuelve a pedir el token en la siguiente activación
  }
}

/** Endpoint que conoce el servidor para este dispositivo ('fcm:<token>'), o null si nunca se registró. */
export function endpointNativoActual(): string | null {
  const canal = canalNativo();
  const token = leerToken();
  return canal && token ? `${canal}:${token}` : null;
}

export async function permisoNativo(): Promise<PermisoNativo> {
  if (!esPushNativo()) return 'denied';
  try {
    const { receive } = await PushNotifications.checkPermissions();
    return receive === 'granted' ? 'granted' : receive === 'denied' ? 'denied' : 'default';
  } catch {
    return 'default';
  }
}

export async function pedirPermisoNativo(): Promise<PermisoNativo> {
  const actual = await permisoNativo();
  if (actual !== 'default') return actual;
  try {
    const { receive } = await PushNotifications.requestPermissions();
    return receive === 'granted' ? 'granted' : receive === 'denied' ? 'denied' : 'default';
  } catch {
    return 'denied';
  }
}

/**
 * Registra el dispositivo en FCM/APNs y devuelve su token. El token puede cambiar (reinstalación,
 * rotación de Firebase): siempre se toma el que entrega el evento 'registration'.
 */
export async function obtenerTokenNativo(): Promise<string> {
  if (!(await pushNativoListo())) {
    throw new Error('push-nativo-no-disponible');
  }
  await registrarCanalesAndroid();

  let ok: PluginListenerHandle | null = null;
  let error: PluginListenerHandle | null = null;
  try {
    const token = await new Promise<string>((resolve, reject) => {
      const temporizador = setTimeout(() => reject(new Error('push-nativo-sin-token')), ESPERA_TOKEN_MS);
      void (async () => {
        ok = await PushNotifications.addListener('registration', (t: Token) => {
          clearTimeout(temporizador);
          resolve(t.value);
        });
        error = await PushNotifications.addListener('registrationError', () => {
          clearTimeout(temporizador);
          reject(new Error('push-nativo-error-registro'));
        });
        await PushNotifications.register();
      })().catch((e) => {
        clearTimeout(temporizador);
        reject(e instanceof Error ? e : new Error('push-nativo-error-registro'));
      });
    });
    guardarToken(token);
    return token;
  } finally {
    await (ok as PluginListenerHandle | null)?.remove().catch(() => {});
    await (error as PluginListenerHandle | null)?.remove().catch(() => {});
  }
}

/** Apaga el push nativo del dispositivo (Ajustes → desactivar, o equipo compartido al salir). */
export async function quitarRegistroNativo(): Promise<void> {
  guardarToken(null);
  if (!esPushNativo()) return;
  try {
    await PushNotifications.unregister();
  } catch {
    // ya estaba sin registrar
  }
}

let accionesInstaladas = false;

/**
 * Al tocar una notificación nativa se abre su pantalla (data.url, siempre ruta interna). Con la app
 * abierta, el aviso no se muestra solo en Android: la bandeja interna ya lo refleja al sincronizar.
 */
export function instalarAccionesPushNativo(navegar: (ruta: string) => void): void {
  if (accionesInstaladas || !esPushNativo()) return;
  accionesInstaladas = true;
  void PushNotifications.addListener('pushNotificationActionPerformed', (accion: ActionPerformed) => {
    const url = String((accion.notification?.data as Record<string, unknown> | undefined)?.url || '');
    // Solo rutas internas: nunca se abre un dominio externo desde una notificación.
    if (url.startsWith('/') && !url.startsWith('//')) navegar(url);
  });
  void PushNotifications.addListener('pushNotificationReceived', (_n: PushNotificationSchema) => {
    window.dispatchEvent(new CustomEvent('sahwa:push-recibido'));
  });
}
