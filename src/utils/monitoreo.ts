/**
 * Monitoreo de errores del frontend con Sentry, opcional.
 *
 * Solo se activa si el build tiene VITE_SENTRY_DSN: entonces se descarga @sentry/vue en un chunk aparte
 * (sin DSN no se descarga ni se ejecuta nada). Privacidad: sin datos personales (sendDefaultPii=false),
 * sin cookies ni encabezados, y se quitan tokens/correos de las URLs antes de enviar.
 *
 * Variables del build (Vercel / .env): VITE_SENTRY_DSN, VITE_SENTRY_ENVIRONMENT, VITE_SENTRY_TRACES (0–1).
 * CSP: public/_headers ya permite https://*.ingest.sentry.io y https://*.ingest.us.sentry.io en connect-src.
 */
import type { App } from 'vue';
import type { Router } from 'vue-router';

const limpiarUrl = (url: string | undefined): string | undefined =>
  url
    ?.replace(/([?&](token|access_token|session_id|redirect|email|correo)=)[^&#]*/gi, '$1[filtrado]')
    .replace(/[^\s/@]+@[^\s/@]+\.[a-z]{2,}/gi, '[correo]');

export async function iniciarMonitoreo(app: App, router: Router): Promise<void> {
  const dsn = String(import.meta.env.VITE_SENTRY_DSN || '').trim();
  if (!dsn || typeof window === 'undefined') return;
  try {
    const Sentry = await import('@sentry/vue');
    const traces = Number(import.meta.env.VITE_SENTRY_TRACES || 0);
    Sentry.init({
      app,
      dsn,
      environment: String(import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE),
      sendDefaultPii: false,
      tracesSampleRate: Number.isFinite(traces) ? Math.min(1, Math.max(0, traces)) : 0,
      integrations: traces > 0 ? [Sentry.browserTracingIntegration({ router })] : [],
      beforeSend(evento) {
        if (evento.request) {
          delete evento.request.cookies;
          delete evento.request.headers;
          evento.request.url = limpiarUrl(evento.request.url);
        }
        delete evento.user;
        return evento;
      },
      beforeBreadcrumb(miga) {
        if (miga.data && typeof miga.data.url === 'string') miga.data.url = limpiarUrl(miga.data.url);
        return miga;
      },
    });
  } catch {
    // Sin red o bloqueado por el navegador: la app sigue igual.
  }
}
