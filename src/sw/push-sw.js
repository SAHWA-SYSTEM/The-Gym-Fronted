/* SAHWA Web Push Service Worker (GYM + Member) — servido desde /push-sw.js
 *
 * Lo compila vite-plugin-pwa (estrategia injectManifest): conserva el mismo nombre
 * y scope '/' que ya usaba useWebPush, así las suscripciones push existentes siguen
 * vivas. Además añade el precache de la PWA y el modo sin conexión básico.
 */

import { precacheAndRoute, cleanupOutdatedCaches, matchPrecache } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

// ── Deploy sin vistas "sin estilos" ──
// El SW nuevo toma el control al instante (skipWaiting + clients.claim) y Workbox borra del precache los
// archivos que ya no están en el manifiesto. Una pestaña abierta con la versión anterior seguía pidiendo
// sus chunks y hojas de estilo con hash viejo: no estaban en caché y el servidor ya no los tiene
// (Cloudflare responde el index.html con 200, que Chrome rechaza como CSS por nosniff), así que la
// pantalla nueva se pintaba sin estilos hasta recargar. Antes de activarse se copian los /assets/ del
// precache anterior a ASSETS_PREVIOS, y la ruta de /assets/ de abajo los sirve si el servidor no los tiene.
const ASSETS_PREVIOS = 'ff-assets-previos';

