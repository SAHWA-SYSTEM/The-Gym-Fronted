/**
 * Registro único del Service Worker de SAHWA (PWA + Web Push).
 *
 * En producción vite-plugin-pwa compila src/sw/push-sw.js a /push-sw.js (mismo nombre y
 * scope que antes, así las suscripciones push existentes se conservan). En desarrollo el
 * plugin lo sirve como módulo ES en /dev-sw.js?dev-sw.
 */

export const SW_URL = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/push-sw.js';
const SW_OPTIONS: RegistrationOptions = {
  scope: '/',
  type: import.meta.env.DEV ? 'module' : 'classic',
};

/** App nativa (Capacitor): ahí no se usa Service Worker ni el instalador web. */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function registerAppServiceWorker(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register(SW_URL, SW_OPTIONS);
}

/**
 * Registra el SW al cargar la página para que la app sea instalable y funcione sin
 * conexión. Es el mismo registro que usa useWebPush, así que llamarlo dos veces no duplica nada.
 */
export function registerPwa(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!window.isSecureContext || isNativeApp()) return;

  const register = () => {
    registerAppServiceWorker().catch((error) => {
      console.warn('No se pudo registrar el Service Worker:', error);
    });
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