async function guardarAssetsPrevios() {
  const nombres = (await caches.keys()).filter((n) => n.startsWith('workbox-precache'));
  if (!nombres.length) return;
  await caches.delete(ASSETS_PREVIOS); // solo la versión inmediata anterior, sin acumular deploys
  const destino = await caches.open(ASSETS_PREVIOS);
  for (const nombre of nombres) {
    const cache = await caches.open(nombre);
    for (const req of await cache.keys()) {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/assets/')) continue;
      const res = await cache.match(req);
      if (res) await destino.put(url.origin + url.pathname, res);
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(guardarAssetsPrevios().catch(() => {}).finally(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Navegación: primero la red (cada deploy se ve al momento y el chequeo de
// /version.json sigue funcionando); sin conexión se sirve el index.html precacheado.
const navigationStrategy = new NetworkFirst({
  cacheName: 'ff-pages',
  networkTimeoutSeconds: 5,
  plugins: [new ExpirationPlugin({ maxEntries: 10 })],
});
registerRoute(
  new NavigationRoute(
    async (options) => {
      try {
        const response = await navigationStrategy.handle(options);
        if (response) return response;
      } catch {
        // sin red ni copia en caché: se usa el index precacheado
      }
      return (await matchPrecache('/index.html')) || Response.error();
    },
    { denylist: [/^\/api\//, /^\/docs\//, /^\/data\//, /^\/videos\//, /\/[^/?]+\.[^/]+$/] }
  )
);

// ── PWA: precache de JS/CSS/íconos con hash (lista inyectada en el build) ──
// Va después de la ruta de navegación: Workbox usa la primera ruta que coincide,
// y así '/' nunca se sirve desde el precache cuando hay red.
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// /assets/ que no están en el precache actual (versión anterior, chunks pesados excluidos): red primero; si el
// servidor responde HTML (fallback de SPA) o falla, se usa la copia de la versión anterior; si no hay copia,
// un 404 real para que Vite dispare vite:preloadError y main.ts recargue en vez de pintar sin estilos.
registerRoute(
  ({ url, request }) => url.origin === self.location.origin && url.pathname.startsWith('/assets/') && request.method === 'GET',
  async ({ request, url }) => {
    try {
      const res = await fetch(request);
      const tipo = res.headers.get('content-type') || '';
      if (res.ok && !tipo.includes('text/html')) return res;
    } catch {
      // sin red: se intenta con la copia
    }
    const previo = await (await caches.open(ASSETS_PREVIOS)).match(url.origin + url.pathname);
    return previo || new Response('', { status: 404, statusText: 'Asset no disponible' });
  }
);

// Imágenes estáticas del propio sitio: caché con límite.
registerRoute(
  ({ request, url }) => url.origin === self.location.origin && request.destination === 'image',
  new StaleWhileRevalidate({
    cacheName: 'ff-images',
    plugins: [new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 30 * 24 * 60 * 60 })],
  })
);

const DEFAULT_ICON = '/icons/icon-192x192.png';

function resolveSafePath(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.includes('\\')) {
    return '/';
  }
  return url;
}

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'SAHWA', body: event.data ? event.data.text() : '' };
  }

  const title = String(payload.title || 'SAHWA').slice(0, 160);
  const body = String(payload.body || 'Tienes una notificación nueva.').slice(0, 500);
  const safeUrl = resolveSafePath(payload.url);
  const tag = String(payload.tag || `sahwa-${payload.role || 'general'}-${Date.now()}`).slice(0, 120);

  const options = {
    body,
    icon: resolveSafePath(payload.icon) !== '/' ? resolveSafePath(payload.icon) : DEFAULT_ICON,
    badge: resolveSafePath(payload.badge) !== '/' ? resolveSafePath(payload.badge) : DEFAULT_ICON,
    tag,
    renotify: Boolean(payload.renotify),
    requireInteraction: false,
    timestamp: Date.now(),
    data: {
      url: safeUrl,
      role: payload.role || null,
      type: payload.type || 'system',
      notificationId: payload.notificationId || null,
    },
  };

  event.waitUntil(
    pedirSonidoAPestanaVisible(payload).then((atendido) => {
      // Si una pestaña visible ya sonó el tono de SAHWA (o decidió no sonar por las
      // preferencias), la notificación del sistema se muestra en silencio para no duplicar.
      // El backend manda silent=true si el usuario apagó "Sonido de alertas" o eligió "Sin sonido".
      options.silent = Boolean(payload.silent) || atendido;
      return self.registration.showNotification(title, options);
    })
  );
});

/**
 * Reenvía el aviso a las pestañas visibles de la app para que suenen el tono del tipo
 * (src/utils/sonidosNotificacion.ts). Resuelve true si alguna lo atendió en menos de 600 ms;
 * con el audio bloqueado (sin gesto previo) o sin pestañas visibles resuelve false.
 */
async function pedirSonidoAPestanaVisible(payload) {
  try {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const visibles = ventanas.filter((c) => c.visibilityState === 'visible');
    if (!visibles.length) return false;
    const mensaje = {
      kind: 'sahwa:push',
      type: payload.type || 'system',
      notificationId: payload.notificationId || null,
      role: payload.role || null,
    };
    const respuestas = visibles.map(
      (cliente) =>
        new Promise((resolve) => {
          const canal = new MessageChannel();
          const limite = setTimeout(() => resolve(false), 600);
          canal.port1.onmessage = (e) => {
            clearTimeout(limite);
            resolve(Boolean(e.data && e.data.handled));
          };
          cliente.postMessage(mensaje, [canal.port2]);
        })
    );
    return (await Promise.all(respuestas)).some(Boolean);
  } catch {
    return false;
  }
}

/**
 * El navegador renovó (o perdió) la suscripción push: el SW no tiene el token de sesión, así que avisa
 * a las pestañas abiertas y la app vuelve a registrar el dispositivo con el usuario actual
 * (PushPrompt → syncIfGranted). Sin pestañas abiertas se re-registra al siguiente inicio de sesión.
 */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((ventanas) => ventanas.forEach((c) => c.postMessage({ kind: 'sahwa:push-resuscribir' })))
      .catch(() => {})
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = resolveSafePath(event.notification.data && event.notification.data.url);
  const targetFullUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      for (const client of windowClients) {
        try {
          if (new URL(client.url).origin === self.location.origin) {
            if ('focus' in client) {
              await client.focus();
            }
            if ('navigate' in client && client.url !== targetFullUrl) {
              await client.navigate(targetFullUrl).catch(() => {});
            }
            return client;
          }
        } catch {
          // Continuar con el siguiente cliente o abrir nueva ventana
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetFullUrl);
      }
      return null;
    })
  );
});
